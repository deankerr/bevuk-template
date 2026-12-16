import { Array, Effect, Option, Schema, Semaphore, String } from "effect";
import { KeyValueStore } from "effect/persistence";

import * as Counter from "./Counter.ts";

// What each action does, over a `KeyValueStore` that nothing else writes.
export const layer = Counter.Counter.toLayer(
  Effect.gen(function* () {
    const keys = yield* KeyValueStore.KeyValueStore;
    const store = KeyValueStore.toSchemaStore(keys, Schema.Int);
    // One action at a time, so that no increment reads a count that another
    // is about to replace, and no read meets a count half written.
    const access = yield* Semaphore.make(1);

    const get = (name: string) =>
      Effect.map(
        store.get(name),
        Option.getOrElse(() => 0)
      );

    return Counter.Counter.of({
      Clear: ({ name }) =>
        store
          .remove(name)
          .pipe(
            Effect.andThen(
              Effect.logInfo("cleared").pipe(Effect.annotateLogs({ name }))
            ),
            access.withPermits(1),
            Effect.orDie
          ),

      Get: ({ name }) => get(name).pipe(access.withPermits(1), Effect.orDie),

      Increment: ({ by, name }) =>
        Effect.gen(function* () {
          const count = (yield* get(name)) + by;

          yield* store.set(name, count);
          yield* Effect.logInfo("incremented").pipe(
            Effect.annotateLogs({ count, name })
          );

          return count;
        }).pipe(access.withPermits(1), Effect.orDie),

      List: () =>
        Effect.gen(function* () {
          const names = Array.sort(yield* keys.keys, String.Order);

          return yield* Effect.forEach(names, (name) =>
            Effect.map(get(name), (count) => ({ count, name }))
          );
        }).pipe(access.withPermits(1), Effect.orDie),
    });
  })
);
