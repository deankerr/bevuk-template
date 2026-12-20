#!/usr/bin/env bun
import { BunRuntime, BunServices } from "@effect/platform-bun";
import { Array, Console, Effect, FileSystem, Path, Schema } from "effect";
import { Argument, Command } from "effect/cli";

// Bundles the program into `dist/`, so that it runs with no source. Whatever
// the bundle needs beside it goes there too.

const appDirectory = `${import.meta.dirname}/..`;
const outputDirectory = `${appDirectory}/dist`;
const bundleFileName = "demo.js";

class BuildFailure extends Schema.TaggedError<
  BuildFailure,
  { readonly brand: unique symbol }
>()("BuildFailure", { message: Schema.String }) {}

const encodeStringLiteral = Schema.encodeEffect(
  Schema.fromJsonString(Schema.String)
);

const bundleProgram = Effect.fn("bundleProgram")(function* (buildId: string) {
  const buildIdLiteral = yield* encodeStringLiteral(buildId);

  const buildOutput = yield* Effect.promise(() =>
    Bun.build({
      // Only this exact expression is replaced. The checks and tests before
      // the build never see it, so a program they start is run from source.
      define: { "process.env.BUILD_ID": buildIdLiteral },
      entrypoints: [`${appDirectory}/src/main.ts`],
      naming: bundleFileName,
      outdir: outputDirectory,
      target: "bun",
      throw: false,
    })
  );

  if (!buildOutput.success) {
    return yield* new BuildFailure({
      message: Array.join(
        Array.map(buildOutput.logs, (log) => log.message),
        "\n"
      ),
    });
  }
});

const rebuildOutputDirectory = Effect.fn("rebuildOutputDirectory")(function* (
  buildId: string
) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;

  yield* fileSystem.remove(outputDirectory, { force: true, recursive: true });
  yield* bundleProgram(buildId);
  yield* Console.log(`Built ${path.resolve(outputDirectory)}`);
});

BunRuntime.runMain(
  Command.make(
    "build",
    {
      buildId: Argument.String("build-id").pipe(
        Argument.withDescription("The id of the build, which the program says")
      ),
    },
    ({ buildId }) => rebuildOutputDirectory(buildId)
  ).pipe(Command.run({ version: "0.0.0" }), Effect.provide(BunServices.layer))
);
