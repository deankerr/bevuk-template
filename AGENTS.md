# template

Bun monorepo: `apps/*` (programs) and `packages/*`, Effect 4, Vitest, oxlint and oxfmt through Ultracite, knip.

**This is still the template. To build a project with it, follow `TEMPLATE.md`.**

## Commands

- Install: `bun install` as needed.
- Validate: `bun run fix` uses the ultra-fast oxc toolchain to type check, lint, and format the codebase in seconds.
- Test: `bun run test`, or `bun --bun vitest run <path>` for one file. Do not use `bun test`.

## Reference

- Effect: `docs/reference/effect/index.md` lists what Effect already has for files and paths, processes, commands and prompts, config, logging, HTTP, RPC, sockets, storage, queues, pub/sub, limits, schedules, caches and graphs, and for everyday work with values.

## Code Guidelines

- A file is about one thing and is named for it. What only that file uses can go in a directory beside it with the same name.
- Favor deep modules: a small interface over a lot of behavior.
- Avoid barrel exports. A package's `exports` lists what other packages may use.
- Use `imports` to help shape a package's internal interface.
- Input is parsed once, where it arrives, and trusted after that. Entry points (`main.ts`, routes, handlers) mostly wire: parse, call modules, show the result.
- Test a module through its public interface.
- Comments should be rare and say only what the code cannot.

### Names

- Names should be intuitive and descriptive, not deceptive.
- Clearly distinguish functions from data. Do not use a bare noun as a function name.
- Avoid past participles.
- Use PascalCase for something that can be instantiated with a constructor.
- If a name is no longer accurate after a refactor, the name must change.

## Namespace modules

- A namespace module is a type and the functions about it: `Order.ts`, in PascalCase, imported as `import * as Order from "./Order.ts"`.
- It holds the type, `Order.Order`, and the smaller types it is made of; functions that build one, `Order.make`, `Order.fromJson`; and functions whose subject it is, `Order.cancel(order)`. A function that only takes one as an argument belongs with its own subject.
- Other files are plain kebab-case files whose exports are imported by name: `formatReceipt` from `receipts.ts`. Small types can live there too, beside what uses them.
- A class is imported by name: `OrderStore.layer`, not `OrderStore.OrderStore.layer`.
