import { effectNative, strict as effect } from "@effect/tsgo/oxlint-presets";
import { defineConfig } from "oxlint";
import antiSlop from "ultracite/oxlint/anti-slop";
import core from "ultracite/oxlint/core";
import landmines from "ultracite/oxlint/landmines";
import vitest from "ultracite/oxlint/vitest";

const effectNativeAt = (severity: "error" | "off") =>
  Object.fromEntries(
    Object.keys(effectNative.rules ?? {}).map((rule) => [rule, severity])
  );

export default defineConfig({
  extends: [
    core,
    vitest,
    landmines,
    antiSlop,
    effect,
    { ...effectNative, rules: effectNativeAt("error") },
  ],
  // Vendored by the skills CLI.
  ignorePatterns: [
    ...core.ignorePatterns,
    ".agents/skills/**",
    ".claude/skills/**",
  ],
  options: {
    reportUnusedDisableDirectives: "error",
    typeAware: true,
    typeCheck: true,
  },
  // An exception for one file does not go here: use an inline disable with its
  // reason, which fails the lint once it is stale. A stale override is silent.
  overrides: [
    {
      // They run outside any Effect program.
      files: ["*.config.ts", "vitest.setup.ts"],
      rules: effectNativeAt("off"),
    },
    {
      // `expect` inside `it.effect(() => Effect.gen(...))` is in a test.
      // Ultracite's Vitest preset sets this rule in its own test-file
      // override, so this one takes effect only with the plugin enabled here.
      files: ["**/*.test.ts"],
      plugins: ["vitest"],
      rules: {
        // Its fix turns a title that matches an imported namespace's name into
        // the namespace itself, which Vitest rejects.
        "vitest/prefer-describe-function-title": "off",
        // Ultracite turns this off only because it conflicts with the rule above.
        "vitest/valid-title": "error",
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
              "it.prop",
            ],
          },
        ],
      },
    },
  ],
  rules: {
    // ── Style ──────────────────────────────────────────────────────────

    "landmines-style/no-comments": "off",
    "typescript/array-type": [
      "error",
      { default: "generic", readonly: "generic" },
    ],
    "unicorn/filename-case": [
      "error",
      {
        cases: { kebabCase: true, pascalCase: true },
        // allow acronyms
        ignore: ["^[A-Z]+\\.ts$"],
      },
    ],

    // ── Effect: rules that forbid how it is written ─────────────────────

    // Unstable or experimental marks an API that may change between minor
    // releases, not its quality: `effect/cli`, `@effect/platform-*` and
    // `@effect/vitest` are all marked.
    "effecttsgo/experimental-api-usage": "off",
    "effecttsgo/unstable-api-usage": "off",
    // `Effect.gen(function* () {})` and `Effect.fn("span")(function* () {})`
    // take anonymous generators; `Effect.fn` names the span.
    "eslint/func-names": ["error", "always", { generators: "never" }],
    // A service class sits beside the `Schema.TaggedError` classes it fails with.
    "eslint/max-classes-per-file": "off",
    // `const User = Schema.Struct(...)` and `type User = typeof User.Type`.
    "eslint/no-redeclare": "off",
    // Nested callbacks reuse names, and `layer(...)((it) => ...)` shadows `it`.
    "eslint/no-shadow": "off",
    // Error and schema classes are declared below the generators that
    // `yield*` them, which run later.
    "eslint/no-use-before-define": [
      "error",
      { classes: false, functions: false, variables: false },
    ],
    // A generator whose body only returns a value has no `yield`.
    "eslint/require-yield": "off",
    // `Effect.fn.Return<A, E, R>` annotates what an `Effect.fn` returns.
    "landmines-types/no-explicit-return-types": "off",
    // `return yield* new SomeError()` on one branch, `return value` on another.
    "typescript/consistent-return": "off",
    // Service shapes use method signatures: `{ query(sql: string): Effect<...> }`.
    "typescript/method-signature-style": "off",
    // `interface User extends Schema.Struct.Type<typeof User.fields> {}`.
    "typescript/no-empty-interface": ["error", { allowSingleExtends: true }],
    "typescript/no-empty-object-type": [
      "error",
      { allowInterfaces: "with-single-extends" },
    ],
    // `Effect<void>`.
    "typescript/no-invalid-void-type": "off",
    // `Effect.promise(() => fetch(url))` returns a promise without `async`.
    "typescript/promise-function-async": "off",

    // ── Effect: rules that mistake it for something else ────────────────

    // `Effect.catch((error) => ...)` looks like a Node-style callback.
    "promise/prefer-await-to-callbacks": "off",
    // `const { get } = yield* Users` looks like it loses `this`, but services
    // are records of closures.
    "typescript/unbound-method": "off",
    // `Schema.TaggedError<Self>()("Tag", {...})` looks like an error built
    // without `new`.
    "unicorn/throw-new-error": "off",
    // Data-last `Array.forEach`, `Array.sort`, `Array.reduce`, `Array.join`
    // and similar look like the native array methods.
    "unicorn/no-array-for-each": "off",
    "unicorn/no-array-method-this-argument": "off",
    "unicorn/no-array-reduce": "off",
    "unicorn/no-array-sort": "off",
    "unicorn/require-array-join-separator": "off",
  },
});
