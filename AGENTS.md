# template

Bun monorepo: `apps/*` (programs) and `packages/*`, Effect 4, Vitest, oxlint and oxfmt through Ultracite, knip.

**This is still the template. To build a project with it, follow `TEMPLATE.md`.**

## Commands

- Install: `bun install` as needed.
- Validate: `bun run fix` uses the ultra-fast oxc toolchain to type check, lint, and format the codebase in seconds.
- Test: `bun run test`, or `bun --bun vitest run <path>` for one file. Do not use `bun test`.

## Reference

- Effect: `node_modules/.bun/node_modules/effect/AGENTS.md` guide and examples. Its standard library covers much more than effects: collections, predicates, matching, durations, parsing, see `docs/effect-common.md` for an overview. "Unstable" modules should be used - only their API may change.
- Bun: `docs/bun.md` lists Bun's runtime APIs by kind of work, with Effect equivalents noted. Bun's own docs are in `node_modules/.bun/node_modules/bun-types/docs/`.

## Code

These are guidelines, not rules. Each says which way to lean; where following one would make the code harder to read, readability wins. Follow the style of the code around a change before any of them.

- A file is about one thing and is named for it. What only that file uses can go in a directory beside it with the same name.
- Favor deep modules: a small interface over a lot of behavior. Avoid barrel exports. A package's `exports` lists what other packages may use.
- Input is parsed once, where it arrives, and trusted after that. Entry points (`main.ts`, routes, handlers) mostly wire: parse, call modules, show the result.
- A value's meaning belongs in its type. A comment that explains what a value is often marks a type worth writing.
- Tests sit beside the code they test, and go through the interface its callers rely on.
- Comments say what the code cannot: goals, reasons, external requirements. They do not repeat these guidelines, or code defined elsewhere.

### Names

A name is understood where it is read, without the rest of the file.

- Judge a name as it appears where it is used. Alone, inside its own file or imported by name, it carries all of its meaning. Reached through an owner, as `order.cancel()` or `Order.make`, the owner is part of the name.
- Prefer a name that carries its noun: `pendingFileBytes` over `held`, `followedTimelines` over `kept`, `timeline` over `one`. A single word suits a scope of a few lines.
- A name suggests what kind of thing it is. A function reads as an action, or as what it gives: `applyComposerEvent`, `bundlePathOf(instance)`, rather than `happened`. A value reads as a thing, and a boolean as a statement: `isZoomed`.
- PascalCase is for types, and what builds one hangs off it: `Port.make`, `new OrderStore()`. camelCase is for values and functions.
- A verb is honest about what the function does: whether it may come back empty, whether it changes anything.
- Watch for words that are both a noun and a verb. On an owner that could have one, `Event.draft` reads either way; a second word settles it: `draftEvent`, `eventDraft`.
- A name says what a thing is for, more than how it works or what type it is: `qualifiesForFreeShipping` over `isCartOver50`, `accounts` over `accountMap`.
- One name means one thing, and different names mean different things. If `getUser` and `getUserInfo` can only be told apart by reading them, one is misnamed.
- Spell words out, apart from terms of art such as `id`, `pid` and `url`. A number with a meaning gets a name.

### Functions

- A function does one thing, at one level: it decides and delegates, or it is a detail. Parts that could be given labels can be functions, until the only name left for a part restates its code.
- A function does what its name says and nothing more. One named as a question changes nothing.
- Arguments are few. Several that belong together are one object. A boolean that picks between two behaviors is often two functions.
- A piece of knowledge lives in one place. Code that only looks alike is not the same knowledge.

## Namespace modules

- A namespace module is a type and the functions about it: `Order.ts`, in PascalCase, imported as `import * as Order from "./Order.ts"`.
- It holds the type, `Order.Order`, and the smaller types it is made of; functions that build one, `Order.make`, `Order.fromJson`; and functions whose subject it is, `Order.cancel(order)`. A function that only takes one as an argument belongs with its own subject.
- Other files are plain kebab-case files whose exports are imported by name: `formatReceipt` from `receipts.ts`. Small types can live there too, beside what uses them.
- A class is imported by name: `OrderStore.layer`, not `OrderStore.OrderStore.layer`.
