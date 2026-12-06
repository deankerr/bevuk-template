import { Config, Context, Effect, Layer, Option } from "effect";

import { UnsupportedLanguage } from "./domain.ts";

const templates = new Map([
  ["en", "Hello"],
  ["es", "Hola"],
  ["fr", "Bonjour"],
]);

export class Greetings extends Context.Service<
  Greetings,
  {
    readonly template: (
      language: Option.Option<string>
    ) => Effect.Effect<string, UnsupportedLanguage>;
  }
>()("@bevuk/cli/Greetings") {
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
