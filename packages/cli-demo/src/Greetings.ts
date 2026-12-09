import { Config, Context, Effect, Layer, Option, Schema } from "effect";

import { templates } from "./Greetings/templates.ts";
import type * as Name from "./Name.ts";

export class UnsupportedLanguage extends Schema.TaggedError<
  UnsupportedLanguage,
  { readonly brand: unique symbol }
>()("UnsupportedLanguage", { language: Schema.String }) {}

export class Greetings extends Context.Service<
  Greetings,
  {
    readonly template: (
      language: Option.Option<string>
    ) => Effect.Effect<string, UnsupportedLanguage>;
  }
>()("@bevuk-template/cli-demo/Greetings") {
  static readonly layer = Layer.effect(
    Greetings,
    Effect.gen(function* () {
      const defaultLanguage = yield* Config.String("BEVUK_LANGUAGE").pipe(
        Config.withDefault("en")
      );

      const template = Effect.fn("Greetings.template")(function* (
        language: Option.Option<string>
      ) {
        const key = Option.getOrElse(language, () => defaultLanguage);
        const found = templates.get(key);

        if (found === undefined) {
          return yield* new UnsupportedLanguage({ language: key });
        }

        return found;
      });

      return Greetings.of({ template });
    })
  );
}

export const greet = Effect.fn("Greetings.greet")(function* (
  name: typeof Name.Name.Type,
  language: Option.Option<string>
) {
  const greetings = yield* Greetings;
  const template = yield* greetings.template(language);

  return `${template}, ${name}!`;
});
