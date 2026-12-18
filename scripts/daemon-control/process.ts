import { Array, Effect, Schema, Stream, String } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

type Command = readonly [string, ...Array<string>];

interface Options {
  readonly cwd?: string;
  // Added to this process's environment.
  readonly env?: Record<string, string>;
}

// A program ended with an error. The message is what it printed, where that
// was not already on the terminal.
class ProcessFailure extends Schema.TaggedError<
  ProcessFailure,
  { readonly brand: unique symbol }
>()("ProcessFailure", { message: Schema.String }) {}

const make = (
  [program, ...parameters]: Command,
  options: Options & ChildProcess.CommandOptions
) => ChildProcess.make(program, parameters, { ...options, extendEnv: true });

// Runs a program and gives what it printed.
export const output = Effect.fn("output")(function* (command: Command) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const child = yield* spawner.spawn(make(command, {}));

  const [printed, code] = yield* Effect.all(
    [Stream.mkString(Stream.decodeText(child.all)), child.exitCode],
    { concurrency: 2 }
  );

  if (code !== ChildProcessSpawner.ExitCode(0)) {
    return yield* new ProcessFailure({ message: String.trim(printed) });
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
    return yield* new ProcessFailure({
      message: `command failed: ${Array.join(command, " ")}`,
    });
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

// Signal 0 delivers nothing, and fails when there is no such process.
export const isAlive = (pid: number) =>
  Effect.try(() => process.kill(pid, 0)).pipe(Effect.isSuccess);
