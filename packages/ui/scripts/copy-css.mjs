import { copyFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const stylesheets = [
  "foundations/foundations.css",
  "layout/layout.module.css",
  "primitives/primitives.module.css",
  "privacy/privacy.module.css",
  "shells/shells.module.css",
  "timeline/timeline.module.css",
  "today/today.module.css",
  "journey/journey.module.css",
  "change-diff/change-diff.module.css",
];

await Promise.all(
  stylesheets.map(async (stylesheet) => {
    const destination = resolve(packageRoot, "dist", stylesheet);
    await mkdir(dirname(destination), { recursive: true });
    await copyFile(resolve(packageRoot, "src", stylesheet), destination);
  }),
);
