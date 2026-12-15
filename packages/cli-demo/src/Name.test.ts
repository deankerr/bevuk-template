import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import * as Name from "./Name.ts";

describe("Name.decode", () => {
  it.effect("accepts a trimmed, non-blank name", () =>
    Effect.gen(function* () {
      expect(yield* Name.decode("Ada")).toBe("Ada");
    })
  );

  it.effect("rejects blank names with InvalidName", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(Name.decode("  "));

      expect(error).toStrictEqual(new Name.InvalidName({ input: "  " }));
    })
  );
});
