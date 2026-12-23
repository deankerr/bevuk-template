# Effect utilities

Modules for everyday work with values. They are synchronous and work in any code, without the Effect runtime. Each module is one file, `node_modules/.bun/node_modules/effect/src/<Module>.ts`. Modules from a subpath such as `effect/encoding` are imported from it, e.g. `import { Base64 } from "effect/encoding"`, and live in that folder of `src/`.

## Lists and collections

- **Array**: grouping, splitting and reshaping arrays. `groupBy`, `partition`, `dedupe`, `chunksOf`, `window`, `sortBy`, `findFirst` returning an Option, `NonEmptyArray`.
- **Iterable**: the same operations, lazy, over generators and large sources. `map`, `filter`, `chunksOf`, `unfold`.
- **HashMap**, **HashSet**: immutable maps and sets whose keys compare by value, not by reference.
- **Trie**: lookup by string prefix. `keysWithPrefix`, `longestPrefixOf`.
- **MutableHashMap**, **MutableHashSet**, **MutableList**, **MutableRef**: in-place versions with value-equality keys.

## Objects

- **Struct**: reshaping plain objects. `pick`, `omit`, `evolve`, `renameKeys`, `makeReducer` for merging field by field.
- **Record**: string-keyed dictionaries. `map`, `filter`, `mapKeys`, `get` returning an Option, `fromIterableBy`, `makeReducerUnion` for merging dictionaries.
- **Tuple**: fixed-length arrays. `make`, `evolve`.
- **Optic**: lenses for updates deep inside immutable data.

## Missing values and failures

- **Option**: a value that may be absent. `fromNullishOr`, `getOrElse`, `match`.
- **Result**: success or failure as a value, without throwing. `try`, `liftPredicate`, `match`.
- **UndefinedOr**: Option-style helpers that keep a plain `A | undefined`.

## Narrowing and branching

- **Match**: exhaustive matching on literals, unions and tagged objects. `Match.value`, `when`, `valueTags`, `exhaustive`.
- **Predicate**: type guards. Effect's guide covers them under "Runtime type guards". `isObject`, `isString`, `isTagged`, `hasProperty`, `isNotNullish`, `and`, `or`.

## Comparing and sorting

- **Order**: comparators. `mapInput` sorts by a field, `combine` breaks ties, plus `min`, `max`, `clamp`.
- **Equivalence**: custom equality, e.g. `mapInput` to compare by a field.
- **Equal**, **Hash**: structural equality, which HashMap and HashSet use. `Equal.equals` compares plain objects and arrays by their contents.

## Domain values

Shown with examples in `domain-modeling.md`.

- **Schema**: types with rules, and decoding and encoding. `Struct`, `Literals`, `TaggedUnion`, `brand`, `decodeUnknownResult`.
- **Data**: tagged unions that stay in memory, with their constructors and matching. `TaggedEnum`, `taggedEnum`.
- **Redacted**: secrets that print as `<redacted>` in logs and JSON. `make`, `value`.

## Text and numbers

- **String**: case conversion and multi-line text. `camelCase`, `kebabCase`, `stripMargin`.
- **Number**: `parse` returning an Option, `clamp`, `between`, `sumAll`, `round` to a precision.
- **BigDecimal**: exact decimal arithmetic, for money. `fromString`, `round`.
- **RegExp**: `escape` for literal text in a pattern.
- **Rational**: exact fractions, where `1/3` stays `1/3`.
- **ByteSize**: byte counts with units. `fromString("10 MiB")`, `mebibytes(5)`, `isGreaterThan`, and `format` for display: `1.5 KiB`.

## Time

- **Duration**: lengths of time. `minutes(5)`, `fromInput("5 minutes")`, `toMillis`.
- **DateTime**: instants and time zones. `add({ days: 1 })`, `makeZoned`, `formatIso`.
- **Cron**: cron expressions. `parse`, `next` occurrence.

## Ids and encodings

- **SecureRandom** (`effect/crypto`): `uuidV4Unsafe`, `uuidV7Unsafe` and `ulidUnsafe` generate ids synchronously.
- **Digest** (`effect/crypto`): `sha256`, `sha512` and `md5`, for content hashes and cache keys. The exception here: hashing goes through the Digest service, and returns an Effect.
- **Base64**, **Base64Url**, **Hex** (`effect/encoding`): `encode`, and `decode` returning a Result.

## Versions, patterns and URLs

- **SemVer**: `parse`, `format`, `Order`, `bumpMinor` and the other bumps, `isPrerelease`.
- **SemVerRange**: npm-style ranges such as `^1.2` and `~1.2.3`. `matches`, `maxSatisfying`.
- **Glob**, **PathFilter**, **IgnoreFile**: glob matching without touching the disk, ordered include and exclude rules, and `.gitignore` or `.dockerignore` parsing into a PathFilter.
- **Url**, **UrlParams** (`effect/http`): immutable edits to URLs and query strings. `fromString`, `setPathname`, `modifyUrlParams`.

## Graphs

- **Graph**: nodes and edges. `topo` for a dependency order, `findCycle`, `isAcyclic`, `dijkstra`, `bfs`, `dfs`, `connectedComponents`, and `toMermaid` for diagrams.
- **HashRing**: consistent hashing of keys onto nodes, for sharding.

## Functions, JSON and display

- **Function**: `pipe`, `flow`, and `dual` for functions that take their data first or last.
- **TextDiff**: `diff`, `lines`, `unified` for showing changes, `apply` to apply them.
- **JsonPatch**: `get(a, b)` produces an RFC 6902 patch, `apply` applies it.
- **JsonPointer**: escaping path tokens.
- **Formatter**: `format` for any value, safe with circular references and Redacted.
