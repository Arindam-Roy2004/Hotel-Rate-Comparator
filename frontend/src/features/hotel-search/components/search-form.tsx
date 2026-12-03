import { CalendarBlank, MagnifyingGlass, MapPin, MoonStars } from '@phosphor-icons/react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SpinnerRing } from '@/components/ui/spinner-ring';
import { addDays, toIsoDate } from '@/lib/dates';
import { formatNights, formatShortDate, nightsBetween } from '@/lib/format';
import type { SearchQuery } from '../types';
import type { FieldErrors } from '../use-hotel-search';
import { ScenarioPicker } from './scenario-picker';

type Props = {
  loading: boolean;
  fieldErrors: FieldErrors;
  onSearch: (query: SearchQuery) => void;
};

/** The search card: the fields on top, a toolbar underneath with the stay, test scenarios and Search. */
export function SearchForm({ loading, fieldErrors, onSearch }: Props) {
  const today = toIsoDate(new Date());
  const [city, setCity] = useState('');
  const [checkIn, setCheckIn] = useState(() => addDays(today, 1));
  const [checkOut, setCheckOut] = useState(() => addDays(today, 2));
  const nights = nightsBetween(checkIn, checkOut);

  const onCheckInChange = (value: string) => {
    setCheckIn(value);
    // Keep the stay valid: move check-out along if it is no longer after check-in.
    if (value && checkOut <= value) setCheckOut(addDays(value, 1));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSearch({ city: city.trim(), checkIn, checkOut });
  };

  const tryScenario = (scenarioCity: string) => {
    setCity(scenarioCity);
    onSearch({ city: scenarioCity, checkIn, checkOut });
  };

  const errorProps = (field: keyof SearchQuery) =>
    fieldErrors[field] ? { 'aria-invalid': true, 'aria-describedby': `${field}-error` } : {};

  return (
    <form onSubmit={submit} className="rounded-xl bg-surface shadow-panel">
      <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] sm:gap-3 sm:p-5">
        <Field id="city" label="City" icon={<MapPin size={18} />} error={fieldErrors.city}>
          <Input
            id="city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="e.g. Delhi"
            autoComplete="off"
            required
            minLength={2}
            maxLength={80}
            disabled={loading}
            {...errorProps('city')}
          />
        </Field>
        <Field id="checkIn" label={<>Check-in<span className="sr-only"> date</span></>} icon={<CalendarBlank size={18} />} error={fieldErrors.checkIn}>
          <Input id="checkIn" type="date" value={checkIn} min={today} onChange={(e) => onCheckInChange(e.target.value)} required disabled={loading} {...errorProps('checkIn')} />
        </Field>
        <Field id="checkOut" label={<>Check-out<span className="sr-only"> date</span></>} icon={<CalendarBlank size={18} />} error={fieldErrors.checkOut}>
          <Input
            id="checkOut"
            type="date"
            value={checkOut}
            min={checkIn ? addDays(checkIn, 1) : today}
            onChange={(e) => setCheckOut(e.target.value)}
            required
            disabled={loading}
            {...errorProps('checkOut')}
          />
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line px-4 py-3 sm:px-5">
        <p className="tabular flex min-w-0 basis-full items-center gap-2 text-[13px] text-muted sm:flex-1 sm:basis-auto" aria-live="polite">
          <MoonStars size={15} className="shrink-0 text-subtle" aria-hidden />
          {nights > 0 ? (
            <span className="truncate">
              <span className="font-medium text-ink">{formatNights(nights)}</span>
              <span className="mx-1.5 text-subtle" aria-hidden>
                ·
              </span>
              {formatShortDate(checkIn)} – {formatShortDate(checkOut)}
            </span>
          ) : (
            <span>Check-out must be after check-in.</span>
          )}
        </p>
        <div className="ml-auto flex items-center gap-2">
          <ScenarioPicker disabled={loading} onPick={tryScenario} />
          <Button type="submit" variant="primary" size="lg" disabled={loading} className="min-w-[9.5rem]">
            {loading ? <SpinnerRing className="text-white [&_circle:first-child]:stroke-white/30" /> : <MagnifyingGlass weight="bold" />}
            {loading ? 'Searching…' : 'Search hotels'}
          </Button>
        </div>
      </div>
    </form>
  );
}
