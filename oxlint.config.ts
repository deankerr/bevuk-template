import { strict as effect } from "@effect/tsgo/oxlint-presets";
import { defineConfig } from "oxlint";
import type { OxlintConfig } from "oxlint";
import antiSlop from "ultracite/oxlint/anti-slop";
import core from "ultracite/oxlint/core";
import landmines from "ultracite/oxlint/landmines";
import vitest from "ultracite/oxlint/vitest";

type Rules = NonNullable<OxlintConfig["rules"]>;

const effectApiStability = {
  "effecttsgo/experimental-api-usage": "off",
  "effecttsgo/unstable-api-usage": "off",
} satisfies Rules;

const effectGenerators = {
  "eslint/func-names": ["error", "always", { generators: "never" }],
  "eslint/require-yield": "off",
  "landmines-types/no-explicit-return-types": "off",
  "typescript/consistent-return": "off",
} satisfies Rules;

const effectDeclarations = {
  "eslint/max-classes-per-file": "off",
  "eslint/no-redeclare": "off",
  "eslint/no-use-before-define": [
    "error",
    { classes: false, functions: false, variables: false },
  ],
  "typescript/array-type": [
    "error",
    { default: "generic", readonly: "generic" },
  ],
  "typescript/method-signature-style": "off",
  "typescript/no-empty-interface": ["error", { allowSingleExtends: true }],
  "typescript/no-empty-object-type": [
    "error",
    { allowInterfaces: "with-single-extends" },
  ],
  "typescript/no-invalid-void-type": "off",
  "unicorn/filename-case": [
    "error",
    { cases: { kebabCase: true, pascalCase: true } },
  ],
  "unicorn/throw-new-error": "off",
} satisfies Rules;

const effectPipelines = {
  "eslint/no-shadow": "off",
  "promise/prefer-await-to-callbacks": "off",
  "typescript/promise-function-async": "off",
  "typescript/unbound-method": "off",
} satisfies Rules;

const effectDualApisNamedLikeArrayMethods = {
  "unicorn/no-array-for-each": "off",
  "unicorn/no-array-method-this-argument": "off",
  "unicorn/require-array-join-separator": "off",
} satisfies Rules;

const effectVitestTests = {
  "vitest/no-standalone-expect": [
    "error",
    {
      additionalTestBlockFunctions: [
        "it.effect",
        "it.live",
        "it.scoped",
        "it.scopedLive",
        "it.effect.each",
        "it.effect.prop",
      ],
    },
  ],
} satisfies Rules;

export default defineConfig({
  env: core.env,
  extends: [core, vitest, landmines, antiSlop, effect],
  ignorePatterns: core.ignorePatterns,
  jsPlugins: landmines.jsPlugins,
  options: {
    reportUnusedDisableDirectives: "error",
    typeAware: true,
    typeCheck: true,
  },
  overrides: [
    {
      files: ["**/*.test.ts"],
      plugins: ["vitest"],
      rules: effectVitestTests,
    },
  ],
  rules: {
    ...effectApiStability,
    ...effectGenerators,
    ...effectDeclarations,
    ...effectPipelines,
    ...effectDualApisNamedLikeArrayMethods,
  },
});
