import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

const filename = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(filename), "../..");
const routeFiles = [
  "apps/api/src/app.ts",
  "apps/api/src/auth.ts",
  "apps/api/src/entry-intents.ts",
  "apps/api/src/privacy.ts",
  "apps/api/src/trips.ts",
];
const target = path.join(root, "packages/contracts/src/generated-api.ts");
const builtContracts = path.join(root, "packages/contracts/dist/index.js");

const responseSchemaByKey = {
  "GET /v1/auth/methods": "authMethodsSchema",
  "GET /v1/experience": "experienceContextSchema",
  "GET /v1/entry-intents/additional-trip": "additionalTripIntentSchema",
  "PUT /v1/entry-intents/additional-trip": "additionalTripIntentSchema",
  "POST /v1/auth/magic-link": "magicLinkAcceptedSchema",
  "GET /v1/home": "homeContextSchema",
  "POST /v1/identity/upgrade": "completeProgressiveRegistrationSchema",
  "GET /v1/me": "currentUserSchema",
  "POST /v1/join": "joinTripResponseSchema",
  "PATCH /v1/me": "currentUserSchema",
  "GET /v1/me/export": "personalDataExportSchema",
  "GET /v1/privacy/inventory": "privacyInventorySchema",
  "GET /v1/trips": "tripListSchema",
  "POST /v1/trips": "tripSummarySchema",
  "GET /v1/trips/:tripId": "tripDetailSchema",
  "GET /v1/trips/:tripId/journey": "journeySchema",
  "GET /v1/trips/:tripId/timeline": "timelineSchema",
  "GET /v1/trips/:tripId/today": "todaySchema",
};

function operationId(method, route) {
  return `${method}_${route}`.replaceAll(/[^a-zA-Z0-9]+/g, "_").replaceAll(/^_|_$/g, "");
}

function openApiPath(route) {
  return route.replaceAll(/:([A-Za-z0-9_]+)/g, "{$1}");
}

function parameters(route) {
  return [...route.matchAll(/:([A-Za-z0-9_]+)/g)].map((match) => ({
    in: "path",
    name: match[1],
    required: true,
    schema: { type: "string" },
  }));
}

function schemaReference(name) {
  return { $ref: `#/components/schemas/${name}` };
}

function schemaType(name, direction) {
  if (!name) {
    return direction === "input" ? "never" : "unknown";
  }
  return `import("zod").${direction}<typeof import("./index.js").${name}>`;
}

export async function discoverRoutes() {
  const routes = [];
  for (const relative of routeFiles) {
    const source = await readFile(path.join(root, relative), "utf8");
    const matches = [...source.matchAll(/api\.(get|post|put|patch|delete)\("([^"]+)"/g)];
    for (const [index, match] of matches.entries()) {
      const method = match[1].toUpperCase();
      const route = match[2];
      const nextIndex = matches[index + 1]?.index ?? source.length;
      const implementation = source.slice(match.index, nextIndex);
      const requestSchema = implementation.match(/([A-Za-z0-9]+Schema)\.safeParse/)?.[1];
      const explicitStatus = implementation.match(/reply\.status\((2\d\d)\)/)?.[1];
      routes.push({
        method,
        path: route,
        requestSchema,
        responseSchema: responseSchemaByKey[`${method} ${route}`],
        successStatus: explicitStatus ? Number(explicitStatus) : 200,
      });
    }
  }
  routes.push(
    { method: "GET", path: "/v1/auth/*", successStatus: 200 },
    { method: "POST", path: "/v1/auth/*", successStatus: 200 },
  );
  return routes
    .filter(
      (route, index, all) =>
        all.findIndex((entry) => entry.method === route.method && entry.path === route.path) ===
        index,
    )
    .sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));
}

async function loadSchemas(routes) {
  const directions = new Map();
  for (const route of routes) {
    if (route.requestSchema) directions.set(route.requestSchema, "input");
    if (route.responseSchema && !directions.has(route.responseSchema)) {
      directions.set(route.responseSchema, "output");
    }
  }
  if (directions.size === 0) {
    return {};
  }
  const contracts = await import(`${pathToFileURL(builtContracts).href}?v=${Date.now()}`);
  return Object.fromEntries(
    [...directions].map(([name, io]) => {
      const schema = contracts[name];
      if (!schema || typeof schema.toJSONSchema !== "function") {
        throw new Error(`OpenAPI contract schema is not exported: ${name}`);
      }
      const jsonSchema = schema.toJSONSchema({
        io,
        unrepresentable: "any",
      });
      delete jsonSchema.$schema;
      return [name, jsonSchema];
    }),
  );
}

export async function generatedDocument() {
  const routes = await discoverRoutes();
  const schemas = await loadSchemas(routes);
  const paths = {};
  for (const route of routes) {
    const pathName = openApiPath(route.path);
    paths[pathName] ??= {};
    const successResponse = { description: "Successful response" };
    if (route.responseSchema) {
      successResponse.content = {
        "application/json": { schema: schemaReference(route.responseSchema) },
      };
    }
    paths[pathName][route.method.toLowerCase()] = {
      operationId: operationId(route.method, route.path),
      parameters: parameters(route.path),
      ...(route.requestSchema
        ? {
            requestBody: {
              content: {
                "application/json": { schema: schemaReference(route.requestSchema) },
              },
              required: true,
            },
          }
        : {}),
      responses: {
        [route.successStatus]: successResponse,
        400: {
          content: {
            "application/problem+json": { schema: schemaReference("ProblemDetails") },
          },
          description: "Invalid request",
        },
        401: {
          content: {
            "application/problem+json": { schema: schemaReference("ProblemDetails") },
          },
          description: "Authentication required",
        },
        403: {
          content: {
            "application/problem+json": { schema: schemaReference("ProblemDetails") },
          },
          description: "Forbidden",
        },
        409: {
          content: {
            "application/problem+json": { schema: schemaReference("ProblemDetails") },
          },
          description: "Revision conflict",
        },
        429: {
          content: {
            "application/problem+json": { schema: schemaReference("ProblemDetails") },
          },
          description: "Rate limited",
        },
      },
    };
  }
  return {
    openapi: "3.1.0",
    info: { title: "AMBLA API", version: "1.0.0" },
    jsonSchemaDialect: "https://json-schema.org/draft/2020-12/schema",
    servers: [{ url: "/" }],
    paths,
    components: {
      schemas: {
        ProblemDetails: {
          additionalProperties: true,
          properties: {
            detail: { type: "string" },
            status: { type: "integer" },
            title: { type: "string" },
            type: { format: "uri", type: "string" },
          },
          required: ["type", "title", "status"],
          type: "object",
        },
        ...schemas,
      },
    },
  };
}

export async function generatedSource() {
  const routes = await discoverRoutes();
  const document = await generatedDocument();
  const contractEntries = routes
    .map(
      (route) =>
        `  ${JSON.stringify(`${route.method} ${route.path}`)}: { request: ${schemaType(route.requestSchema, "input")}; response: ${schemaType(route.responseSchema, "output")} };`,
    )
    .join("\n");
  return (
    `// Generated by tooling/openapi/generate.mjs. Do not edit.\n` +
    `export const openApiDocument = ${JSON.stringify(document, null, 2)} as const;\n\n` +
    `export const apiEndpoints = ${JSON.stringify(routes, null, 2)} as const;\n` +
    `export type ApiEndpoint = (typeof apiEndpoints)[number];\n` +
    `export interface ApiContractMap {\n${contractEntries}\n}\n` +
    `export type ApiRouteKey = keyof ApiContractMap;\n` +
    `export type ApiMethod = ApiRouteKey extends \`\${infer M} \${string}\` ? M : never;\n` +
    `export type ApiPath<M extends ApiMethod> = { [K in ApiRouteKey]: K extends \`\${M} \${infer P}\` ? P : never }[ApiRouteKey];\n` +
    `export type ApiContract<M extends ApiMethod, P extends ApiPath<M>> = ApiContractMap[\`\${M} \${P}\` & ApiRouteKey];\n`
  );
}

async function main() {
  const expected = await generatedSource();
  if (process.argv.includes("--check")) {
    const current = await readFile(target, "utf8").catch(() => "");
    if (current !== expected) {
      console.error(
        "Generated OpenAPI/typed endpoint contract is stale. Run pnpm generate:openapi.",
      );
      process.exitCode = 1;
    }
  } else {
    await writeFile(target, expected);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === filename) {
  await main();
}
