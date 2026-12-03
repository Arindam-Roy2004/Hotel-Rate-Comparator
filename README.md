# Hotel Rate Comparator

Search a city and dates, and get the cheapest hotel across two suppliers. The backend runs each search as a Temporal workflow: it calls both suppliers in parallel, retries the flaky one, drops the slow one after 5 seconds, and picks the lowest price.

Live demo: https://hotels.royarindam.page

**Stack:** React + TypeScript + Vite on the frontend, Node + Express + Temporal TypeScript SDK on the backend. Tests use `node:test` with `@temporalio/testing`, and Vitest + Testing Library.

## Running it locally

You need Node 22+ and either Docker or the Temporal CLI (`brew install temporal`).

```bash
docker compose up -d     # Temporal dev server (or: temporal server start-dev)
npm run setup            # installs backend and frontend

npm run backend          # API + mock suppliers, http://localhost:4000
npm run worker           # Temporal worker
npm run frontend         # http://localhost:5173
```

Run the last three in separate terminals. No `.env` is needed; the defaults work. `backend/env.example` lists what can be changed.

The Temporal UI at http://localhost:8233 shows every search, including retries and cancellations.

Other scripts: `npm test` runs both test suites, `npm run typecheck` checks both apps. For a production build, run `npm run build` in each app, then `npm start` and `npm run start:worker` in `backend/`.

## How a search works

```
Browser → POST /api/search-hotels → API → starts searchHotels workflow
                                             ├─ fetchSupplierRates("A") → /supplierA/hotels
                                             └─ fetchSupplierRates("B") → /supplierB/hotels
                                          → selectBestRate() → response
```

- Each supplier call is an activity wrapped in `CancellationScope.withTimeout(5s)`. When time runs out the activity is cancelled (it heartbeats, so the HTTP request is actually aborted) and the search carries on with the other supplier.
- 5xx, 408, 429 and network errors are retried, up to 3 attempts. Other 4xx responses and malformed bodies fail straight away.
- `selectBestRate` in `best-rate.ts` is a plain function: lowest price wins, a tie goes to Supplier A, and failed suppliers are ignored. If nobody answers, the API returns 502. If suppliers answer with nothing, it returns "No hotels found".
- The request stays open until the workflow finishes. If the user cancels (or closes the tab), the API sees the dropped connection and cancels the workflow.

The mock suppliers live in the API process, but the worker calls them over HTTP like real ones. Pointing `SUPPLIER_A_URL` / `SUPPLIER_B_URL` somewhere else and setting `MOCK_SUPPLIERS_ENABLED=false` swaps them out.

## Scenarios and tests

The mock suppliers behave differently depending on the city, so each case from the assignment can be tried in the UI (the **Test scenarios** menu fills them in) and is tested.

| Scenario | City | Result | Tested in |
|---|---|---|---|
| A cheaper | Delhi | Lodhi Inn, 95, from A | workflow, e2e, best-rate |
| B cheaper | Mumbai | Marine Lodge, 120, from B | workflow, e2e, best-rate |
| Same rate | Goa | A wins the tie | workflow, e2e, best-rate |
| A fails, B works | Jaipur | B's rate | workflow, e2e, best-rate |
| Both fail | Shimla | error (502) | workflow, e2e, API, UI |
| One empty | Kolkata | B's rate | workflow, e2e, best-rate |
| Both empty | Atlantis | "No hotels found" | workflow, e2e, API, UI |
| A takes 8s | Pune | B's rate after ~5s, A cancelled | workflow, e2e |
| A fails twice, then works | Chennai | A's rate on the 3rd attempt | workflow, e2e, mock supplier |
| User cancels | any (Pune is easiest) | workflow ends as Cancelled | workflow, e2e, API, UI |

Bengaluru has a 3-second supplier that still makes the deadline. A list of real cities (London, Paris, Tokyo, Dubai and others, see `scenarios.ts`) returns normal results. Anything else returns no hotels.

The workflow tests run against a real local Temporal test server with mocked activities. The e2e tests run the whole backend (API, worker, mock suppliers) over HTTP with the real 5s deadline. The first run downloads the Temporal test server, so it needs internet.

```bash
npm test    # 78 backend tests, 19 frontend tests
```

## API

`POST /api/search-hotels`

```json
{ "city": "Pune", "checkIn": "2027-01-10", "checkOut": "2027-01-12" }
```

Returns the hotel, its price, the winning supplier, and how each supplier answered:

```json
{
  "success": true,
  "message": "Best rate found",
  "data": {
    "outcome": "found",
    "hotel": { "hotelId": "B-PNQ-1", "name": "Koregaon Residency", "price": 99 },
    "supplier": { "id": "B", "name": "Supplier B" },
    "suppliers": [
      { "supplier": { "id": "A", "name": "Supplier A" }, "status": "timed_out", "offers": 0 },
      { "supplier": { "id": "B", "name": "Supplier B" }, "status": "ok", "offers": 1 }
    ]
  }
}
```

Errors: 400 for invalid input (with per-field messages), 502 when no supplier answers, 503 if Temporal is down, 504 if no worker picks the search up within 15s.

The mock suppliers are `GET /supplierA/hotels` and `GET /supplierB/hotels` with the same query fields. They return `[{ hotelId, name, price }]`.

## Project layout

```
backend/
  server.ts, worker.ts          entry points
  src/modules/hotel-search/     route, service, validation, best-rate.ts
  src/modules/suppliers/        supplier list and HTTP client
  src/modules/mock-suppliers/   mock endpoints and per-city scenarios
  src/temporal/                 workflow, activity, timeouts and retry policy
  tests/
frontend/
  src/features/hotel-search/    search page, form, result card, useHotelSearch
  src/components/               shared UI
  test/
```

Adding a supplier means adding it to `SUPPLIERS` in `suppliers.ts`. TypeScript then points to the two other places that need it (its URL in `worker.ts` and its mock behaviour). The workflow doesn't change.

## Assumptions

- "Cheapest" means the single cheapest offer across both suppliers, not a per-hotel comparison.
- A tie goes to Supplier A.
- If one supplier fails and the other returns an empty list, that's "No hotels found", not an error.
- The 5s limit includes retries, so a supplier can never hold up a search for more than 5s.
- Prices are treated as one currency (shown as USD) and as the price for the whole stay.
- Check-in can't be in the past. I allow yesterday's date in UTC so users behind UTC aren't rejected.

## Known limitations

- The Temporal dev server keeps history in memory, so it's gone after a restart.
- Retry gaps aren't exact. With 200ms configured I saw 0.5–1s between attempts, which still fits in the 5s limit.
- If the API restarts mid-search, the user loses the response even though the workflow finishes.
- No auth or caching; every search starts a new workflow.
- Response types are duplicated in frontend and backend instead of shared.
- No Playwright tests. The UI is covered by component tests and the backend by e2e tests.
