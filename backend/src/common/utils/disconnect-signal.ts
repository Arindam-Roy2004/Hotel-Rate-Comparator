import type { Response } from "express";

/** An AbortSignal that fires if the client hangs up before we finish answering. */
export const disconnectSignal = (res: Response): AbortSignal => {
  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableFinished) controller.abort();
  });
  return controller.signal;
};
