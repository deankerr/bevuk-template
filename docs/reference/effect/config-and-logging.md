# Configuration, logging and telemetry

Effect's own examples, under `node_modules/.bun/node_modules/effect/ai-docs/src/`: `01_effect/03_services/20_layer-unwrap.ts`, `08_observability/10_logging.ts`, `08_observability/20_otlp-tracing.ts`.

## Configuration

- **Config**: settings read by name and parsed as they are read, from the environment by default. `String`, `Int`, `Boolean`, `Port`, `URL`, `Duration`, `Literals`, and `schema` for any Schema; `withDefault`, `option`, `nested`, `all` for several at once. A Config is yielded like an Effect, and a missing or invalid one fails with its name.
- **Config.Redacted**: a secret, which prints as `<redacted>`.
- **ConfigProvider**: where settings come from, when that is not the environment.
- A command's flag can fall back to one: `Flag.withFallbackConfig`.

A layer can read its own settings as it is built.

## Logging

- `Effect.log`, `logDebug`, `logInfo`, `logWarning`, `logError`. `Effect.annotateLogs({ project })` adds fields to every line within, and `withLogSpan` a duration.
- **Logger**: the format, chosen once per program. `consolePretty`, `consoleLogFmt`, `consoleJson`; `layer` installs one or several, `toFile` writes to a file, `batched` sends in groups.
- `Logger.LogToStderr` keeps logs off stdout, so a program's output stays pipeable.
- **References**: `MinimumLogLevel` and other runtime settings.

## Telemetry

- **Tracing**: `Effect.fn("name")` and `Effect.withSpan` create spans; `annotateCurrentSpan` adds attributes.
- **Metric**: `counter`, `gauge`, `histogram`, `timer`, with attributes per series.
- **Otlp**, **PrometheusMetrics** (`effect/observability`): export traces, logs and metrics over OTLP, or serve metrics in Prometheus format with `PrometheusMetrics.layerHttp`.
- **ErrorReporter**: forwards failures to an error tracker. `Effect.withErrorReporting`.
