import { Schema } from "effect";
import { Rpc, RpcGroup, RpcSerialization } from "effect/rpc";

// What a daemon and whatever asks it agree on.

// Names one build of the program.
export const BuildId = Schema.String.pipe(Schema.brand("BuildId"));

export type BuildId = typeof BuildId.Type;

export const DaemonStatus = Schema.Struct({
  buildId: BuildId,
  pid: Schema.Int,
});

export type DaemonStatus = typeof DaemonStatus.Type;

export const formatDaemonStatus = ({ buildId, pid }: DaemonStatus) =>
  `build ${buildId} (pid ${pid})`;

export const LogEntry = Schema.Struct({
  annotations: Schema.Record(Schema.String, Schema.String),
  // What went wrong, when the line is about a failure.
  cause: Schema.NullOr(Schema.String),
  level: Schema.String,
  message: Schema.String,
  timestamp: Schema.DateTimeUtcFromString,
});

export type LogEntry = typeof LogEntry.Type;

// What every daemon answers, beside what it is for. Prefixed, since they are
// served in one group with that.
export const daemonControlRpcs = RpcGroup.make(
  Rpc.make("DaemonStatus", { success: DaemonStatus }),
  // The latest lines it has logged since it started, oldest first.
  Rpc.make("DaemonLog", {
    payload: { count: Schema.Int },
    success: Schema.Array(LogEntry),
  }),
  // Ends the daemon, which may close the connection before it answers.
  Rpc.make("DaemonStop")
);

// Both ends write each message as a line of JSON.
export const daemonRpcSerialization = RpcSerialization.layerNdjson;
