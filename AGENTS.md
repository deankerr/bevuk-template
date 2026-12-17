# bevuk-template

Bun monorepo: `apps/*` (programs) and `packages/*`, Effect 4, Vitest, oxlint and oxfmt through Ultracite, knip.

**When building a new project with this template: replace the above description, delete everything below the `<!-- template -->` comment in `README.md`, delete the demo's counters (`packages/counter` and its use in `apps/demo`) once your own packages follow its patterns, rename `apps/demo` after the project's program (the directory, the package name and the bundle in its `package.json`, the command in its `main.ts`, the path in the root `dev` script, `name` in `scripts/daemon-control/Program.ts`, and the mentions in these docs; or, if the project runs no daemon, delete `apps/demo`, `scripts/daemon-control` and the root `dev` and `daemon-control` scripts instead), replace all references to `bevuk-template`, run `bun install` to update `bun.lock`, and remove this message.**

## Reference

- **Effect:** `node_modules/.bun/node_modules/effect/AGENTS.md` guide and examples. Its standard library covers much more than effects: collections, predicates, matching, durations, parsing, HTTP, CLI, see `docs/effect-common.md` for an overview. "Unstable" modules should be used - only their API may change.
- **Bun:** `docs/bun.md` lists Bun's runtime APIs by kind of work, with Effect equivalents noted. Bun's own docs are in `node_modules/.bun/node_modules/bun-types/docs/`.

## Modules

- **A file is public, its directory is private.** A module is one file about one noun (`Order.ts`). A directory beside it with the same name (`Order/`) holds that module's internals, imported only by the module and the files inside the directory. The pattern can be applied recursively. Library package `exports` lists the top-level modules.
- **Shared internals:** a part two modules need is often a concept worth its own module. Where it isn't, it can live in a private directory both import from, such as `internal/`.
- **Case:** a noun module is PascalCase, at any level; other files are kebab-case.
- **Use:** a noun module is imported as a namespace, as Effect's are (`import * as Order from "./Order.ts"`). Names inside are short and read with the noun at the call site (`Order.total`), and the main shape shares the module's name (`Order.Order`).
- **Schemas:** a module exports the schema, not a type beside it. A use site writes `typeof Order.Order.Type`.
- **Boundaries:** input is decoded once, where it arrives, and trusted after that. Entry points (`main.ts`, routes, handlers) wire: decode, call modules, map the result.
- **Tests** sit beside the module they test (`Order.test.ts`), and go through the same public interface that its callers rely on.
- **Docs:** the code is the documentation. Write only what the code itself cannot explain.

## Daemons

A daemon is a long-running process that is the one way to a shared resource, such as a store: it does whatever is asked of the resource, for every client.

- **Words.** A _daemon_ is the process. An _instance_ is a deployment `scripts/daemon-control/config.ts` names, with the _settings_ its daemon is started with. Its _start record_ says what it was last started with, so that it can be reached after the settings change.
- **`apps/demo`** is the program. `serve` runs the daemon: `Daemon.serve` serves an RPC group, with status and stop beside it, at a hostname and port, and keeps its data in `--data-dir`. A second daemon on the same port fails as it starts, so the port is its lock. The other commands ask it, over `Daemon.connect`. Run from source, the data is in `.data` and the port, 7700 to 8699, is derived from the working directory, so each checkout asks its own daemon. The version is `BUILD_VERSION`, written into a bundle when it is built, and `dev` from source.
- **A package brings its own commands.** `packages/counter` has the RPC group (`Counter.Rpcs`, in the module a client needs), what does it (`CounterHandlers`), and its CLI (`CounterCli`), which `apps/demo` includes and gives a connection.
- **`scripts/daemon-control`** deploys the program to the instances `config.ts` lists, and runs each one's daemon in the background from `.daemon-control/<instance>/`: the bundle, `output.log`, the start record `start.json`, and, by its settings, its data. It runs the program's own commands, mirrored in `Program.ts` without importing the program, so a change to the program's commands, flags, `status` line or build script is made there too.

| Command | Does |
| --- | --- |
| `bun run dev serve` | The daemon from source, in the foreground |
| `bun run dev counter get\|add\|remove\|list` | Asks the daemon run from source |
| `bun run daemon-control deploy <instance>` | Runs `apps/demo`'s `build` script (the checks, then the bundle), stops the instance with the build it replaces, copies the bundle in and starts it again |
| `bun run daemon-control start\|stop <instance>` | Start waits until the process it started answers, or shows what it printed when it ends first |
| `bun run daemon-control status [instance]` | What each instance, or one, runs |
| `bun run daemon-control logs <instance> [-n 40] [-f]` | What an instance has printed |
| `bun .daemon-control/<instance>/demo.js <command> --port <port>` | The program, asking that instance |

- Restart `bun run dev serve` after a change: a daemon keeps the code it started with.

## Checks

| Command | Does |
| --- | --- |
| `bun run check` | Format check, lint and type check of the whole repo, in a few seconds |
| `bun run fix` | Format and lint autofix |
| `bun run knip` | Unused files, exports and dependencies |
| `bun --bun vitest run [path]` | Tests, all or one file; `bun run test` inside a package runs that package's |
| `bun --bun vitest related <files> --run` | Tests that import the given files |

- Type checking is part of `check`: oxlint runs TypeScript (`typeCheck`) with the Effect diagnostics. There is no separate `typecheck` script.
- Do not use `bun test` which is Bun's own runner, not Vitest config.
- Commits run `fix` on staged files; pushes run `check`, `knip` and the tests.
