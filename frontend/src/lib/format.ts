// Suppliers send bare numbers; this app assumes one currency for all of them.
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export const formatPrice = (amount: number) => currency.format(amount);

const DAY_MS = 86_400_000;

/** Nights between two YYYY-MM-DD dates; 0 when the range is incomplete or backwards. */
export const nightsBetween = (checkIn: string, checkOut: string) => {
  const nights = Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / DAY_MS);
  return Number.isFinite(nights) && nights > 0 ? nights : 0;
};

export const formatNights = (nights: number) => (nights === 1 ? '1 night' : `${nights} nights`);

const shortDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/** "Thu 10 Dec" for a YYYY-MM-DD date. Read as UTC so the day never shifts with the time zone. */
export const formatShortDate = (iso: string) => shortDate.format(new Date(`${iso}T00:00:00Z`));

/** "2.4s" under a minute, "1m 05s" after. */
export const formatElapsed = (ms: number) => {
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}m ${String(whole % 60).padStart(2, '0')}s`;
};
