import type { Hotel } from "../hotel-search/hotel-search.types.js";
import type { SupplierId } from "../suppliers/suppliers.js";

export type MockReply = { kind: "hotels"; hotels: Hotel[] } | { kind: "error"; status: number };

export type SupplierBehaviour = {
  reply: MockReply;
  /** Wait this long before answering. Beyond the 5s deadline it reads as a timeout. */
  delayMs?: number;
  /** Answer 503 while the caller's attempt number is below this, then `reply`. */
  failUntilAttempt?: number;
};

export type Scenario = {
  /** Shown in the README next to the city. */
  description: string;
  behaviours: Record<SupplierId, SupplierBehaviour>;
};

const hotel = (hotelId: string, name: string, price: number): Hotel => ({ hotelId, name, price });
const hotels = (...list: Hotel[]): MockReply => ({ kind: "hotels", hotels: list });
const empty: MockReply = { kind: "hotels", hotels: [] };
const serverError: MockReply = { kind: "error", status: 500 };

/**
 * Each demo city triggers one scenario from the assignment, so every case can
 * be reproduced from the UI or with curl. Keys are lower case.
 */
export const SCENARIOS: Readonly<Record<string, Scenario>> = {
  delhi: {
    description: "Supplier A is cheaper",
    behaviours: {
      A: { reply: hotels(hotel("A-DEL-1", "The Imperial", 210), hotel("A-DEL-2", "Lodhi Inn", 95)), delayMs: 300 },
      B: { reply: hotels(hotel("B-DEL-1", "The Imperial", 215), hotel("B-DEL-2", "Lodhi Inn", 110)), delayMs: 500 },
    },
  },
  mumbai: {
    description: "Supplier B is cheaper",
    behaviours: {
      A: { reply: hotels(hotel("A-BOM-1", "Sea View Suites", 180), hotel("A-BOM-2", "Marine Lodge", 130)), delayMs: 400 },
      B: { reply: hotels(hotel("B-BOM-1", "Sea View Suites", 175), hotel("B-BOM-2", "Marine Lodge", 120)), delayMs: 300 },
    },
  },
  goa: {
    description: "Both quote the same rate (Supplier A wins the tie)",
    behaviours: {
      A: { reply: hotels(hotel("A-GOI-1", "Palm Grove Resort", 100)), delayMs: 300 },
      B: { reply: hotels(hotel("B-GOI-1", "Palm Grove Resort", 100)), delayMs: 200 },
    },
  },
  jaipur: {
    description: "Supplier A fails with a server error, Supplier B succeeds",
    behaviours: {
      A: { reply: serverError },
      B: { reply: hotels(hotel("B-JAI-1", "Amber Haveli", 140)), delayMs: 300 },
    },
  },
  shimla: {
    description: "Both suppliers fail with server errors",
    behaviours: {
      A: { reply: serverError },
      B: { reply: serverError },
    },
  },
  kolkata: {
    description: "Supplier A returns no hotels, Supplier B has rooms",
    behaviours: {
      A: { reply: empty, delayMs: 200 },
      B: { reply: hotels(hotel("B-CCU-1", "Park Street Inn", 85)), delayMs: 400 },
    },
  },
  atlantis: {
    description: "Both suppliers return no hotels",
    behaviours: {
      A: { reply: empty, delayMs: 200 },
      B: { reply: empty, delayMs: 300 },
    },
  },
  pune: {
    description: "Supplier A takes 8s (past the 5s deadline) and is cancelled; Supplier B's rate is returned",
    behaviours: {
      // Cheaper on purpose: if A were not cut off, it would win.
      A: { reply: hotels(hotel("A-PNQ-1", "Koregaon Residency", 60)), delayMs: 8_000 },
      B: { reply: hotels(hotel("B-PNQ-1", "Koregaon Residency", 99)), delayMs: 300 },
    },
  },
  chennai: {
    description: "Supplier A fails twice, then succeeds on the third attempt",
    behaviours: {
      A: { reply: hotels(hotel("A-MAA-1", "Marina Bay Hotel", 75)), failUntilAttempt: 3 },
      B: { reply: hotels(hotel("B-MAA-1", "Marina Bay Hotel", 90)), delayMs: 300 },
    },
  },
  bengaluru: {
    description: "Supplier B is slow (3s) but inside the deadline, and cheaper",
    behaviours: {
      A: { reply: hotels(hotel("A-BLR-1", "Garden City Hotel", 150)), delayMs: 300 },
      B: { reply: hotels(hotel("B-BLR-1", "Garden City Hotel", 135)), delayMs: 3_000 },
    },
  },
};

/**
 * Real cities with no special scenario: both suppliers have rooms there and answer normally.
 * Anything else is a place neither supplier knows, so both answer with no hotels.
 */
export const KNOWN_CITIES = [
  "Ahmedabad", "Amsterdam", "Bangkok", "Barcelona", "Berlin", "Dubai", "Hyderabad", "Istanbul",
  "Kochi", "Lisbon", "London", "Lucknow", "New York", "Paris", "Rome", "Singapore", "Sydney",
  "Tokyo", "Udaipur", "Varanasi",
] as const;

const knownCities = new Map<string, string>(KNOWN_CITIES.map((name) => [name.toLowerCase(), name]));

/** A stable number in [0, 1) for a string (FNV-1a), so a city always gets the same prices. */
const seedOf = (text: string) => {
  let hash = 2166136261;
  for (const char of text) {
    hash ^= char.codePointAt(0)!;
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 2 ** 32;
};

/** Normal answers with prices that differ by city, including which supplier is cheaper. */
const knownCityScenario = (city: string): Scenario => {
  const key = city.toLowerCase();
  const base = 80 + Math.round(seedOf(key) * 140); // 80 to 220
  // Its own seed, so which supplier is cheaper does not follow the price level.
  const offset = Math.round(seedOf(`${key}:offset`) * 20) - 10; // B is up to 10 cheaper or dearer than A
  const code = city.replace(/\s+/g, "").slice(0, 3).toUpperCase();
  return {
    description: "Both suppliers answer normally",
    behaviours: {
      A: {
        reply: hotels(hotel(`A-${code}-1`, `${city} Grand`, base + 60), hotel(`A-${code}-2`, `${city} Residency`, base)),
        delayMs: 400,
      },
      B: {
        reply: hotels(hotel(`B-${code}-1`, `${city} Grand`, base + 60 + offset), hotel(`B-${code}-2`, `${city} Residency`, base + offset)),
        delayMs: 700,
      },
    },
  };
};

const unknownCityScenario: Scenario = {
  description: "Neither supplier knows the city",
  behaviours: {
    A: { reply: empty, delayMs: 300 },
    B: { reply: empty, delayMs: 400 },
  },
};

export const scenarioFor = (city: string): Scenario => {
  const key = city.trim().toLowerCase();
  const scenario = SCENARIOS[key];
  if (scenario) return scenario;
  const known = knownCities.get(key);
  return known ? knownCityScenario(known) : unknownCityScenario;
};
