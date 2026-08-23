import assert from "node:assert/strict";
import test from "node:test";

import { generatedDocument, generatedSource } from "./generate.mjs";

test("POST /v1/trips carries its real request, response, and status contracts", async () => {
  const document = await generatedDocument();
  const operation = document.paths["/v1/trips"].post;

  assert.equal(operation.responses[201].description, "Successful response");
  assert.equal(
    operation.requestBody.content["application/json"].schema.$ref,
    "#/components/schemas/tripDraftSchema",
  );
  assert.equal(
    operation.responses[201].content["application/json"].schema.$ref,
    "#/components/schemas/tripSummarySchema",
  );
  assert.deepEqual(document.components.schemas.tripDraftSchema.required, ["name"]);
});

test("the generated client contract has no caller-selected response generic", async () => {
  const source = await generatedSource();

  assert.match(source, /export interface ApiContractMap/);
  assert.match(source, /"POST \/v1\/trips"/);
  assert.doesNotMatch(source, /request<M extends ApiMethod, T>/);
});
