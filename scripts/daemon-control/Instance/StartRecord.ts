import * as Daemon from "@bevuk-template/daemon/Daemon";
import { Effect, FileSystem, Schema } from "effect";

// The process an instance was last started as, and where it listens, kept in
// the instance's directory while it may run, so that asking and stopping it
// reach that daemon wherever the instance is now to listen.

const fileName = "start.json";

const StartRecord = Schema.fromJsonString(
  Schema.Struct({
    address: Daemon.Address,
    pid: Schema.Int,
  })
);

const pathIn = (directory: string) => `${directory}/${fileName}`;

export const read = Effect.fn("StartRecord.read")(function* (
  directory: string
) {
  const files = yield* FileSystem.FileSystem;

  return yield* files
    .readFileString(pathIn(directory))
    .pipe(Effect.flatMap(Schema.decodeEffect(StartRecord)), Effect.option);
});

export const write = Effect.fn("StartRecord.write")(function* (
  directory: string,
  record: typeof StartRecord.Type
) {
  const files = yield* FileSystem.FileSystem;

  yield* files.writeFileString(
    pathIn(directory),
    yield* Schema.encodeEffect(StartRecord)(record)
  );
});

export const remove = Effect.fn("StartRecord.remove")(function* (
  directory: string
) {
  const files = yield* FileSystem.FileSystem;

  yield* files.remove(pathIn(directory), { force: true });
});
