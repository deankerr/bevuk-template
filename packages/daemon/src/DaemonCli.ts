import { Console, Effect, Hash, Option, Path } from "effect";
import { Command, Flag } from "effect/cli";

import * as Daemon from "./Daemon.ts";

// What a program's command line needs to ask its daemon: the flags that say
// where the daemon is, and the commands that say what it runs and stop it.
// The program has them beside its own command that serves.

const defaultHostname = "127.0.0.1";

// The ports a daemon is given when no flag names one: this many, from the
// first.
const firstDerivedPort = 7700;
const derivedPortCount = 1000;

// Shared by the program's commands, as `Command.withSharedFlags` takes them.
export const addressFlags = {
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
    Flag.withSchema(Daemon.Port),
    Flag.optional
  ),
};

// Where the flags say the daemon is. By default the port is derived from the
// working directory, so that a daemon run from source in one checkout is not
// asked by another's commands.
export const address = Effect.fn("DaemonCli.address")(function* (flags: {
  readonly hostname: string;
  readonly port: Option.Option<typeof Daemon.Port.Type>;
}) {
  const paths = yield* Path.Path;

  return {
    hostname: flags.hostname,
    port: Option.getOrElse(flags.port, () =>
      Daemon.Port.make(
        firstDerivedPort +
          (Math.abs(Hash.string(paths.resolve("."))) % derivedPortCount)
      )
    ),
  };
});

// The flags that say the daemon is at the address, for whatever starts the
// program.
export const addressArguments = ({
  hostname,
  port,
}: typeof Daemon.Address.Type) => ["--hostname", hostname, "--port", `${port}`];

// `status` and `stop`, which ask the daemon at the address.
export const commands = <E, R>(
  daemonAddress: Effect.Effect<typeof Daemon.Address.Type, E, R>
) =>
  [
    Command.make("status", {}, () =>
      Effect.gen(function* () {
        const status = yield* Daemon.status(yield* daemonAddress);

        yield* Console.log(`Running ${Daemon.formatStatus(status)}`);
      })
    ).pipe(Command.withDescription("Show which build the daemon is running")),

    Command.make("stop", {}, () =>
      Effect.gen(function* () {
        const at = yield* daemonAddress;

        yield* Daemon.stop(at).pipe(
          Effect.andThen(
            Console.log(`Stopped the daemon at ${Daemon.formatAddress(at)}`)
          ),
          Effect.catchTag("NotRunning", (error) => Console.log(error.message))
        );
      })
    ).pipe(Command.withDescription("Stop the daemon and wait for it to exit")),
  ] as const;
