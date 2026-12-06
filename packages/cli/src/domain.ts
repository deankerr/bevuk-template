import { Schema } from "effect";

export const Name = Schema.String.pipe(
  Schema.check(Schema.isTrimmed(), Schema.isMinLength(1)),
  Schema.brand("Name")
);

export type Name = typeof Name.Type;

export class InvalidName extends Schema.TaggedError<
  InvalidName,
  { readonly brand: unique symbol }
>()("InvalidName", { input: Schema.String }) {
  override get message() {
    return `Expected a non-blank name without surrounding whitespace, got ${JSON.stringify(this.input)}`;
  }
}

export class UnsupportedLanguage extends Schema.TaggedError<
  UnsupportedLanguage,
  { readonly brand: unique symbol }
>()("UnsupportedLanguage", { language: Schema.String }) {}
