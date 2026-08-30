import type { LogContext } from "./logger";
import { logger } from "./logger";

export interface ErrorReporter {
  capture(error: unknown, context?: LogContext): void;
}

export const errorReporter: ErrorReporter = {
  capture(error, context) {
    logger.error("application.error.captured", {
      ...context,
      errorCode: error instanceof Error ? error.name : "UnknownError",
    });
  },
};
