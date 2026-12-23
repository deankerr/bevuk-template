import { Context, Layer } from "effect";
import type { Effect } from "effect";
import { RpcClient } from "effect/rpc";

import { counterRpcs } from "./counter-protocol.ts";

const makeRpcClient = RpcClient.make(counterRpcs);

export class CounterClient extends Context.Service<
  CounterClient,
  Effect.Success<typeof makeRpcClient>
>()("@template/counter/CounterClient") {
  static readonly layer = Layer.effect(CounterClient, makeRpcClient);
}
