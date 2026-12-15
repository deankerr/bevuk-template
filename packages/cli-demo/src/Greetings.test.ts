import { describe, expect, it, layer } from "@effect/vitest";
import { ConfigProvider, Effect, Layer, Option } from "effect";

import * as Greetings from "./Greetings.ts";
import * as Name from "./Name.ts";

const TestLayer = Greetings.Greetings.layer.pipe(
  Layer.provide(
    ConfigProvider.layer(ConfigProvider.fromUnknown({ BEVUK_LANGUAGE: "es" }))
  )
);

describe("Greetings.Greetings", () => {
  layer(TestLayer)((it) => {
    it.effect("uses the configured default language", () =>
      Effect.gen(function* () {
        const greetings = yield* Greetings.Greetings;

        expect(yield* greetings.template(Option.none())).toBe("Hola");
      })
    );

    it.effect("prefers an explicit language", () =>
      Effect.gen(function* () {
        const greetings = yield* Greetings.Greetings;

        expect(yield* greetings.template(Option.some("fr"))).toBe("Bonjour");
      })
    );

    it.effect("fails with UnsupportedLanguage for unknown languages", () =>
      Effect.gen(function* () {
        const greetings = yield* Greetings.Greetings;

        const error = yield* Effect.flip(
          greetings.template(Option.some("tlh"))
        );

        expect(error).toStrictEqual(
          new Greetings.UnsupportedLanguage({ language: "tlh" })
        );
      })
    );
  });

  it.effect("falls back to English without config", () =>
    Effect.gen(function* () {
      const greetings = yield* Greetings.Greetings;

      expect(yield* greetings.template(Option.none())).toBe("Hello");
    }).pipe(
      Effect.provide(
        Greetings.Greetings.layer.pipe(
          Layer.provide(ConfigProvider.layer(ConfigProvider.fromUnknown({})))
        )
      )
    )
  );
});

describe("Greetings.greet", () => {
  const StubGreetings = Layer.succeed(
    Greetings.Greetings,
    Greetings.Greetings.of({ template: () => Effect.succeed("Ahoy") })
  );

  it.effect("combines the template and name", () =>
    Effect.gen(function* () {
      const name = yield* Name.decode("Ada");

      expect(yield* Greetings.greet(name, Option.none())).toBe("Ahoy, Ada!");
    }).pipe(Effect.provide(StubGreetings))
  );
});
