import { readdirSync } from "node:fs";
import path from "node:path";

import { defineConfig } from "vitest/config";

// Every app and package is a project, named for its directory, and so are
// the scripts.
const workspaces = [
  ...["apps", "packages"].flatMap((group) =>
    readdirSync(path.join(import.meta.dirname, group)).map((name) => ({
      name,
      root: path.join(import.meta.dirname, group, name),
    }))
  ),
  { name: "scripts", root: path.join(import.meta.dirname, "scripts") },
];

export default defineConfig({
  test: {
    projects: workspaces.map((test) => ({ extends: true as const, test })),
    setupFiles: [path.join(import.meta.dirname, "vitest.setup.ts")],
  },
});
