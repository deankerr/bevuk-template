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

### Layout

- There is no build step. Bun runs TypeScript directly, so the CLI's `bin` points at `src/main.ts` and packages import each other's source.
- Each package has its own `tsconfig.json` with an `include`, extending `tsconfig.base.json`. There are no project references: they need `composite` and declaration output, which conflict with `noEmit` and `allowImportingTsExtensions`. The root `tsconfig.json` covers only the root config files.
- `noErrorTruncation` is on because Effect's types are long, and TypeScript otherwise cuts them short in error messages, often where the mismatch is.
- `prepare` runs `lefthook install` only inside a git checkout, so `bun install` also works in a Docker build or an unpacked tarball.

### Checks

- `check` is the only type check. oxlint's `typeCheck` option runs TypeScript, with the Effect diagnostics, as part of linting, so there is no `typecheck` or `tsc` script. A root `tsc -b` would check only the config files.
- `check` covers the whole repo in a few seconds.
- `reportUnusedDisableDirectives` is an error, so a disable comment that no longer suppresses anything fails `check` and is deleted rather than left behind.
- `pre-commit` runs `fix` on staged files and re-stages them. It never fails a commit, so formatting is never left to hand edits.
- `pre-push` runs `check`, `knip` and `test` in parallel. CI (`.github/workflows/ci.yml`) runs the same three as separate jobs, named so they can be required status checks.

### Tests

- The root `vitest.config.ts` runs every `packages/*` as a project of one Vitest run, so one worker pool serves every package. Each package's `test` script runs Vitest with the root config, filtered to the package's own directory (`"$PWD/"`), so `bun run test` works from inside a package and the script is the same in every package. Vitest started in a package without `--config` would skip the root config.
- Tests run under Bun (`bun --bun vitest`), so code that uses Bun APIs runs as it does in production. `bun test` is Bun's own runner and ignores the Vitest config.
- `vitest.setup.ts` calls `addEqualityTesters()` from `@effect/vitest`, so `toEqual` and `toStrictEqual` compare `Option`, `Exit`, `Data` and Schema classes by Effect's `Equal`. It is a root devDependency because the root setup file imports it.
- Timeouts are Vitest's defaults. landmines' `no-flake-masking` rejects raising them; a slow test waits on the event it depends on instead.

### Versions

- Bun is pinned to one release in both `engines.bun` and `packageManager`, which are kept identical. Bun releases change runtime and bundler behaviour more than Node's do.
- Shared dependencies are pinned to exact versions in the root `workspaces.catalog`, and workspaces reference them as `"catalog:"`. Effect's packages are released together, so `effect` and every `@effect/*` package move as one, along with `vitest`, which `@effect/vitest` peers on.
- Lint, format and type-check tools are pinned to exact versions in the root `devDependencies`, including `typescript` and `@types/bun`, which matches the Bun version. `effect-tsgo patch` checks that the installed `oxlint` and `oxlint-tsgolint` are versions it supports, so these move together on purpose.
- `bunfig.toml` sets `minimumReleaseAge` to one day: a release newer than that is not installed, so a compromised publish has time to be caught and pulled first.

### Effect language service

- `@effect/tsgo` also provides the Effect language service (hovers, completions, refactors) to editors that use the workspace TypeScript.
- Its diagnostics are reported by oxlint, through the `@effect/tsgo` `strict` and `effectNative` presets, so the tsconfig plugin sets `diagnostics: false`.
- `bun install` runs `effect-tsgo patch --oxlint`, which adds the Effect rules to the installed oxlint. `bunx effect-tsgo unpatch --oxlint` reverts it. The patch checks that the installed `oxlint` and `oxlint-tsgolint` versions are ones `@effect/tsgo` supports.

## Reference docs for agents

`docs/` holds cheatsheets written for agents rather than people: short lists of what Effect and Bun provide, each entry with a few function names, so that an agent knows a module exists and reads its source when it needs one. AGENTS.md points to them.

- `effect-modules.md`: commonly useful Effect modules, most of them usable in any TypeScript.
- `effect-cli-tools.md`, `effect-network-requests.md`, `effect-servers.md`, `effect-coordination.md`: less familiar Effect modules, by kind of work.
- `bun.md`: Bun's runtime APIs, with Effect equivalents noted.

They are a starting point to edit per project: remove the files and entries a project will never use, and add what it relies on. Every entry costs context for the agents that read it, so an unused one is worth deleting.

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

### Effect-native code

The `@effect/tsgo` `effectNative` preset is on, with its rules raised to errors. Application code uses Effect's modules and services instead of the platform's: `Console`, `Clock` and `DateTime`, `Random`, `HttpClient`, `Config`, `FileSystem` and `Path`, Schema for JSON, tagged errors instead of `extends Error`, and Effect's Array, Record, String and Number helpers. Services make the code testable with TestClock, TestConsole and replacement layers. Root config files (`*.config.ts`, `vitest.setup.ts`) are exempt, since they run outside any Effect program.

The preset is a default, and can be relaxed per project. Its rules come in three groups:

- Rules ending in `-in-effect`, such as `global-date-in-effect` and `promise-all-in-effect`, apply only inside Effect code. Keeping only these allows plain TypeScript and Bun's own APIs (see `docs/bun.md`) outside Effect while keeping Effect code on services.
- Their counterparts without the suffix (`global-date`, `global-fetch`, `process-env`, `node-builtin-import`, `async-function`, `new-promise` and others) apply everywhere.
- `prefer-effect-array`, `prefer-effect-record`, `prefer-effect-string` and `prefer-effect-number` ask for Effect's helpers over native methods.

To relax it, replace `effectNativeAsErrors` in `oxlint.config.ts` with a filtered copy of `effectNative.rules`, or turn individual rules off.

### Schema class brands

`effecttsgo/schema-class-missing-brand` is on, as the preset ships it. It asks for a brand as the second type argument of Schema classes and errors, which makes them nominal: without it, any value of the same shape type-checks as an instance.

```ts
class InvalidName extends Schema.TaggedError<
  InvalidName,
  { readonly brand: unique symbol }
>()("InvalidName", { input: Schema.String }) {}
```

## About this template

- `packages/cli` is a small demo CLI laid out as AGENTS.md's Modules section describes: `Name.ts` and `Greetings.ts` are modules, `Greetings/` holds what is private to `Greetings.ts`, and `main.ts` only wires. It uses common Effect syntax on purpose: services and layers, `Effect.gen` and `Effect.fn`, Schema with brands and tagged errors, `Config`, `Option`, error recovery, and `@effect/vitest` tests. When Effect, `@effect/tsgo`, Ultracite or oxlint is upgraded, `check` and `test` over the demo show whether the lint conventions above still hold.
- To start a project from it, rename the root package, the `AGENTS.md` title and the `@bevuk/` workspace scope, and replace `packages/cli`.
