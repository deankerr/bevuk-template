import { Console, Effect, Hash, Option, Path } from "effect";
import { Command, Flag } from "effect/cli";

import * as Address from "./Address.ts";
import { readDaemonStatus, stopDaemon } from "./daemon-client.ts";
import { formatDaemonStatus } from "./daemon-protocol.ts";

// What a program's command line needs to ask its daemon: the flags that say
// where the daemon is, and the commands that say what it runs and stop it.
// The program has them beside its own command that serves.

const defaultHostname = "127.0.0.1";

const firstDerivedPort = 7700;
const derivedPortCount = 1000;

export const daemonAddressFlags = {
  hostname: Flag.String("hostname").pipe(
    Flag.withDescription(
      `Hostname the daemon listens on (default: ${defaultHostname})`
    ),
    Flag.withDefault(defaultHostname)
  ),
  port: Flag.Int("port").pipe(
    Flag.withDescription(
      "Port the daemon listens on (default: derived from the current directory)"
    ),
    Flag.withSchema(Address.Port),
    Flag.optional
  ),
};

// A port of its own for each working directory, so that a daemon run from
// source in one checkout is not asked by another's commands.
const derivePortFromWorkingDirectory = Effect.map(Path.Path, (paths) =>
  Address.Port.make(
    firstDerivedPort +
      (Math.abs(Hash.string(paths.resolve("."))) % derivedPortCount)
  )
);

// Where the flags say the daemon is.
export const resolveDaemonAddress = Effect.fn("resolveDaemonAddress")(
  function* (flags: {
    readonly hostname: string;
    readonly port: Option.Option<Address.Port>;
  }) {
    return {
      hostname: flags.hostname,
      port: yield* Option.match(flags.port, {
        onNone: () => derivePortFromWorkingDirectory,
        onSome: Effect.succeed,
      }),
    };
  }
);

// The command line arguments that set the flags to this address.
export const formatDaemonAddressArguments = ({
  hostname,
  port,
}: Address.Address) => ["--hostname", hostname, "--port", `${port}`];

export const makeDaemonCommands = <E, R>(
  resolvedDaemonAddress: Effect.Effect<Address.Address, E, R>
) =>
  [
    Command.make("status", {}, () =>
      Effect.gen(function* () {
        const daemonStatus = yield* readDaemonStatus(
          yield* resolvedDaemonAddress
        );

        yield* Console.log(`Running ${formatDaemonStatus(daemonStatus)}`);
      })
    ).pipe(Command.withDescription("Show which build the daemon is running")),

    Command.make("stop", {}, () =>
      Effect.gen(function* () {
        const daemonAddress = yield* resolvedDaemonAddress;

        yield* stopDaemon(daemonAddress).pipe(
          Effect.andThen(
            Console.log(
              `Stopped the daemon at ${Address.format(daemonAddress)}`
            )
          ),
          Effect.catchTag("NotRunning", (error) => Console.log(error.message))
        );
      })
    ).pipe(Command.withDescription("Stop the daemon and wait for it to exit")),
  ] as const;
