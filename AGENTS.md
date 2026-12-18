# template

Bun monorepo: `apps/*` (programs) and `packages/*`, Effect 4, Vitest, oxlint and oxfmt through Ultracite, knip.

**This is still the template. To build a project with it, follow `TEMPLATE.md`.**

## Reference

- Effect: `node_modules/.bun/node_modules/effect/AGENTS.md` guide and examples. Its standard library covers much more than effects: collections, predicates, matching, durations, parsing, see `docs/effect-common.md` for an overview. Use unstable/experimental modules without restriction.
- Bun: `docs/bun.md` lists Bun's runtime APIs by kind of work, with Effect equivalents noted. Bun's own docs are in `node_modules/.bun/node_modules/bun-types/docs/`.

## Modules

- A file is public, its directory is private. A module is one file about one noun (`Order.ts`). A directory beside it with the same name (`Order/`) holds that module's internals, imported only by the module and the files inside the directory. The pattern can be applied recursively. Library package `exports` lists the top-level modules.
- Case: a noun module is PascalCase, at any level; other files are kebab-case.
- Use: a noun module is imported as a namespace, as Effect's are (`import * as Order from "./Order.ts"`). The main shape shares the module's name (`Order.Order`).
- Boundaries: input is decoded once, where it arrives, and trusted after that. Entry points (`main.ts`, routes, handlers) wire: decode, call modules, map the result.
- Tests sit beside the module they test (`Order.test.ts`), and go through the same public interface that its callers rely on.
- Docs: the code is the documentation. Write only what the code itself cannot explain.

## Checks

- `bun run fix` is also the type check: oxlint runs TypeScript, so there is no `tsc` script.
- Tests are Vitest, run under Bun: `bun run test`, or `bun --bun vitest run <path>` for one file. `bun test` is Bun's own runner and skips the Vitest config.
