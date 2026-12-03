const pad = (n: number) => String(n).padStart(2, '0');

/** A date as YYYY-MM-DD in the user's local time zone (what <input type="date"> uses). */
export const toIsoDate = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** `iso` plus `days`, as YYYY-MM-DD. */
export const addDays = (iso: string, days: number) => {
  const [y, m, d] = iso.split('-').map(Number);
  return toIsoDate(new Date(y!, m! - 1, d! + days));
};
