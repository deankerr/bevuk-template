import { Schema } from "effect";
import { Rpc, RpcGroup, RpcSerialization } from "effect/rpc";

// What the two ends of a connection to a daemon agree on.

export const Status = Schema.Struct({
  // Which build of the program the daemon runs.
  buildId: Schema.String,
  pid: Schema.Int,
});

// Prefixed, since they are served in one group with what the daemon is for.
export const Control = RpcGroup.make(
  Rpc.make("DaemonStatus", { success: Status }),
  // Ends the daemon, which may close the connection before it answers.
  Rpc.make("DaemonStop")
);

// Both ends write each message as a line of JSON.
export const serialization = RpcSerialization.layerNdjson;
