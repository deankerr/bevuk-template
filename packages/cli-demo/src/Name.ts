import { Effect, Schema } from "effect";

export const Name = Schema.String.pipe(
  Schema.check(Schema.isTrimmed(), Schema.isMinLength(1)),
  Schema.brand("Name")
);

export class InvalidName extends Schema.TaggedError<
  InvalidName,
  { readonly brand: unique symbol }
>()("InvalidName", { input: Schema.String }) {
  override get message() {
    return `Expected a non-blank name without surrounding whitespace, got "${this.input}"`;
  }
}

export const decode = (input: string) =>
  Schema.decodeEffect(Name)(input).pipe(
    Effect.mapError(() => new InvalidName({ input }))
  );
