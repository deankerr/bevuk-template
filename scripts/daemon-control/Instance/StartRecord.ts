import { Effect, FileSystem, Schema } from "effect";

import * as Program from "../Program.ts";

// What an instance was last started with, kept in its directory while it may
// run, so that asking and stopping it reach that daemon whatever its settings
// now are.

const StartRecord = Schema.fromJsonString(
  Schema.Struct({ pid: Schema.Int, settings: Program.Settings })
);

const pathIn = (directory: string) => `${directory}/start.json`;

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
