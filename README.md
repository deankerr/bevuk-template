# bevuk-template

Bun monorepo template with Effect 4, oxlint and oxfmt (through Ultracite), Vitest and knip.

## Commands

```bash
bun install       # also patches oxlint for Effect diagnostics, and installs git hooks
bun run check     # format check, lint and type check of the whole repo
bun run fix       # format and lint autofix
bun run knip      # unused files, exports and dependencies
bun run test      # every package's tests in one Vitest run
```

## Toolchain

### Checks

- `check` is the only type check. oxlint's `typeCheck` option runs TypeScript, with the Effect diagnostics, as part of linting, so there is no `typecheck` or `tsc` script. A root `tsc -b` would check only the config files.
- `check` covers the whole repo in a few seconds.
- `pre-commit` runs `fix` on staged files and re-stages them. It never fails a commit, so formatting is never left to hand edits.
- `pre-push` runs `check`, `knip` and `test` in parallel.

### Tests

- The root `vitest.config.ts` runs every `packages/*` as a project of one Vitest run, so one worker pool serves every package. Packages have no `test` script of their own, because running Vitest inside a package skips the root config.
- Tests run under Bun (`bun --bun vitest`), so code that uses Bun APIs runs as it does in production. `bun test` is Bun's own runner and ignores the Vitest config.
- `vitest.setup.ts` calls `addEqualityTesters()` from `@effect/vitest`, so `toEqual` and `toStrictEqual` compare `Option`, `Exit`, `Data` and Schema classes by Effect's `Equal`.
- Timeouts are Vitest's defaults. landmines' `no-flake-masking` rejects raising them; a slow test waits on the event it depends on instead.

### Versions

- Bun is pinned to one release in both `engines.bun` and `packageManager`, which are kept identical. Bun releases change runtime and bundler behaviour more than Node's do.
- Shared dependencies are pinned to exact versions in the root `workspaces.catalog`, and workspaces reference them as `"catalog:"`. Effect's packages are released together, so `effect` and every `@effect/*` package move as one, along with `vitest`, which `@effect/vitest` peers on.

### Effect language service

- `@effect/tsgo` provides the Effect language service to editors that use the workspace TypeScript. `.vscode/settings.json` selects it.
- Its diagnostics are reported by oxlint, through the `@effect/tsgo` `strict` preset, so the tsconfig plugin sets `diagnostics: false`.
- `bun install` runs `effect-tsgo patch --oxlint`, which adds the Effect rules to the installed oxlint. `bunx effect-tsgo unpatch --oxlint` reverts it. The patch checks that the installed `oxlint` and `oxlint-tsgolint` versions are ones `@effect/tsgo` supports.

## Lint conventions for Effect

Ultracite's presets are written for general TypeScript, and several of their rules fire on idiomatic Effect code. `oxlint.config.ts` adjusts those rules in named groups. Each row says which Effect pattern the default rule rejects. The `@effect/tsgo` `strict` preset is kept as shipped, apart from the API stability pair.

| Group | Rule | Effect pattern it rejects by default |
| --- | --- | --- |
| API stability | `effecttsgo/unstable-api-usage`, `effecttsgo/experimental-api-usage`: off | Effect marks modules unstable or experimental while their API may change between minor releases. It says nothing of quality, and `effect/cli`, `@effect/platform-*` and `@effect/vitest` are all marked. |
| Generators | `func-names`: generators exempt | `Effect.gen(function* () {})` and `Effect.fn("span")(function* () {})` take anonymous generators. `Effect.fn` names the span. |
|  | `require-yield`: off | An `Effect.gen` body that only returns a value has no `yield`. |
|  | `landmines-types/no-explicit-return-types`: off | `Effect.fn.Return<A, E, R>` is the way to annotate what an `Effect.fn` generator returns. |
|  | `typescript/consistent-return`: off | A generator ends in `return yield* new SomeError()` on one branch and `return value` on another. |
| Declarations | `max-classes-per-file`: off | A module declares a service class alongside the `Schema.TaggedError` classes it fails with. |
|  | `no-redeclare`: off | `const User = Schema.Struct(...)` and `type User = typeof User.Type` share a name. |
|  | `no-use-before-define`: same scope only | Error and schema classes are declared below the generators that `yield*` them, which run later. |
|  | `typescript/array-type`: generic | Effect writes `Array<A>` and `ReadonlyArray<A>`. |
|  | `typescript/method-signature-style`: off | Service shapes in `Context.Service<Self, { query(sql: string): Effect<...> }>` use method signatures. |
|  | `typescript/no-empty-interface`, `typescript/no-empty-object-type`: single `extends` allowed | `interface User extends Schema.Struct.Type<typeof User.fields> {}` names a schema's type. |
|  | `typescript/no-invalid-void-type`: off | `void` appears as a type argument, as in `Effect<void>`. |
|  | `unicorn/filename-case`: kebab or Pascal | A module named for its service or type is PascalCase, as Effect's own modules are (`Greetings.ts`). |
|  | `unicorn/throw-new-error`: off | `Schema.TaggedError<Self>()("Tag", {...})` is a call that looks like an error constructed without `new`. |
| Pipelines | `no-shadow`: off | Nested pipeline callbacks reuse names, and `@effect/vitest`'s `layer(...)((it) => ...)` shadows `it`. |
|  | `promise/prefer-await-to-callbacks`: off | Combinators such as `Effect.catch((error) => ...)` look like Node-style callbacks. |
|  | `typescript/promise-function-async`: off | `Effect.promise(() => fetch(url))` returns a promise without being `async`. |
|  | `typescript/unbound-method`: off | Services are records of closures, so `const { get } = yield* Users` is safe. |
| Dual APIs | `unicorn/no-array-for-each`, `unicorn/no-array-method-this-argument`, `unicorn/require-array-join-separator`: off | Effect's data-last `Array.forEach`, `Array.join` and similar look like the native array methods these rules target. |
| Tests | `vitest/no-standalone-expect`: knows `it.effect` and its variants | `expect` inside `it.effect(() => Effect.gen(...))` looks like it is outside a test. Ultracite's Vitest preset sets this rule in its own test-file override, so the setting only takes effect from an override that also enables the `vitest` plugin. |

`effecttsgo/schema-class-missing-brand` is on, as the preset ships it. It asks for a brand as the second type argument of Schema classes and errors, which makes them nominal: without it, any value of the same shape type-checks as an instance.

```ts
class InvalidName extends Schema.TaggedError<
  InvalidName,
  { readonly brand: unique symbol }
>()("InvalidName", { input: Schema.String }) {}
```

## About this template

- `packages/cli` is a small demo CLI that uses common Effect syntax on purpose: services and layers, `Effect.gen` and `Effect.fn`, Schema with brands and tagged errors, `Config`, `Option`, error recovery, and `@effect/vitest` tests. When Effect, `@effect/tsgo`, Ultracite or oxlint is upgraded, `check` and `test` over the demo show whether the lint conventions above still hold.
- To start a project from it, rename the root package, the `AGENTS.md` title and the `@bevuk/` workspace scope, and replace `packages/cli`.
