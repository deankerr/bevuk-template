import { Array, Effect, Option, Schema, Semaphore, String } from "effect";
import { KeyValueStore } from "effect/persistence";

import { CounterName, counterRpcs, StoreFailure } from "./counter-protocol.ts";

// A store that fails is logged here, and told to the client as
// `StoreFailure`.
const failWithLoggedStoreFailure = <A, R>(
  effect: Effect.Effect<A, { readonly message: string }, R>
) =>
  effect.pipe(
    Effect.tapError((error) => Effect.logError("store failed", error)),
    Effect.mapError((error) => new StoreFailure({ message: error.message }))
  );

// What each action does, over a `KeyValueStore` that nothing else writes.
export const counterHandlersLayer = counterRpcs.toLayer(
  Effect.gen(function* () {
    const store = yield* KeyValueStore.KeyValueStore;
    const counts = KeyValueStore.toSchemaStore(store, Schema.Int);
    // One action at a time, so that no addition reads a count that another
    // is about to replace, and no read meets a count half written.
    const storeAccess = yield* Semaphore.make(1);

    const readCount = (name: CounterName) =>
      Effect.map(
        counts.get(name),
        Option.getOrElse(() => 0)
      );

    return counterRpcs.of({
      Add: ({ amount, name }) =>
        Effect.gen(function* () {
          const count = (yield* readCount(name)) + amount;

          yield* counts.set(name, count);
          yield* Effect.logInfo("added").pipe(
            Effect.annotateLogs({ amount, count, name })
          );

          return count;
        }).pipe(storeAccess.withPermits(1), failWithLoggedStoreFailure),

      Get: ({ name }) =>
        readCount(name).pipe(
          storeAccess.withPermits(1),
          failWithLoggedStoreFailure
        ),

      List: () =>
        Effect.gen(function* () {
          // A key is a name, since only `Add` writes one.
          const names = Array.sort(
            yield* Effect.flatMap(
              store.keys,
              Schema.decodeEffect(Schema.Array(CounterName))
            ),
            String.Order
          );

          return yield* Effect.forEach(names, (name) =>
            Effect.map(readCount(name), (count) => ({ count, name }))
          );
        }).pipe(storeAccess.withPermits(1), failWithLoggedStoreFailure),

      Remove: ({ name }) =>
        counts
          .remove(name)
          .pipe(
            Effect.andThen(
              Effect.logInfo("removed").pipe(Effect.annotateLogs({ name }))
            ),
            storeAccess.withPermits(1),
            failWithLoggedStoreFailure
          ),
    });
  })
);
