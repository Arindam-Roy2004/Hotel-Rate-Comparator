import { Moon, Sun } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/utils';

export function ThemeToggle({ className }: { className?: string }) {
  const { resolved, setPreference } = useTheme();
  const next = resolved === 'dark' ? 'light' : 'dark';
  return (
    <Button variant="ghost" size="sm" onClick={() => setPreference(next)} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`} className={cn('size-8 px-0', className)}>
      {resolved === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
    </Button>
  );
}
