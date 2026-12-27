# Domain modeling

What Effect has for giving data precise types. None of it needs the Effect runtime. Effect's own advice is in its guide, `node_modules/.bun/node_modules/effect/AGENTS.md`, under "Defining schemas and domain models", and in the `SCHEMA.md` linked from there. Its examples, under `node_modules/.bun/node_modules/effect/ai-docs/src/`: `01_effect/02_schema/10_schema-basics.ts`, `51_http-server/fixtures/domain/User.ts`, `01_effect/04_errors/20_reason-errors.ts`.

## What there is

| For | There is |
| --- | --- |
| Data with a shape, which can be decoded from input and encoded again | `Schema.Struct`, `Schema.Class` |
| A string or number that means something particular | `Schema.brand` |
| One of a fixed set of words | `Schema.Literals` |
| One of several shapes, told apart by `_tag` | `Schema.TaggedUnion`, `Data.taggedEnum` |
| The same, for shapes that exist already, or told apart by another field such as `type` | `Schema.toTaggedUnion` |
| Text with parts, as the parts | `Schema.decodeTo`, SchemaGetter, `Schema.TemplateLiteralParser` |
| A value that may be missing | `Schema.optionalKey`, `Option` and the `Schema.OptionFrom...` schemas |
| A value that has a default | `Schema.withDecodingDefaultKey` |
| An error with a type | `Schema.TaggedError`, `Data.TaggedError` |
| A secret | `Redacted`, `Schema.Redacted` |
| One definition for a table's rows and its JSON | `Model.Class` from `effect/schema` |

## Choosing between them

Several rows above have more than one answer. This is what separates them:

| Between | What separates them |
| --- | --- |
| A Schema, and a plain `interface` or `type` | Whether the value is ever decoded from, or encoded to, something outside the program: input, a file, the environment, JSON. A Schema gives the type as well, `typeof Order.Type`, so there is one definition. |
| `Schema.Struct` and `Schema.Class` | Whether the value needs methods of its own. A Struct decodes to a plain object. |
| `Schema.TaggedUnion`, and `Schema.Union([...])` with `Schema.toTaggedUnion("_tag")` | Where the variants are written. `TaggedUnion` takes all of them in one place. `toTaggedUnion` takes structs that exist already, or that a function builds. Both give the same `match`, `guards`, `isAnyOf` and `cases`. |
| Those two, and `Data.taggedEnum` | Whether any variant is decoded or encoded. `Data.taggedEnum` has no Schema. |
| `Schema.TaggedError` and `Data.TaggedError` | Whether the error is sent somewhere: over HTTP or RPC, or into storage. |
| A missing key, `null`, and `Option` | What the outside form is, and how much is done with the value before it is used. See "Missing values". |

Where one kind of thing is defined in several of these ways, each reader has to find out which one they are looking at, and the helpers of one are missing from the others.

## Branded values

A brand is a name added to a type. At run time the value is the same string or number, but the compiler no longer accepts just any string in its place:

```ts
export const OrderId = Schema.String.pipe(Schema.brand("OrderId"));
export type OrderId = typeof OrderId.Type;

export const CustomerId = Schema.String.pipe(Schema.brand("CustomerId"));
export type CustomerId = typeof CustomerId.Type;

export const cancelOrder = (id: OrderId) => `cancelled ${id}`;

// cancelOrder("A-1") and cancelOrder(customerId) are type errors.
cancelOrder(OrderId.make("A-1"));
```

With checks before it, a brand also says that they passed:

```ts
export const LineNumber = Schema.Int.check(
  Schema.isGreaterThanOrEqualTo(1)
).pipe(Schema.brand("LineNumber"));
```

Consider one when:

- Several ids or names have the same primitive type, and one could be passed for another.
- The same value exists in two forms, such as as typed and normalized, or relative and absolute.
- A function relies on a rule its parameter's type does not mention, or a comment or a parameter's name explains it.
- The same check is made in several places.

Ways to get a branded value:

- Decoding: `Schema.decodeUnknownResult(LineNumber)`, or any Schema with a branded field. Input that breaks a rule is a typed failure.
- `LineNumber.make(12)` throws when a rule is broken, and `LineNumber.makeOption(12)` returns an Option.

A brand tends to spread to every place its value goes, and the type errors show where those are.

## Tagged unions

A tagged union has a variant for each case, holding the data that exists in that case. Consider one when some fields only have a value in some states, or when several booleans describe one state between them.

Both forms below give constructors, guards and matching that the compiler checks for missing cases. Consider them when `_tag` is being written, compared or switched on by hand in several places, when the same list of tags is written out in more than one file, or when a variant is recognized by `"key" in value`.

`Schema.TaggedUnion` can also decode and encode:

```ts
export const Payment = Schema.TaggedUnion({
  Card: { lastDigits: Schema.String },
  Invoice: { number: Schema.String },
  Unpaid: {},
});

export type Payment = typeof Payment.Type;

export const cardPayment = Payment.cases.Card.make({ lastDigits: "4242" });

export const describePayment = (payment: Payment) =>
  Payment.match(payment, {
    Card: ({ lastDigits }) => `card ending ${lastDigits}`,
    Invoice: ({ number }) => `invoice ${number}`,
    Unpaid: () => "not paid",
  });
```

`Data.taggedEnum` has no Schema, for values that stay inside the program:

```ts
export type Upload = Data.TaggedEnum<{
  Waiting: object;
  Sending: { readonly sentBytes: number };
  Done: { readonly url: string };
}>;

export const Upload = Data.taggedEnum<Upload>();

export const startedUpload = Upload.Sending({ sentBytes: 0 });

export const describeUpload = Upload.$match({
  Done: ({ url }) => url,
  Sending: ({ sentBytes }) => `${sentBytes} bytes sent`,
  Waiting: () => "waiting",
});
```

| To | `Schema.TaggedUnion` | `Data.taggedEnum` |
| --- | --- | --- |
| Build a variant | `Payment.cases.Card.make({ lastDigits })` | `Upload.Sending({ sentBytes })` |
| Handle every variant | `Payment.match(value, { ... })` | `Upload.$match(value, { ... })` |
| Handle some of them | `Payment.matchOrElse(value, { ... }, orElse)` | `Match.value` with `Match.tag` and `Match.orElse` |
| Test for a variant | `Payment.isAnyOf(["Card"])` by tag, `Payment.guards.Card` by the whole value | `Upload.$is("Done")` by tag |
| Name one variant's type | `typeof Payment.cases.Card.Type` | `Data.TaggedEnum.Value<Upload, "Done">` |

For unions defined elsewhere:

- `Schema.Union([...]).pipe(Schema.toTaggedUnion("type"))` adds the same helpers to a union of existing structs.
- `Match.valueTags(value, { ... })` matches any value with a `_tag`.
- `Effect.catchTag` and `Effect.catchTags` do so for errors.

The helpers cover the variants that are in the union. A union type put together from Schema structs and variants written by hand as `interface`s has none of them. `Schema.TaggedStruct("Unknown", { text: Schema.String })` defines a single variant as a Schema, which can then go in the `Schema.Union` with the rest.

## Missing values

There are several ways to say "there may be none", and each has an outside form it suits:

- `Schema.optionalKey(Schema.String)` is a key that may be absent, with the type `name?: string`. It is what JSON and most input have.
- `Schema.NullOr(Schema.String)` is a key that is always there and may hold `null`.
- `Option` puts "there may be none" in the type as a value of its own, with `map`, `getOrElse` and `match`. Consider it where an empty string, `0` or `-1` stands for "none", which each reader otherwise has to know, or where several steps each depend on the value being there.
- `Schema.OptionFromNullOr`, `Schema.OptionFromOptionalKey` and `Schema.OptionFromOptional` decode a `null` or a missing key to an Option, and encode it back.
- `UndefinedOr` has Option's helpers for a plain `A | undefined`.

When a value can be missing for several reasons, a tagged union can name them.

## Parsing text

Text with parts, such as `name@version`, `key=value;key=value` or a line of a protocol, can be a Schema that decodes the text to its parts and encodes them back. The rest of the program then holds the parts, and not the text.

Consider one when the same string is split, sliced or matched against a pattern in more than one place, or when a function takes a `string` and begins by taking it apart.

```ts
const Parts = Schema.Struct({
  name: Schema.NonEmptyString,
  version: Schema.Int,
});

export const Pin = Schema.String.pipe(
  Schema.decodeTo(Parts, {
    decode: SchemaGetter.transform((text) => {
      const [name = "", version = ""] = text.split("@");

      return { name, version: Number(version) };
    }),
    encode: SchemaGetter.transform(({ name, version }) => `${name}@${version}`),
  })
);

export type Pin = typeof Pin.Type;

Schema.decodeUnknownResult(Pin)("left-pad@3"); // { name: "left-pad", version: 3 }
Schema.decodeUnknownResult(Pin)("left-pad@x"); // fails: Expected an integer at ["version"]
```

The getter only takes the text apart. What each part has to be is in the struct, so a failure names the part.

Already made:

- `Schema.TemplateLiteralParser([Schema.NonEmptyString, "@", Schema.NumberFromString])` decodes `"left-pad@3"` to `["left-pad", "@", 3]`, for text whose parts have fixed text between them.
- `SchemaGetter.split({ separator: " " })` decodes text to a list.
- `SchemaTransformation.splitKeyValue({ separator: ";" })` decodes `"a=1;b=2"` to `{ a: "1", b: "2" }` and encodes it back. A pair with no `=` is left out, and so is one with an empty value unless `keepEmptyValues` is set.
- `Schema.FiniteFromString`, `Schema.NumberFromString` and `Schema.Trim` are schemas. SchemaTransformation has more as pairs of decode and encode for `Schema.decodeTo`: `durationFromString`, `byteSizeFromString`, `urlFromString`, `dateTimeUtcFromString`.
- `SchemaGetter.forbidden(() => "only read")` as the `encode`, for text that is read and never written.
- Rules for the text or for a part: `.check(Schema.isPattern(/^\w+$/, { expected: "a word" }))`, and `Schema.makeFilter` for a rule of your own.

## Finishing the parse

A decoded value can be the one the program uses, with nothing left to do to it. Signs that a parse stops short:

- A default is applied after decoding, with `??` or `||`.
- A rule that the Schema checked, such as "both of these or neither", is checked again after decoding so that the compiler knows it too.
- A string is compared with `"true"`, or passed to `Number`, where it is used.
- The code after decoding assumes more about a field than its type says.

What there is for each:

```ts
const Settings = Schema.Struct({
  HOST: Schema.String.pipe(
    Schema.withDecodingDefaultKey(Effect.succeed("127.0.0.1"))
  ),
  PORT: Schema.FiniteFromString.pipe(
    Schema.withDecodingDefaultKey(Effect.succeed("6667"))
  ),
});

Schema.decodeUnknownSync(Settings)({}); // { HOST: "127.0.0.1", PORT: 6667 }
```

- `Schema.withDecodingDefaultKey` gives a missing key its default, and `Schema.withDecodingDefault` an `undefined` one too. The default is written in the outside form, here text, and is decoded like any other value. `Effect.succeed` only holds the value: nothing has to run it.
- `Schema.decodeTo`, as in "Parsing text", goes from the shape that arrives to the shape the program wants. Two keys that come together or not at all can become one optional field that holds both, and then the type says what a check could only promise.
- A brand records that a check passed. See "Branded values".

## Decoding

- `Schema.decodeUnknownResult` and `Schema.decodeUnknownOption` take any input and return a value, and `Schema.decodeUnknownSync` throws. `Schema.decodeUnknownEffect` returns an Effect.
- Without `Unknown`, as in `Schema.decodeResult`, the input's type is already the encoded form.
- `Schema.fromJsonString(Order)` goes from JSON text to the type in one step.
- `Argument.withSchema` and `Flag.withSchema` decode a command's input, and `Config.schema` a setting.

## Descriptions

`.annotate({ description: "Counted from 1." })` attaches text to a type or a field, which also appears in generated JSON Schema and API documentation. Consider it for units, what a range includes, or what an empty value means.
