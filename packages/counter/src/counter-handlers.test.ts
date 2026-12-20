import { describe, expect, it } from "@effect/vitest";
import { Array, Effect, Layer } from "effect";
import { KeyValueStore } from "effect/persistence";
import { RpcTest } from "effect/rpc";

import { counterHandlersLayer } from "./counter-handlers.ts";
import { CounterName, counterRpcs, StoreFailure } from "./counter-protocol.ts";
import { CounterClient } from "./CounterClient.ts";

// The actions called in this process, with no transport between, and the
// store they keep the counts in.
const clientLayer = Layer.effect(
  CounterClient,
  RpcTest.makeClient(counterRpcs)
).pipe(
  Layer.provide(counterHandlersLayer),
  Layer.provideMerge(KeyValueStore.layerMemory)
);

const nameA = CounterName.make("a");
const nameB = CounterName.make("b");

describe("counterHandlersLayer", () => {
  it.effect("counts from 0, and from 0 again once removed", () =>
    Effect.gen(function* () {
      const counters = yield* CounterClient;

      expect(yield* counters.Get({ name: nameA })).toBe(0);
      expect(yield* counters.Add({ amount: 1, name: nameA })).toBe(1);
      expect(yield* counters.Add({ amount: 5, name: nameA })).toBe(6);

      yield* counters.Remove({ name: nameA });

      expect(yield* counters.Get({ name: nameA })).toBe(0);
    }).pipe(Effect.provide(clientLayer))
  );

  it.effect("lists every counter, by name", () =>
    Effect.gen(function* () {
      const counters = yield* CounterClient;

      yield* counters.Add({ amount: 2, name: nameB });
      yield* counters.Add({ amount: 1, name: nameA });

      expect(yield* counters.List()).toStrictEqual([
        { count: 1, name: "a" },
        { count: 2, name: "b" },
      ]);
    }).pipe(Effect.provide(clientLayer))
  );

  it.effect("loses no addition made at the same time as others", () =>
    Effect.gen(function* () {
      const counters = yield* CounterClient;

      yield* Effect.all(
        Array.replicate(counters.Add({ amount: 1, name: nameA }), 50),
        { concurrency: "unbounded" }
      );

      expect(yield* counters.Get({ name: nameA })).toBe(50);
    }).pipe(Effect.provide(clientLayer))
  );

  it.effect("fails with StoreFailure when a count cannot be read", () =>
    Effect.gen(function* () {
      const counters = yield* CounterClient;
      const store = yield* KeyValueStore.KeyValueStore;

      yield* store.set("a", "not a count");

      const failure = yield* Effect.flip(counters.Get({ name: nameA }));

      expect(failure).toBeInstanceOf(StoreFailure);
    }).pipe(Effect.provide(clientLayer))
  );
});
