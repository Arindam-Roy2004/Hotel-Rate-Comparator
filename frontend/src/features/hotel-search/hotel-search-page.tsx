import { BorderBeam } from 'border-beam';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { searchHotels, type SearchHotels } from './api';
import { SearchForm } from './components/search-form';
import { SearchOutcome } from './components/search-outcome';
import { useHotelSearch } from './use-hotel-search';

type Props = {
  /** The search call; tests pass a fake. */
  search?: SearchHotels;
};

export function HotelSearchPage({ search = searchHotels }: Props) {
  const { state, submit, cancel, retry, dismiss } = useHotelSearch(search);
  const reducedMotion = useReducedMotion();

  return (
    <>
      <section className="flex flex-col items-center pt-16 pb-10 text-center sm:pt-20 sm:pb-12">
        {/* Border Beam's "line" type: a glow travelling along the badge's bottom edge. */}
        <BorderBeam size="line" theme="dark" active={!reducedMotion} style={{ width: 'fit-content' }}>
          <p className="rounded-full bg-white/[0.08] px-3.5 py-1.5 text-[13px] font-medium text-white/85 ring-1 ring-white/15 ring-inset">
            Built by Arindam
          </p>
        </BorderBeam>
        <h1 className="mt-6 text-[40px] leading-[1.08] font-semibold tracking-[-0.03em] text-balance text-white sm:text-[56px]">
          Find the best hotel rate
          <span className="block text-[#93acf3]">from every supplier.</span>
        </h1>
      </section>

      <div className="space-y-5">
        <SearchForm loading={state.status === 'loading'} fieldErrors={state.status === 'error' ? state.fieldErrors : {}} onSearch={submit} />
        <SearchOutcome state={state} onCancel={cancel} onRetry={retry} onDismiss={dismiss} />
      </div>
    </>
  );
}
