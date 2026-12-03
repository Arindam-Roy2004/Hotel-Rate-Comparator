import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { SearchHotels } from '@/features/hotel-search/api';
import { HotelSearchPage } from '@/features/hotel-search/hotel-search-page';
import type { SearchResult } from '@/features/hotel-search/types';
import { ApiRequestError } from '@/lib/api';

const A = { id: 'A', name: 'Supplier A' };
const B = { id: 'B', name: 'Supplier B' };

const FOUND: SearchResult = {
  outcome: 'found',
  hotel: { hotelId: 'B-BOM-2', name: 'Marine Lodge', price: 120 },
  supplier: B,
  suppliers: [
    { supplier: A, status: 'timed_out', offers: 0 },
    { supplier: B, status: 'ok', offers: 2 },
  ],
};

/** A search that stays pending until the test settles it, and rejects like fetch when aborted. */
const controllableSearch = () => {
  let settle!: { resolve: (r: SearchResult) => void; reject: (e: unknown) => void };
  let signal: AbortSignal | undefined;
  const search = vi.fn<SearchHotels>(
    (_query, s) =>
      new Promise((resolve, reject) => {
        signal = s;
        settle = { resolve, reject };
        s.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
      }),
  );
  return { search, settle: () => settle, signal: () => signal };
};

const searchFor = async (city: string) => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('City'), city);
  await user.click(screen.getByRole('button', { name: 'Search hotels' }));
  return user;
};

describe('HotelSearchPage', () => {
  it('sends the city and dates, shows a loading state, then the best rate', async () => {
    const fake = controllableSearch();
    render(<HotelSearchPage search={fake.search} />);

    await searchFor('  Mumbai ');

    expect(screen.getByRole('status')).toHaveTextContent('Comparing rates');
    expect(screen.getByRole('button', { name: 'Searching…' })).toBeDisabled();
    const [query] = fake.search.mock.calls[0]!;
    expect(query.city).toBe('Mumbai');
    expect(query.checkIn < query.checkOut).toBe(true);

    fake.settle().resolve(FOUND);

    expect(await screen.findByRole('heading', { name: 'Marine Lodge' })).toBeInTheDocument();
    expect(screen.getByLabelText('Price')).toHaveTextContent('$120.00');
    expect(screen.getByLabelText('Best rate')).toHaveTextContent('via Supplier B');
    const row = (name: string) => screen.getAllByRole('listitem').find((li) => li.textContent?.startsWith(name));
    expect(row('Supplier A')).toHaveTextContent('Timed out');
    expect(row('Supplier B')).toHaveTextContent('2 offers');
  });

  it('closes the result and goes back to the empty page', async () => {
    const search = vi.fn<SearchHotels>(async () => FOUND);
    render(<HotelSearchPage search={search} />);

    const user = await searchFor('Mumbai');
    await user.click(await screen.findByRole('button', { name: 'Close result' }));

    expect(screen.queryByLabelText('Best rate')).not.toBeInTheDocument();
    expect(screen.getByLabelText('City')).toHaveValue('Mumbai');
  });

  it('closes an error message', async () => {
    const search = vi.fn<SearchHotels>(async () => {
      throw new ApiRequestError(502, "Couldn't reach any supplier. Try again.");
    });
    render(<HotelSearchPage search={search} />);

    const user = await searchFor('Shimla');
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows "No hotels found" when no supplier has rooms', async () => {
    const search = vi.fn<SearchHotels>(async () => ({ outcome: 'no_hotels', suppliers: [] }));
    render(<HotelSearchPage search={search} />);

    await searchFor('Atlantis');

    expect(await screen.findByText('No hotels found')).toBeInTheDocument();
  });

  it("shows the server's error message when the search fails", async () => {
    const search = vi.fn<SearchHotels>(async () => {
      throw new ApiRequestError(502, "Couldn't reach any supplier. Try again.");
    });
    render(<HotelSearchPage search={search} />);

    await searchFor('Shimla');

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't reach any supplier");
  });

  it('shows validation messages next to the fields they belong to', async () => {
    const search = vi.fn<SearchHotels>(async () => {
      throw new ApiRequestError(400, 'Validation failed', [{ path: 'body.checkIn', message: 'cannot be in the past' }]);
    });
    render(<HotelSearchPage search={search} />);

    await searchFor('Delhi');

    expect(await screen.findByText('cannot be in the past')).toBeInTheDocument();
    expect(screen.getByLabelText('Check-in date')).toHaveAttribute('aria-invalid', 'true');
  });

  it('cancels the request in flight when the user presses Cancel', async () => {
    const fake = controllableSearch();
    render(<HotelSearchPage search={fake.search} />);

    const user = await searchFor('Pune');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(fake.signal()?.aborted).toBe(true);
    expect(await screen.findByText('Search cancelled.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Search hotels' })).toBeEnabled();
  });

  it('cancels the request in flight when the page is left', async () => {
    const fake = controllableSearch();
    const { unmount } = render(<HotelSearchPage search={fake.search} />);

    await searchFor('Pune');
    unmount();

    await waitFor(() => expect(fake.signal()?.aborted).toBe(true));
  });

  it('searches a demo city in one click', async () => {
    const search = vi.fn<SearchHotels>(async () => FOUND);
    render(<HotelSearchPage search={search} />);

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Test scenarios' }));
    await user.click(screen.getByRole('button', { name: /^Pune/ }));

    expect(search.mock.calls[0]![0].city).toBe('Pune');
    expect(screen.getByLabelText('City')).toHaveValue('Pune');
  });

  it('closes the test scenario list on Escape without searching', async () => {
    const search = vi.fn<SearchHotels>();
    render(<HotelSearchPage search={search} />);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Test scenarios' }));
    expect(screen.getByRole('list', { name: 'Test scenarios' })).toBeInTheDocument();
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('list', { name: 'Test scenarios' })).not.toBeInTheDocument();
    expect(search).not.toHaveBeenCalled();
  });

  it('retries the same search after an error', async () => {
    const search = vi
      .fn<SearchHotels>()
      .mockRejectedValueOnce(new ApiRequestError(0, 'Cannot reach the server. Check that the API is running.'))
      .mockResolvedValueOnce(FOUND);
    render(<HotelSearchPage search={search} />);

    const user = await searchFor('Mumbai');
    await user.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { name: 'Marine Lodge' })).toBeInTheDocument();
    expect(search.mock.calls[1]![0]).toEqual(search.mock.calls[0]![0]);
  });

  it('does not submit without a city', async () => {
    const search = vi.fn<SearchHotels>();
    render(<HotelSearchPage search={search} />);

    await userEvent.setup().click(screen.getByRole('button', { name: 'Search hotels' }));

    expect(search).not.toHaveBeenCalled();
  });
});
