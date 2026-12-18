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
  RpcTest.makeClient(Counter.Rpcs)
).pipe(
  Layer.provide(CounterHandlers.layer),
  Layer.provideMerge(KeyValueStore.layerMemory)
);

const a = Counter.Name.make("a");
const b = Counter.Name.make("b");

describe("CounterHandlers.layer", () => {
  it.effect("counts from 0, and from 0 again once removed", () =>
    Effect.gen(function* () {
      const counters = yield* Counter.Client;

      expect(yield* counters.Get({ name: a })).toBe(0);
      expect(yield* counters.Add({ amount: 1, name: a })).toBe(1);
      expect(yield* counters.Add({ amount: 5, name: a })).toBe(6);

      yield* counters.Remove({ name: a });

      expect(yield* counters.Get({ name: a })).toBe(0);
    }).pipe(Effect.provide(client))
  );

  it.effect("lists every counter, by name", () =>
    Effect.gen(function* () {
      const counters = yield* Counter.Client;

      yield* counters.Add({ amount: 2, name: b });
      yield* counters.Add({ amount: 1, name: a });

      expect(yield* counters.List()).toStrictEqual([
        { count: 1, name: "a" },
        { count: 2, name: "b" },
      ]);
    }).pipe(Effect.provide(client))
  );

  it.effect("loses no addition made at the same time as others", () =>
    Effect.gen(function* () {
      const counters = yield* Counter.Client;

      yield* Effect.all(
        Array.replicate(counters.Add({ amount: 1, name: a }), 50),
        { concurrency: "unbounded" }
      );

      expect(yield* counters.Get({ name: a })).toBe(50);
    }).pipe(Effect.provide(client))
  );

  it.effect("fails with StoreFailure when a count cannot be read", () =>
    Effect.gen(function* () {
      const counters = yield* Counter.Client;
      const store = yield* KeyValueStore.KeyValueStore;

      yield* store.set("a", "not a count");

      const failure = yield* Effect.flip(counters.Get({ name: a }));

      expect(failure).toBeInstanceOf(Counter.StoreFailure);
    }).pipe(Effect.provide(client))
  );
});
