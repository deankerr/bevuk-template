import { Array, Effect, Schema, Stream, String } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

// A program to run, and the arguments it is given.
type CommandLine = readonly [program: string, ...arguments: Array<string>];

// A program ended with an error. The message is what it printed, where that
// was not already on the terminal.
class ProcessFailure extends Schema.TaggedError<
  ProcessFailure,
  { readonly brand: unique symbol }
>()("ProcessFailure", { message: Schema.String }) {}

const makeChildProcess = (
  [program, ...programArguments]: CommandLine,
  options: ChildProcess.CommandOptions
) =>
  ChildProcess.make(program, programArguments, { ...options, extendEnv: true });

const succeededExitCode = ChildProcessSpawner.ExitCode(0);

// Runs the program and gives what it printed.
export const runForOutput = Effect.fn("runForOutput")(function* (
  commandLine: CommandLine
) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const child = yield* spawner.spawn(makeChildProcess(commandLine, {}));

  const [printedText, exitCode] = yield* Effect.all(
    [Stream.mkString(Stream.decodeText(child.all)), child.exitCode],
    { concurrency: 2 }
  );

  if (exitCode !== succeededExitCode) {
    return yield* new ProcessFailure({ message: String.trim(printedText) });
  }

  return String.trim(printedText);
}, Effect.scoped);

// Runs the program with this terminal as its own.
export const runAttached = Effect.fn("runAttached")(function* (
  commandLine: CommandLine
) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;

  const child = yield* spawner.spawn(
    makeChildProcess(commandLine, { stderr: "inherit", stdout: "inherit" })
  );

  if ((yield* child.exitCode) !== succeededExitCode) {
    return yield* new ProcessFailure({
      message: `command failed: ${Array.join(commandLine, " ")}`,
    });
  }
}, Effect.scoped);

// Starts the program so that it belongs to no terminal and outlives this
// process, and gives its process id. What it prints is added to a file.
export const launchDetached = Effect.fn("launchDetached")(function* (
  commandLine: CommandLine,
  outputPath: string
) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;

  // The shell opens the file and then becomes the program, so the process
  // is the program's own.
  const child = yield* spawner.spawn(
    ChildProcess.make(
      "sh",
      ["-c", 'exec "$@" >> "$0" 2>&1', outputPath, ...commandLine],
      { detached: true, stderr: "ignore", stdin: "ignore", stdout: "ignore" }
    )
  );

  // Unreferenced, the child is no longer ended with the scope.
  yield* Effect.asVoid(child.unref);

  return child.pid;
}, Effect.scoped);

// Signal 0 delivers nothing, and fails when there is no such process.
export const isProcessAlive = (pid: number) =>
  Effect.try(() => process.kill(pid, 0)).pipe(Effect.isSuccess);
