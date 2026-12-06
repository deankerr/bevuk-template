import { describe, expect, it, layer } from "@effect/vitest";
import { ConfigProvider, Effect, Layer, Option } from "effect";

import { UnsupportedLanguage } from "../src/domain.ts";
import { Greetings } from "../src/Greetings.ts";

const TestLayer = Greetings.layer.pipe(
  Layer.provide(
    ConfigProvider.layer(ConfigProvider.fromUnknown({ BEVUK_LANGUAGE: "es" }))
  )
);

describe(Greetings, () => {
  layer(TestLayer)((it) => {
    it.effect("uses the configured default language", () =>
      Effect.gen(function* () {
        const greetings = yield* Greetings;

        expect(yield* greetings.template(Option.none())).toBe("Hola");
      })
    );

    it.effect("prefers an explicit language", () =>
      Effect.gen(function* () {
        const greetings = yield* Greetings;

        expect(yield* greetings.template(Option.some("fr"))).toBe("Bonjour");
      })
    );

    it.effect("fails with UnsupportedLanguage for unknown languages", () =>
      Effect.gen(function* () {
        const greetings = yield* Greetings;

        const error = yield* Effect.flip(
          greetings.template(Option.some("tlh"))
        );

        expect(error).toStrictEqual(
          new UnsupportedLanguage({ language: "tlh" })
        );
      })
    );
  });

  it.effect("falls back to English without config", () =>
    Effect.gen(function* () {
      const greetings = yield* Greetings;

      expect(yield* greetings.template(Option.none())).toBe("Hello");
    }).pipe(
      Effect.provide(
        Greetings.layer.pipe(
          Layer.provide(ConfigProvider.layer(ConfigProvider.fromUnknown({})))
        )
      )
    )
  );
});
