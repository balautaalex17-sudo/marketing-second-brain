import type { LogContext } from "./logger";
import { logger } from "./logger";

export interface ErrorReporter {
  capture(error: unknown, context?: LogContext): void;
}

export const errorReporter: ErrorReporter = {
  capture(error, context) {
    const message = error instanceof Error ? error.message : "Unknown application error";
    logger.error(message, context);
  },
};
