import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

// What can be asked of the counters. One daemon does every action, so
// additions from any number of clients lose none.

export const CounterName = Schema.NonEmptyString.pipe(
  Schema.brand("CounterName")
);

export type CounterName = typeof CounterName.Type;

export const Counter = Schema.Struct({ count: Schema.Int, name: CounterName });

// The daemon could not read or write the counts it keeps.
export class StoreFailure extends Schema.TaggedError<
  StoreFailure,
  { readonly brand: unique symbol }
>()("StoreFailure", { message: Schema.String }) {}

// A counter that does not exist counts 0.
export const counterRpcs = RpcGroup.make(
  Rpc.make("Get", {
    error: StoreFailure,
    payload: { name: CounterName },
    success: Schema.Int,
  }),
  // Gives the new count. The amount may be negative.
  Rpc.make("Add", {
    error: StoreFailure,
    payload: { amount: Schema.Int, name: CounterName },
    success: Schema.Int,
  }),
  Rpc.make("Remove", { error: StoreFailure, payload: { name: CounterName } }),
  // Every counter that exists, by name.
  Rpc.make("List", { error: StoreFailure, success: Schema.Array(Counter) })
);
