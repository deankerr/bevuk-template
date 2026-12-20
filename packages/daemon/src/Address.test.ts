import { describe, expect, it } from "@effect/vitest";
import { Effect, Schema } from "effect";

import * as Address from "./Address.ts";

describe("Address.Address", () => {
  it.effect.each([0, 65_536, 80.5])("has no port %d", (port) =>
    Effect.gen(function* () {
      const failure = yield* Effect.flip(
        Schema.decodeEffect(Address.Address)({ hostname: "127.0.0.1", port })
      );

      expect(failure._tag).toBe("SchemaError");
    })
  );
});
