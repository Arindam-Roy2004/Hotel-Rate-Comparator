import { z } from "zod";

export const MAX_NIGHTS = 30;

/**
 * Starts with a letter; then letters in any script, accents, spaces, and . ' - ("St. John's", "São Paulo").
 * An empty string passes here on purpose: the length check reports it, so it gets one message, not two.
 */
const CITY_NAME = /^(?:\p{L}[\p{L}\p{M}\s.'-]*)?$/u;

const DAY_MS = 24 * 60 * 60 * 1000;

const toIsoDate = (ms: number) => new Date(ms).toISOString().slice(0, 10);

const nightsBetween = (checkIn: string, checkOut: string) =>
  Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / DAY_MS);

/**
 * The server does not know the user's time zone, and "today" can still be
 * yesterday in UTC-12. Allowing yesterday's UTC date accepts every zone's
 * today while still rejecting dates that are clearly past.
 */
const earliestCheckIn = (now: Date) => toIsoDate(now.getTime() - DAY_MS);

export const buildSearchHotelsSchema = (now: () => Date) =>
  z
    .strictObject({
      city: z
        .string("is required")
        .trim()
        .min(2, "must be at least 2 characters")
        .max(80, "must be at most 80 characters")
        .regex(CITY_NAME, "must contain only letters, spaces, hyphens, apostrophes or dots"),
      checkIn: z.iso.date("must be a valid date (YYYY-MM-DD)"),
      checkOut: z.iso.date("must be a valid date (YYYY-MM-DD)"),
    })
    .superRefine(({ checkIn, checkOut }, ctx) => {
      // ISO dates compare correctly as strings.
      if (checkIn < earliestCheckIn(now())) {
        ctx.addIssue({ code: "custom", path: ["checkIn"], message: "cannot be in the past" });
      }
      if (checkOut <= checkIn) {
        ctx.addIssue({ code: "custom", path: ["checkOut"], message: "must be after the check-in date" });
      } else if (nightsBetween(checkIn, checkOut) > MAX_NIGHTS) {
        ctx.addIssue({ code: "custom", path: ["checkOut"], message: `stay can be at most ${MAX_NIGHTS} nights` });
      }
    });

export type SearchHotelsInput = z.infer<ReturnType<typeof buildSearchHotelsSchema>>;
