import { Array, Effect, Option, Schema, Semaphore, String } from "effect";
import { KeyValueStore } from "effect/persistence";

import * as Counter from "./Counter.ts";

// A store that fails is logged here, and told to the client as
// `Counter.StoreFailure`.
const asLoggedStoreFailure = <A, R>(
  effect: Effect.Effect<A, { readonly message: string }, R>
) =>
  effect.pipe(
    Effect.tapError((error) => Effect.logError("store failed", error)),
    Effect.mapError(
      (error) => new Counter.StoreFailure({ message: error.message })
    )
  );

// What each action does, over a `KeyValueStore` that nothing else writes.
export const layer = Counter.Rpcs.toLayer(
  Effect.gen(function* () {
    const store = yield* KeyValueStore.KeyValueStore;
    const counts = KeyValueStore.toSchemaStore(store, Schema.Int);
    // One action at a time, so that no addition reads a count that another
    // is about to replace, and no read meets a count half written.
    const access = yield* Semaphore.make(1);

    const countOf = (name: typeof Counter.Name.Type) =>
      Effect.map(
        counts.get(name),
        Option.getOrElse(() => 0)
      );

    return Counter.Rpcs.of({
      Add: ({ amount, name }) =>
        Effect.gen(function* () {
          const count = (yield* countOf(name)) + amount;

          yield* counts.set(name, count);
          yield* Effect.logInfo("added").pipe(
            Effect.annotateLogs({ amount, count, name })
          );

          return count;
        }).pipe(access.withPermits(1), asLoggedStoreFailure),

      Get: ({ name }) =>
        countOf(name).pipe(access.withPermits(1), asLoggedStoreFailure),

      List: () =>
        Effect.gen(function* () {
          // A key is a name, since only `Add` writes one.
          const names = Array.sort(
            yield* Effect.flatMap(
              store.keys,
              Schema.decodeEffect(Schema.Array(Counter.Name))
            ),
            String.Order
          );

          return yield* Effect.forEach(names, (name) =>
            Effect.map(countOf(name), (count) => ({ count, name }))
          );
        }).pipe(access.withPermits(1), asLoggedStoreFailure),

      Remove: ({ name }) =>
        counts
          .remove(name)
          .pipe(
            Effect.andThen(
              Effect.logInfo("removed").pipe(Effect.annotateLogs({ name }))
            ),
            access.withPermits(1),
            asLoggedStoreFailure
          ),
    });
  })
);
