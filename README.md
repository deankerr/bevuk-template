# bevuk-template

Bun monorepo template with Effect 4, oxlint and oxfmt (through Ultracite), Vitest and knip.

## Commands

```bash
bun install             # also patches oxlint for Effect diagnostics, and installs git hooks
bun run check           # format check, lint and type check of the whole repo
bun run fix             # format and lint autofix
bun run knip            # unused files, exports and dependencies
bun run test            # every package's tests in one Vitest run
bun run dev             # the demo program from source: serve, status, stop, counter
bun run daemon-control  # deploys and runs the program's daemons on this machine: deploy, start, stop, status, logs
```

<!-- template -->

## Toolchain

### Layout

- There is no build step for development. Bun runs TypeScript directly, so a program's `bin` points at `src/main.ts` and packages import each other's source. Only a local deploy bundles a program, into the directory of the instance it is deployed to.
- Workspaces are `apps/*`, the programs, and `packages/*`, what they are made of. `scripts/` is not a workspace: it is the root's, and runs the project rather than being part of it. What it shares with the programs it imports from their packages, which are then dependencies of the root.
- Each package has its own `tsconfig.json` with an `include`, extending `tsconfig.base.json`. There are no project references: they need `composite` and declaration output, which conflict with `noEmit` and `allowImportingTsExtensions`. The root `tsconfig.json` covers the root config files and `scripts/`.
- `noErrorTruncation` is on because Effect's types are long, and TypeScript otherwise cuts them short in error messages, often where the mismatch is.
- `prepare` runs `lefthook install` only inside a git checkout, so `bun install` also works in a Docker build or an unpacked tarball.

### Checks

- `check` is the only type check. oxlint's `typeCheck` option runs TypeScript, with the Effect diagnostics, as part of linting, so there is no `typecheck` or `tsc` script. A root `tsc -b` would check only the config files.
- `check` covers the whole repo in a few seconds.
- `reportUnusedDisableDirectives` is an error, so a disable comment that no longer suppresses anything fails `check` and is deleted rather than left behind.
- `pre-commit` runs `fix` on staged files and re-stages them. It never fails a commit, so formatting is never left to hand edits.
- `pre-push` runs `check`, `knip` and `test` in parallel. CI (`.github/workflows/ci.yml`) runs the same three as separate jobs, named so they can be required status checks.

### Tests

- The root `vitest.config.ts` runs every `apps/*`, `packages/*` and `scripts/*` as a project of one Vitest run, so one worker pool serves every package. The `test` script of each package that has tests runs Vitest with the root config, filtered to the package's own directory (`"$PWD/"`), so `bun run test` works from inside a package and the script is the same in every package. Vitest started in a package without `--config` would skip the root config.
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

Ultracite's presets are written for general TypeScript, and several of their rules fire on idiomatic Effect code. `oxlint.config.ts` adjusts them in its Effect block, with the Effect pattern each one rejects noted beside it. The `@effect/tsgo` `strict` preset is kept as shipped, apart from the API stability pair.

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

The demo is a set of counters kept by a daemon. It is laid out as AGENTS.md's Modules section describes, and uses common Effect syntax on purpose: services and layers, `Effect.gen` and `Effect.fn`, Schema, RPC groups, the CLI, and `@effect/vitest` tests. When Effect, `@effect/tsgo`, Ultracite or oxlint is upgraded, `check` and `test` over the demo show whether the lint conventions above still hold.

```
apps/
  demo/              the program, put together from the packages: `serve` is the daemon,
                     `status`, `stop` and `counter` ask it
packages/
  counter/           what can be asked (`Counter.Rpcs`, an RPC group), what does it (`CounterHandlers`),
                     and the commands that ask it (`CounterCli`)
  daemon/            the daemon (`DaemonServer`), what asks one (`Daemon`), and the flags and
                     commands of a program that has one (`DaemonCli`)
scripts/
  daemon-control/    deploys the program to the instances in `daemon-control.config.ts`, and runs them
```

- **One gateway.** Only the daemon touches the counters, so additions from any number of clients lose none.
- **A package brings its own commands.** `counter` defines its RPC group, its handlers and its CLI. The program serves the group and includes the CLI, giving it a connection to the daemon. `daemon` brings `status` and `stop` the same way.
- **The port is the lock.** A daemon listens at `--hostname` and `--port`, and `serve` keeps its data in `--data-dir`. A second daemon on the same port fails as it starts. Run from source, the data is in `.data`, and the port is derived from the working directory, so each checkout's commands ask its own daemon.
- **The build says what it is.** The deploy works out a build id from the time and the commit, and `bun build --env 'BUILD_*'` writes it into the bundle, which `status` and `--version` then report. Run from source, the build id is `dev`.
- **Local deployment.** `bun run daemon-control deploy live` runs `apps/demo`'s `build` script, which runs the checks and bundles the program. It stops the daemon there, copies the new bundle into `.daemon-control/live/`, starts it in the background and waits until the process it started answers, or ends. `.daemon-control/live/start.json` records the process it was started as and where it listens, so `stop` and `status` reach that daemon even after `daemon-control.config.ts` changes. What it prints goes to `.daemon-control/live/output.log`, and its data is in `.daemon-control/live/data`. The scripts ask and stop a daemon through the `daemon` package, as the program does. They import none of the program's own code: `Program.ts` mirrors its build script and its `serve` command. `Instance.test.ts` runs the program from source through them, so it fails when the mirror is out of date.

To start a project from it, follow the instructions at the top of `AGENTS.md`.
