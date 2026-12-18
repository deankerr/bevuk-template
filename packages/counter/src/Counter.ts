import { Context, Layer, Schema } from "effect";
import type { Effect } from "effect";
import { Rpc, RpcClient, RpcGroup } from "effect/rpc";

// What can be asked of the counters. One daemon does every action, so
// additions from any number of clients lose none. A client needs only this
// module.

export const Name = Schema.NonEmptyString.pipe(Schema.brand("CounterName"));

export const Counter = Schema.Struct({ count: Schema.Int, name: Name });

// The daemon could not read or write the counts it keeps.
export class StoreFailure extends Schema.TaggedError<
  StoreFailure,
  { readonly brand: unique symbol }
>()("StoreFailure", { message: Schema.String }) {}

// A counter that does not exist counts 0.
export const Rpcs = RpcGroup.make(
  Rpc.make("Get", {
    error: StoreFailure,
    payload: { name: Name },
    success: Schema.Int,
  }),
  // Gives the new count. The amount may be negative.
  Rpc.make("Add", {
    error: StoreFailure,
    payload: { amount: Schema.Int, name: Name },
    success: Schema.Int,
  }),
  Rpc.make("Remove", { error: StoreFailure, payload: { name: Name } }),
  // Every counter that exists, by name.
  Rpc.make("List", { error: StoreFailure, success: Schema.Array(Counter) })
);

const makeClient = RpcClient.make(Rpcs);

export class Client extends Context.Service<
  Client,
  Effect.Success<typeof makeClient>
>()("@bevuk-template/counter/Counter/Client") {
  // Over an RPC protocol, such as a connection to the daemon.
  static readonly layer = Layer.effect(Client, makeClient);
}
