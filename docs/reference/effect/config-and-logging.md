# Configuration, logging and telemetry

Effect's own examples, under `node_modules/.bun/node_modules/effect/ai-docs/src/`: `01_effect/03_services/20_layer-unwrap.ts`, `08_observability/10_logging.ts`, `08_observability/20_otlp-tracing.ts`.

## Configuration

- **Config**: settings read by name and parsed as they are read, from the environment by default. There are ready-made ones for text, numbers, ports, URLs and durations, `Config.schema` for any Schema, and defaults. A Config is yielded like an Effect, and a missing or invalid one fails with its name.
- **Config.Redacted**: a secret, which prints as `<redacted>`.
- **ConfigProvider**: where settings come from, when that is not the environment.
- A command's flag can fall back to one: `Flag.withFallbackConfig`.

A layer can read its own settings as it is built.

A program that is not built on Effect can decode `process.env` with a Schema: `domain-modeling.md`, "Finishing the parse".

## Logging

- `Effect.log`, `logDebug`, `logInfo`, `logWarning`, `logError`. Fields and a duration can be added to every line within a part of the program.
- **Logger**: the format, chosen once per program: pretty, logfmt or JSON, to the console or a file, one or several at once.
- `Logger.LogToStderr` keeps logs off stdout, so a program's output stays pipeable.
- **References**: `MinimumLogLevel` and other runtime settings.

## Telemetry

- **Tracing**: `Effect.fn("name")` and `Effect.withSpan` create spans.
- **Metric**: counters, gauges, histograms and timers, with attributes per series.
- **Otlp**, **PrometheusMetrics** (`effect/observability`): export traces, logs and metrics over OTLP, or serve metrics in Prometheus format.
- **ErrorReporter**: forwards failures to an error tracker.
