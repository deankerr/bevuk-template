# Domain modeling

What Effect has for giving data precise types. Effect's own advice is in its guide, `node_modules/.bun/node_modules/effect/AGENTS.md`, under "Defining schemas and domain models", and in the `SCHEMA.md` linked from there. Its examples, under `node_modules/.bun/node_modules/effect/ai-docs/src/`: `01_effect/02_schema/10_schema-basics.ts`, `51_http-server/fixtures/domain/User.ts`, `01_effect/04_errors/20_reason-errors.ts`.

## What there is

| For | There is |
| --- | --- |
| Data with a shape, which can be decoded from input and encoded again | `Schema.Struct`, `Schema.Class` |
| A string or number that means something particular | `Schema.brand` |
| One of a fixed set of words | `Schema.Literals` |
| One of several shapes, told apart by `_tag` | `Schema.TaggedUnion`, `Data.taggedEnum` |
| The same, told apart by another field such as `type` | `Schema.toTaggedUnion` |
| A value that may be missing | `Option`, and the `Schema.OptionFrom...` schemas |
| An error with a type | `Schema.TaggedError`, `Data.TaggedError` |
| A secret | `Redacted`, `Schema.Redacted` |
| One definition for a table's rows and its JSON | `Model.Class` from `effect/schema` |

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

- Decoding: `Schema.decodeEffect(LineNumber)`, or any Schema with a branded field. Input that breaks a rule is a typed failure.
- `LineNumber.make(12)` throws when a rule is broken, and `LineNumber.makeOption(12)` returns an Option.

A brand tends to spread to every place its value goes, and the type errors show where those are.

## Tagged unions

A tagged union has a variant for each case, holding the data that exists in that case. Consider one when some fields only have a value in some states, or when several booleans describe one state between them.

Both forms below give constructors, guards and matching that the compiler checks for missing cases. Consider them when `_tag` is being written, compared or switched on by hand in several places.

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

## Missing values

`Option` puts "there may be none" in the type. Consider it where an empty string, `0` or `-1` stands for "none", which each reader otherwise has to know. When a value can be missing for several reasons, a tagged union can name them.

- `Schema.OptionFromNullOr`, `Schema.OptionFromOptionalKey` and `Schema.OptionFromOptional` decode a `null` or a missing key to an Option, and encode it back.

## Decoding

- `Schema.decodeUnknownEffect` takes any input. `Schema.decodeEffect` takes input whose type is already the encoded form. `decodeUnknownResult` and `decodeUnknownOption` work without the Effect runtime.
- `Schema.fromJsonString(Order)` goes from JSON text to the type in one step.
- `Argument.withSchema` and `Flag.withSchema` decode a command's input, and `Config.schema` a setting.

## Descriptions

`.annotate({ description: "Counted from 1." })` attaches text to a type or a field, which also appears in generated JSON Schema and API documentation. Consider it for units, what a range includes, or what an empty value means.
