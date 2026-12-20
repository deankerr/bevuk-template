import {
  Array,
  DateTime,
  Formatter,
  Logger,
  Option,
  Record,
  Schema,
} from "effect";

import type { LogEntry } from "../daemon-protocol.ts";

const keptEntryCount = 300;

const parseText = Schema.decodeUnknownOption(Schema.String);

type LoggedValue = Logger.Options<unknown>["message"];

// Text stays as it is, without the quotes JSON would put around it.
const formatLoggedValue = (loggedValue: LoggedValue) =>
  Option.getOrElse(parseText(loggedValue), () =>
    Formatter.formatJson(loggedValue)
  );

const makeLogEntry = (loggerOptions: Logger.Options<unknown>): LogEntry => {
  const { annotations, cause, level, message, timestamp } =
    Logger.formatStructured.log(loggerOptions);

  return {
    annotations: Record.map(annotations, formatLoggedValue),
    cause: cause ?? null,
    level,
    message: formatLoggedValue(message),
    timestamp: DateTime.makeUnsafe(timestamp),
  };
};

// The latest lines logged through its logger.
export class RecentLog {
  readonly #entries: Array<LogEntry> = [];

  readonly logger = Logger.make((loggerOptions) => {
    this.#entries.push(makeLogEntry(loggerOptions));

    if (this.#entries.length > keptEntryCount) {
      this.#entries.shift();
    }
  });

  // Oldest first.
  readLatestEntries(entryCount: number) {
    return Array.takeRight(this.#entries, entryCount);
  }
}
