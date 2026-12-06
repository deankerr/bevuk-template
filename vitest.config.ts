import { readdirSync } from "node:fs";
import path from "node:path";

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: readdirSync("packages").map((name) => ({
      extends: true as const,
      test: { name, root: `packages/${name}` },
    })),
    setupFiles: [path.join(import.meta.dirname, "vitest.setup.ts")],
  },
});
