import { Context, Layer, Schema } from "effect";
import type { Effect } from "effect";
import { Rpc, RpcClient, RpcGroup } from "effect/rpc";

// What can be asked of the counters. One daemon does every action, so
// increments from any number of clients lose none. A client needs only this
// module.

export const Name = Schema.NonEmptyString;

export const Count = Schema.Struct({ count: Schema.Int, name: Name });

// The daemon could not read or write the counts it keeps.
export class StoreFailure extends Schema.TaggedError<
  StoreFailure,
  { readonly brand: unique symbol }
>()("StoreFailure", { message: Schema.String }) {}

export const Counter = RpcGroup.make(
  // 0 for a counter that has not been incremented.
  Rpc.make("Get", {
    error: StoreFailure,
    payload: { name: Name },
    success: Schema.Int,
  }),
  // Gives the new count.
  Rpc.make("Increment", {
    error: StoreFailure,
    payload: { by: Schema.Int, name: Name },
    success: Schema.Int,
  }),
  Rpc.make("Clear", { error: StoreFailure, payload: { name: Name } }),
  // Every counter, by name.
  Rpc.make("List", { error: StoreFailure, success: Schema.Array(Count) })
);

const makeClient = RpcClient.make(Counter);

export class Client extends Context.Service<
  Client,
  Effect.Success<typeof makeClient>
>()("@bevuk-template/counter/Counter/Client") {
  // Over an RPC protocol, such as a connection to the daemon.
  static readonly layer = Layer.effect(Client, makeClient);
}
