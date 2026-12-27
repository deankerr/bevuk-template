# Effect's standard library

Modules for everyday work with values. They are synchronous and work in any code, without the Effect runtime. Each module is one file, `node_modules/.bun/node_modules/effect/src/<Module>.ts`. Modules from a subpath such as `effect/encoding` are imported from it, e.g. `import { Base64 } from "effect/encoding"`, and live in that folder of `src/`.

Each entry begins with what it takes the place of. Types, parsers and tagged unions are in `domain-modeling.md`.

## Comparing and sorting

- **Equivalence**: in place of an `isSameName(a, b)` function. `mapInput` compares by a field, or after normalizing: `Equivalence.mapInput(Equivalence.String, toLowerCase)`. `Array.dedupeWith`, `containsWith`, `unionWith`, `differenceWith` and `groupWith` each take one.
- **Order**: in place of a `sort` callback. `mapInput` sorts by a field, `combine` breaks ties, plus `min`, `max`, `clamp`. `Array.sort` and `sortWith` take one.
- **Equal**, **Hash**: in place of comparing JSON text or field by field. `Equal.equals` compares plain objects and arrays by their contents, and HashMap and HashSet use it.

## Narrowing and branching

- **Match**: in place of a `switch` that can miss a case. `Match.value`, `when`, `valueTags` for any value with a `_tag`, `exhaustive`. A tagged union made with Schema or Data has its own `match`: `domain-modeling.md`.
- **Predicate**: in place of a hand-written type guard, `typeof` chain or `"key" in value`. Effect's guide covers them under "Runtime type guards". `isObject`, `isString`, `isTagged`, `hasProperty`, `isNotNullish`, `isNotUndefined`, `and`, `or`.

## Missing values and failures

- **Option**: in place of `undefined`, `null` or `-1` for "none". `fromNullishOr`, `getOrElse`, `match`.
- **Result**: in place of `try` and `catch`, or a thrown error for bad input. Success or failure as a value. `try`, `liftPredicate`, `map`, `mapError`, `match`.
- **UndefinedOr**: Option's helpers for a plain `A | undefined`.

## Maps and sets

- **HashMap**, **HashSet**: in place of a `Map` or `Set` whose keys are objects, which those compare by reference. Immutable, with keys compared by value: `HashSet.has(HashSet.make({ a: 1 }), { a: 1 })` is true.
- **Trie**: in place of filtering every key with `startsWith`. `keysWithPrefix`, `longestPrefixOf`.
- **MutableHashMap**, **MutableHashSet**, **MutableList**, **MutableRef**: in-place versions with value-equality keys.

## Objects

- **Struct**: in place of spreads that reshape a plain object. `pick`, `omit`, `evolve`, `renameKeys`, `makeReducer` for merging field by field.
- **Record**: in place of `Object.entries` round trips over a string-keyed dictionary. `map`, `filter`, `mapKeys`, `get` returning an Option, `fromIterableBy`, `makeReducerUnion` for merging dictionaries.
- **Tuple**: fixed-length arrays. `make`, `evolve`.
- **Optic**: in place of nested spreads. Lenses for updates deep inside immutable data.

## Lists

- **Array**: in place of a loop that groups, splits or reshapes. `groupBy`, `partition`, `dedupe`, `chunksOf`, `window`, `zip`, `sortBy`, `findFirst` returning an Option, and `NonEmptyArray` for a list that is known to have an item.
- **Iterable**: the same operations, lazy, over generators and large sources. `map`, `filter`, `chunksOf`, `unfold`.

## Domain values

Shown with examples in `domain-modeling.md`.

- **Schema**: types with rules, and decoding and encoding. `Struct`, `Literals`, `TaggedUnion`, `brand`, `decodeTo`, `decodeUnknownResult`.
- **Data**: tagged unions that stay in memory, with their constructors and matching. `TaggedEnum`, `taggedEnum`.
- **Redacted**: in place of a secret held as a plain string. It prints as `<redacted>` in logs and JSON. `make`, `value`.

## Text and numbers

- **String**: case conversion and multi-line text. `camelCase`, `kebabCase`, `stripMargin`. Its functions also come data-last, for `pipe` and `flow`.
- **Number**: `parse` returning an Option, `clamp`, `between`, `sumAll`, `round` to a precision.
- **BigDecimal**: in place of floating-point arithmetic on money. `fromString`, `round`.
- **RegExp**: `escape` for literal text in a pattern.
- **Rational**: exact fractions, where `1/3` stays `1/3`.
- **ByteSize**: byte counts with units. `fromString("10 MiB")`, `mebibytes(5)`, `isGreaterThan`, and `format` for display: `1.5 KiB`.

## Encodings and formats

- **Base64**, **Base64Url**, **Hex** (`effect/encoding`): `encode`, and `decode` returning a Result.
- **Yaml**, **Toml**, **Jsonc**, **Json5**, **Ini** (`effect/encoding`): `parse` text to a plain value, synchronously; Yaml also has `stringify`. A Schema can decode the result.
- **Host**, **IpNetwork** (`effect/net`): in place of splitting `host:port` by hand. `hostPortFromString`, `formatHostPort`, and `contains` for CIDR checks.
- **CommandLine** (`effect/process`): `quote` and `join` build shell-safe command strings, and `display` shows a command for logs.
- **Url**, **UrlParams** (`effect/http`): immutable edits to URLs and query strings. `fromString`, `setPathname`, `modifyUrlParams`.

## Time

- **Duration**: in place of a number of milliseconds. `minutes(5)`, `fromInput("5 minutes")`, `toMillis`.
- **DateTime**: instants and time zones. `add({ days: 1 })`, `makeZoned`, `formatIso`.
- **Cron**: cron expressions. `parse`, `next` occurrence.

## Ids

- **SecureRandom** (`effect/crypto`): `uuidV4Unsafe`, `uuidV7Unsafe` and `ulidUnsafe` generate ids synchronously.
- **Digest** (`effect/crypto`): `sha256`, `sha512` and `md5`, for content hashes and cache keys. The exception here: hashing goes through the Digest service, and returns an Effect.

## Versions and patterns

- **SemVer**: `parse`, `format`, `Order`, `bumpMinor` and the other bumps, `isPrerelease`.
- **SemVerRange**: npm-style ranges such as `^1.2` and `~1.2.3`. `matches`, `maxSatisfying`.
- **Glob**, **PathFilter**, **IgnoreFile**: glob matching without touching the disk, ordered include and exclude rules, and `.gitignore` or `.dockerignore` parsing into a PathFilter.

## Graphs

- **Graph**: nodes and edges. `topo` for a dependency order, `findCycle`, `isAcyclic`, `dijkstra`, `bfs`, `dfs`, `connectedComponents`, and `toMermaid` for diagrams.
- **HashRing**: consistent hashing of keys onto nodes, for sharding.

## Functions, JSON and display

- **Function**: `pipe`, `flow`, and `dual` for functions that take their data first or last.
- **TextDiff**: `diff`, `lines`, `unified` for showing changes, `apply` to apply them.
- **JsonPatch**: `get(a, b)` produces an RFC 6902 patch, `apply` applies it.
- **JsonPointer**: escaping path tokens.
- **Formatter**: `format` for any value, safe with circular references and Redacted.
