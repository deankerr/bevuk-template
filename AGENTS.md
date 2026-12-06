# bevuk-template

Bun monorepo: `packages/*`, Effect 4, Vitest, oxlint and oxfmt through Ultracite, knip.

## Reference

- **Effect:** `node_modules/.bun/node_modules/effect/` is the installed version, which the web often isn't. `AGENTS.md` is its guide, `ai-docs/src/index.md` indexes worked examples, and `src/` has one file per module. Its standard library covers much more than effects: collections, strings, durations, parsing, retries, concurrency, HTTP, CLI. Modules marked unstable are in regular use here.
- **Effect modules:** `docs/effect-modules.md` lists commonly useful modules (collections, Option, Match, Order, time, ids and others), each with a few example functions. Lists of less familiar modules by kind of work: `docs/effect-cli-tools.md`, `effect-network-requests.md`, `effect-servers.md` and `effect-coordination.md`.
- **Bun:** `docs/bun.md` lists Bun's runtime APIs by kind of work, with Effect equivalents noted. Bun's own docs are in `node_modules/.bun/node_modules/bun-types/docs/`.
- **Versions:** shared dependencies, Effect's included, are set once in the root `workspaces.catalog` and referenced as `"catalog:"`.

## Modules

- **A file is public, its directory is private.** A module is one file about one noun (`Order.ts`). A directory beside it with the same name (`Order/`) holds that module's private parts, imported only by the module and the files inside the directory. The rule repeats at every level, and in a library the package's `exports` lists the top-level modules.
- **Shared internals:** a part two modules need is often a concept worth its own module. Where it isn't, it can live in a private directory both import from, such as `internal/`.
- **Case:** a noun module is PascalCase, at any level; other files are kebab-case.
- **Use:** a module is imported as a namespace, as Effect's are (`import * as Order from "./Order.ts"`). Names inside are short and read with the noun at the call site (`Order.total`), and the main shape shares the module's name (`Order.Order`).
- **Schemas:** a module exports the schema, not a type beside it. A use site writes `typeof Order.Order.Type`.
- **Boundaries:** input is decoded once, where it arrives, and trusted after that. Entry points (`main.ts`, routes, handlers) wire: decode, call modules, map the result.
- **Tests** sit beside the module they test (`Order.test.ts`), and mostly go through its public interface, which is what its callers rely on.
- **Docs:** the code is the documentation. Written docs hold what code can't show: a reason, a measurement, a quirk, usually as a comment beside the code. Each thing is said once, where it belongs, and a change that makes a line untrue fixes it.

These are guidelines, and `packages/cli` follows them. An exception is fine when the commit says why.

## Checks

| Command | Does |
| --- | --- |
| `bun run check` | Format check, lint and type check of the whole repo, in a few seconds |
| `bun run fix` | Format and lint autofix |
| `bun run knip` | Unused files, exports and dependencies |
| `bun --bun vitest run [path]` | Tests, all or one file; `bun run test` inside a package runs that package's |
| `bun --bun vitest related <files> --run` | Tests that import the given files |

- Type checking is part of `check`: oxlint runs TypeScript (`typeCheck`) with the Effect diagnostics. There is no separate `typecheck` script; root `tsc -b` covers only the config files.
- `bun test` is Bun's own runner, which ignores the Vitest config.
- Commits run `fix` on staged files; pushes run `check`, `knip` and the tests.
- Lint rules adjusted for Effect idioms are listed, with reasons, in the README.
