import { BunServices } from "@effect/platform-bun";
import { describe, expect, it } from "@effect/vitest";
import { Effect, FileSystem, Path, Random } from "effect";

import * as Instance from "./Instance.ts";
import * as Program from "./Program.ts";

// Runs the program from source, in place of a bundle of it, so that these
// tests also show that `Program.ts` still mirrors it.
const fromSource = Effect.map(
  Path.Path,
  (paths) =>
    `import "${paths.resolve(import.meta.dirname, "../../apps/demo/src/main.ts")}";`
);

// Below the ports systems give outgoing connections, and apart from those
// `Daemon.test.ts` uses, which may run at the same time.
const randomPort = Random.nextIntBetween(10_000, 20_000);

// An instance in a directory of its own, with this bundle deployed to it. It
// is stopped when the test ends, however it ends.
const deployed = Effect.fn("deployed")(function* (
  bundle: string,
  port: number
) {
  const files = yield* FileSystem.FileSystem;
  const directory = yield* files.makeTempDirectoryScoped();

  const instance = {
    directory,
    settings: { dataDir: `${directory}/data`, hostname: "127.0.0.1", port },
  };

  yield* files.writeFileString(`${directory}/${Program.bundleName}`, bundle);
  yield* Effect.addFinalizer(() => Effect.ignore(Instance.stop(instance)));

  return instance;
});

describe("Instance.start", () => {
  it.live("starts a daemon once, which runs until stopped", () =>
    Effect.gen(function* () {
      const instance = yield* deployed(yield* fromSource, yield* randomPort);
      const { pid, version } = yield* Instance.start(instance);

      expect(yield* Instance.status(instance)).toStrictEqual({
        isRecorded: true,
        pid,
        version,
      });
      expect(yield* Instance.start(instance)).toStrictEqual({
        pid,
        version,
        wasRunning: true,
      });

      yield* Instance.stop(instance);

      const failure = yield* Effect.flip(Instance.status(instance));

      expect(failure._tag).toBe("ProcessFailure");
    }).pipe(Effect.scoped, Effect.provide(BunServices.layer))
  );

  it.live("fails with what a program that ends at once printed", () =>
    Effect.gen(function* () {
      const instance = yield* deployed(
        `console.error("no such luck"); process.exit(1);`,
        yield* randomPort
      );

      const failure = yield* Effect.flip(Instance.start(instance));

      expect(failure.message).toBe(
        "ended before it answered. It printed:\nno such luck"
      );
    }).pipe(Effect.scoped, Effect.provide(BunServices.layer))
  );

  it.live("fails when another instance's daemon answers in its place", () =>
    Effect.gen(function* () {
      const bundle = yield* fromSource;
      const port = yield* randomPort;
      const other = yield* Instance.start(yield* deployed(bundle, port));
      const instance = yield* deployed(bundle, port);
      const failure = yield* Effect.flip(Instance.start(instance));

      expect(failure._tag).toBe("StartFailure");
      expect(yield* Instance.status(instance)).toMatchObject({
        isRecorded: false,
        pid: other.pid,
      });
    }).pipe(Effect.scoped, Effect.provide(BunServices.layer))
  );
});

describe("Instance.stop", () => {
  it.live("reaches the daemon after the settings change", () =>
    Effect.gen(function* () {
      const started = yield* deployed(yield* fromSource, yield* randomPort);
      const { pid } = yield* Instance.start(started);

      const changed = {
        ...started,
        settings: { ...started.settings, port: started.settings.port + 1 },
      };

      expect(yield* Instance.status(changed)).toMatchObject({ pid });

      yield* Instance.stop(changed);

      const failure = yield* Effect.flip(Instance.status(started));

      expect(failure._tag).toBe("ProcessFailure");
    }).pipe(Effect.scoped, Effect.provide(BunServices.layer))
  );
});
