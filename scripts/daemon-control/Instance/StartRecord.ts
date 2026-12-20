import * as Address from "@template/daemon/Address";
import { Effect, FileSystem, Schema } from "effect";

// The process an instance was last started as, and where it listens, kept in
// the instance's directory while it may run, so that asking and stopping it
// reach that daemon wherever the instance is now to listen.

const fileName = "start.json";

const StartRecord = Schema.Struct({
  address: Address.Address,
  pid: Schema.Int,
});

type StartRecord = typeof StartRecord.Type;

const StartRecordJson = Schema.fromJsonString(StartRecord);

const filePathIn = (instanceDirectory: string) =>
  `${instanceDirectory}/${fileName}`;

export const find = Effect.fn("StartRecord.find")(function* (
  instanceDirectory: string
) {
  const files = yield* FileSystem.FileSystem;

  return yield* files
    .readFileString(filePathIn(instanceDirectory))
    .pipe(Effect.flatMap(Schema.decodeEffect(StartRecordJson)), Effect.option);
});

export const write = Effect.fn("StartRecord.write")(function* (
  instanceDirectory: string,
  startRecord: StartRecord
) {
  const files = yield* FileSystem.FileSystem;

  yield* files.writeFileString(
    filePathIn(instanceDirectory),
    yield* Schema.encodeEffect(StartRecordJson)(startRecord)
  );
});

export const remove = Effect.fn("StartRecord.remove")(function* (
  instanceDirectory: string
) {
  const files = yield* FileSystem.FileSystem;

  yield* files.remove(filePathIn(instanceDirectory), { force: true });
});
