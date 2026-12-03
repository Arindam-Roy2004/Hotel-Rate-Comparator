import { setTimeout as sleep } from "node:timers/promises";
import { Router, type Request } from "express";
import { disconnectSignal } from "../../common/utils/disconnect-signal.js";
import { ATTEMPT_HEADER } from "../suppliers/supplier-client.js";
import type { SupplierId } from "../suppliers/suppliers.js";
import { scenarioFor } from "./scenarios.js";

const attemptOf = (req: Request) => {
  const attempt = Number(req.get(ATTEMPT_HEADER));
  return Number.isInteger(attempt) && attempt > 0 ? attempt : 1;
};

/**
 * A stand-in for one external supplier: `GET /hotels?city&checkIn&checkOut`
 * answers a JSON array of `{ hotelId, name, price }`, shaped by the scenario
 * for that city. It deliberately does not use the app's response envelope:
 * it plays a third-party API.
 */
export const createMockSupplierRouter = (supplierId: SupplierId) => {
  const router = Router();

  router.get("/hotels", async (req, res) => {
    const city = typeof req.query.city === "string" ? req.query.city.trim() : "";
    if (!city) {
      res.status(400).json({ error: "city is required" });
      return;
    }

    const behaviour = scenarioFor(city).behaviours[supplierId];

    if (behaviour.delayMs) {
      // A cancelled search hangs up on us; stop the simulated wait with it.
      try {
        await sleep(behaviour.delayMs, undefined, { signal: disconnectSignal(res) });
      } catch {
        return; // The caller is gone; nobody to answer.
      }
    }

    const attempt = attemptOf(req);
    if (behaviour.failUntilAttempt && attempt < behaviour.failUntilAttempt) {
      res.status(503).json({ error: `Simulated failure on attempt ${attempt}` });
      return;
    }

    if (behaviour.reply.kind === "error") {
      res.status(behaviour.reply.status).json({ error: "Simulated supplier error" });
      return;
    }
    res.json(behaviour.reply.hotels);
  });

  return router;
};
