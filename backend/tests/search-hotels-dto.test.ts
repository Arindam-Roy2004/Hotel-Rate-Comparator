import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BaseDto } from "../src/common/dto/base.dto.js";
import { buildSearchHotelsSchema } from "../src/modules/hotel-search/dto/search-hotels.schema.js";

// Noon UTC on 2027-01-10: "today" for every time zone is the 9th, 10th or 11th.
class TestDto extends BaseDto {
  static schema = buildSearchHotelsSchema(() => new Date("2027-01-10T12:00:00Z"));
}

const valid = { city: "Delhi", checkIn: "2027-01-10", checkOut: "2027-01-12" };

const issuesOf = (body: unknown) => TestDto.validate(body).errors ?? [];
const messageAt = (body: unknown, path: string) => issuesOf(body).find((i) => i.path === path)?.message;

describe("SearchHotelsDto", () => {
  it("accepts a valid search and trims the city", () => {
    const { errors, value } = TestDto.validate({ ...valid, city: "  Delhi  " });
    assert.equal(errors, null);
    assert.deepEqual(value, valid);
  });

  it("requires every field", () => {
    assert.deepEqual(issuesOf({}).map((i) => i.path).sort(), ["checkIn", "checkOut", "city"]);
  });

  it("rejects a one-letter city", () => {
    assert.equal(messageAt({ ...valid, city: " D " }, "city"), "must be at least 2 characters");
  });

  it("accepts real city names in any script", () => {
    for (const city of ["New York", "St. John's", "São Paulo", "Baden-Baden", "मुंबई"]) {
      assert.equal(messageAt({ ...valid, city }, "city"), undefined, city);
    }
  });

  it("rejects text that cannot be a city name", () => {
    for (const city of ["1234", "@@", "Delhi!", "-Goa"]) {
      assert.equal(messageAt({ ...valid, city }, "city"), "must contain only letters, spaces, hyphens, apostrophes or dots", city);
    }
  });

  it("rejects malformed and impossible dates", () => {
    assert.ok(messageAt({ ...valid, checkIn: "10/01/2027" }, "checkIn"));
    assert.ok(messageAt({ ...valid, checkOut: "2027-02-30" }, "checkOut"));
  });

  it("rejects a check-out on or before check-in", () => {
    assert.equal(messageAt({ ...valid, checkOut: "2027-01-10" }, "checkOut"), "must be after the check-in date");
    assert.equal(messageAt({ ...valid, checkOut: "2027-01-09" }, "checkOut"), "must be after the check-in date");
  });

  it("rejects a check-in in the past but allows yesterday's UTC date for zones behind UTC", () => {
    assert.equal(messageAt({ ...valid, checkIn: "2027-01-08" }, "checkIn"), "cannot be in the past");
    assert.equal(messageAt({ ...valid, checkIn: "2027-01-09" }, "checkIn"), undefined);
  });

  it("rejects stays longer than 30 nights", () => {
    assert.equal(messageAt({ ...valid, checkOut: "2027-02-09" }, "checkOut"), undefined); // 30 nights
    assert.equal(messageAt({ ...valid, checkOut: "2027-02-10" }, "checkOut"), "stay can be at most 30 nights");
  });

  it("rejects unknown fields", () => {
    assert.equal(messageAt({ ...valid, guests: 2 }, "guests"), "Unknown field");
  });
});
