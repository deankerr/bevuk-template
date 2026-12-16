import { describe, expect, it } from "@effect/vitest";
import { Array, Effect, Layer } from "effect";
import { KeyValueStore } from "effect/persistence";
import { RpcTest } from "effect/rpc";

import * as Counter from "./Counter.ts";
import * as CounterHandlers from "./CounterHandlers.ts";

// The actions called in this process, with no transport between, and the
// store they keep the counts in.
const client = Layer.effect(
  Counter.Client,
  RpcTest.makeClient(Counter.Counter)
).pipe(
  Layer.provide(CounterHandlers.layer),
  Layer.provideMerge(KeyValueStore.layerMemory)
);

describe("CounterHandlers.layer", () => {
  it.effect("counts from 0, and back to 0 when cleared", () =>
    Effect.gen(function* () {
      const counter = yield* Counter.Client;

      expect(yield* counter.Get({ name: "a" })).toBe(0);
      expect(yield* counter.Increment({ by: 1, name: "a" })).toBe(1);
      expect(yield* counter.Increment({ by: 5, name: "a" })).toBe(6);

      yield* counter.Clear({ name: "a" });

      expect(yield* counter.Get({ name: "a" })).toBe(0);
    }).pipe(Effect.provide(client))
  );

  it.effect("lists every counter, by name", () =>
    Effect.gen(function* () {
      const counter = yield* Counter.Client;

      yield* counter.Increment({ by: 2, name: "b" });
      yield* counter.Increment({ by: 1, name: "a" });

      expect(yield* counter.List()).toStrictEqual([
        { count: 1, name: "a" },
        { count: 2, name: "b" },
      ]);
    }).pipe(Effect.provide(client))
  );

  it.effect("loses no increment made at the same time as others", () =>
    Effect.gen(function* () {
      const counter = yield* Counter.Client;

      yield* Effect.all(
        Array.replicate(counter.Increment({ by: 1, name: "a" }), 50),
        { concurrency: "unbounded" }
      );

      expect(yield* counter.Get({ name: "a" })).toBe(50);
    }).pipe(Effect.provide(client))
  );

  it.effect("fails with StoreFailure when a count cannot be read", () =>
    Effect.gen(function* () {
      const counter = yield* Counter.Client;
      const store = yield* KeyValueStore.KeyValueStore;

      yield* store.set("a", "not a count");

      const failure = yield* Effect.flip(counter.Get({ name: "a" }));

      expect(failure).toBeInstanceOf(Counter.StoreFailure);
    }).pipe(Effect.provide(client))
  );
});
