import { readdirSync } from "node:fs";
import path from "node:path";

import { defineConfig } from "vitest/config";

// Each package, app and directory of scripts is a project of its own.
const roots = ["apps", "packages", "scripts"].flatMap((group) =>
  readdirSync(path.join(import.meta.dirname, group)).map((name) => ({
    name,
    root: path.join(import.meta.dirname, group, name),
  }))
);

export default defineConfig({
  test: {
    projects: roots.map((test) => ({ extends: true as const, test })),
    setupFiles: [path.join(import.meta.dirname, "vitest.setup.ts")],
  },
});
