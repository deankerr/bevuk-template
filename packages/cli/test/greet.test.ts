import { describe, expect, it } from "@effect/vitest";
import { Effect, Layer, Option } from "effect";

import { InvalidName } from "../src/domain.ts";
import { greet } from "../src/greet.ts";
import { Greetings } from "../src/Greetings.ts";

const StubGreetings = Layer.succeed(
  Greetings,
  Greetings.of({ template: () => Effect.succeed("Ahoy") })
);

describe(greet, () => {
  it.effect("combines the template and name", () =>
    Effect.gen(function* () {
      expect(yield* greet("Ada", Option.none())).toBe("Ahoy, Ada!");
    }).pipe(Effect.provide(StubGreetings))
  );

  it.effect("rejects blank names with InvalidName", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(greet("  ", Option.none()));

      expect(error).toStrictEqual(new InvalidName({ input: "  " }));
    }).pipe(Effect.provide(StubGreetings))
  );
});
