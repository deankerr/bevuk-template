import * as Daemon from "@bevuk-template/daemon/Daemon";
import { BunServices } from "@effect/platform-bun";
import { describe, expect, it } from "@effect/vitest";
import { Effect, FileSystem, Option, Path, Random, Schema } from "effect";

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
const randomAddress = Effect.flatMap(
  Random.nextIntBetween(10_000, 20_000),
  (port) => Schema.decodeEffect(Daemon.Address)({ hostname: "127.0.0.1", port })
);

// An instance in a directory of its own, with this bundle deployed to it. It
// is stopped when the test ends, however it ends.
const deployed = Effect.fn("deployed")(function* (
  bundle: string,
  address: typeof Daemon.Address.Type
) {
  const files = yield* FileSystem.FileSystem;
  const directory = yield* files.makeTempDirectoryScoped();

  const instance = { address, directory };

  yield* files.writeFileString(`${directory}/${Program.bundleName}`, bundle);
  yield* Effect.addFinalizer(() => Effect.ignore(Instance.stop(instance)));

  return instance;
});

describe("Instance.start", () => {
  it.live("starts a daemon once, which runs until stopped", () =>
    Effect.gen(function* () {
      const instance = yield* deployed(yield* fromSource, yield* randomAddress);
      const { buildId, pid } = yield* Instance.start(instance);

      expect(yield* Instance.status(instance)).toStrictEqual({ buildId, pid });
      expect(yield* Instance.start(instance)).toStrictEqual({
        buildId,
        pid,
        wasRunning: true,
      });

      expect(yield* Instance.stop(instance)).toStrictEqual(
        Option.some({ buildId, pid })
      );
      expect(yield* Instance.stop(instance)).toStrictEqual(Option.none());

      const failure = yield* Effect.flip(Instance.status(instance));

      expect(failure._tag).toBe("NotRunning");
    }).pipe(Effect.scoped, Effect.provide(BunServices.layer))
  );

  it.live("fails when nothing has been deployed", () =>
    Effect.gen(function* () {
      const files = yield* FileSystem.FileSystem;

      const instance = {
        address: yield* randomAddress,
        directory: yield* files.makeTempDirectoryScoped(),
      };

      const failure = yield* Effect.flip(Instance.start(instance));

      expect(failure.message).toBe(
        "nothing has been deployed yet; run deploy first"
      );
    }).pipe(Effect.scoped, Effect.provide(BunServices.layer))
  );

  it.live("fails with what a program that ends at once printed", () =>
    Effect.gen(function* () {
      const instance = yield* deployed(
        `console.error("no such luck"); process.exit(1);`,
        yield* randomAddress
      );

      const failure = yield* Effect.flip(Instance.start(instance));

      expect(failure.message).toBe(
        "exited before it was ready. Its output:\nno such luck"
      );
    }).pipe(Effect.scoped, Effect.provide(BunServices.layer))
  );
});

describe("Instance.stop", () => {
  it.live("reaches the daemon after its address changes", () =>
    Effect.gen(function* () {
      const started = yield* deployed(yield* fromSource, yield* randomAddress);
      const { pid } = yield* Instance.start(started);

      const changed = {
        ...started,
        address: {
          ...started.address,
          port: Daemon.Port.make(started.address.port + 1),
        },
      };

      expect(yield* Instance.status(changed)).toMatchObject({ pid });

      yield* Instance.stop(changed);

      const failure = yield* Effect.flip(Instance.status(started));

      expect(failure._tag).toBe("NotRunning");
    }).pipe(Effect.scoped, Effect.provide(BunServices.layer))
  );
});
