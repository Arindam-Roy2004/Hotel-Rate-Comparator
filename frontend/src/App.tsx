import { AppShell } from '@/components/site/app-shell';
import { ErrorBoundary } from '@/components/site/error-boundary';
import { HotelSearchPage } from '@/features/hotel-search/hotel-search-page';
import { ThemeProvider } from '@/hooks/use-theme';

export function App() {
  return (
    <ThemeProvider>
      <ErrorBoundary>
        <AppShell>
          <HotelSearchPage />
        </AppShell>
      </ErrorBoundary>
    </ThemeProvider>
  );
}
