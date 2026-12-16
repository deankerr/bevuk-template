import { Array, Effect, Stream, String } from "effect";
import { CliError } from "effect/cli";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

type Command = readonly [string, ...Array<string>];

interface Options {
  readonly cwd?: string;
  // Added to this process's environment.
  readonly env?: Record<string, string>;
}

// An operation did not come to what it was for. The message is all that is
// said.
export const failed = (message: string) =>
  new CliError.UserError({ cause: message, userMessage: message });

const make = (
  [program, ...parameters]: Command,
  options: Options & ChildProcess.CommandOptions
) => ChildProcess.make(program, parameters, { ...options, extendEnv: true });

// Runs a program and gives what it printed. One that ends with an error
// fails with what it printed.
export const output = Effect.fn("output")(function* (
  command: Command,
  options: Options = {}
) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const child = yield* spawner.spawn(make(command, options));

  const [printed, code] = yield* Effect.all(
    [Stream.mkString(Stream.decodeText(child.all)), child.exitCode],
    { concurrency: 2 }
  );

  if (code !== ChildProcessSpawner.ExitCode(0)) {
    return yield* failed(String.trim(printed));
  }

  return String.trim(printed);
}, Effect.scoped);

// Runs a program with this terminal as its own.
export const attached = Effect.fn("attached")(function* (
  command: Command,
  options: Options = {}
) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;

  const child = yield* spawner.spawn(
    make(command, { ...options, stderr: "inherit", stdout: "inherit" })
  );

  if ((yield* child.exitCode) !== ChildProcessSpawner.ExitCode(0)) {
    return yield* failed(`${Array.join(command, " ")} failed.`);
  }
}, Effect.scoped);

// Starts a program that belongs to no terminal and outlives this process,
// and gives its process id. What it prints is added to a file.
export const launch = Effect.fn("launch")(function* (
  command: Command,
  printTo: string
) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;

  // The shell opens the file and then becomes the program, so the process
  // is the program's own.
  const child = yield* spawner.spawn(
    ChildProcess.make(
      "sh",
      ["-c", 'exec "$@" >> "$0" 2>&1', printTo, ...command],
      { detached: true, stderr: "ignore", stdin: "ignore", stdout: "ignore" }
    )
  );

  // Unreferenced, the child is no longer ended with the scope.
  yield* Effect.asVoid(child.unref);

  return child.pid;
}, Effect.scoped);
