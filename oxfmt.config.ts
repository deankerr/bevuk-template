import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

const vendoredBySkillsCli = [
  ".agents/skills/**",
  ".claude/skills/**",
  "skills-lock.json",
];

export default defineConfig({
  ...ultracite,
  ignorePatterns: [...(ultracite.ignorePatterns ?? []), ...vendoredBySkillsCli],
  // Effect's JSONC parser rejects trailing commas.
  overrides: [{ files: ["**/*.jsonc"], options: { trailingComma: "none" } }],
});
