import { Compass } from 'lucide-react'
import { cn } from '@/lib/utils'

/** EventDZ wordmark: orange compass and the name in the display weight. */
export function Logo({ tone = 'dark', className }: { tone?: 'dark' | 'light'; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <Compass className="h-6 w-6 shrink-0 text-[var(--brand)]" strokeWidth={2} aria-hidden="true" />
      <span className={cn('font-display text-[1.375rem] leading-none tracking-[-0.04em]', tone === 'light' ? 'text-white' : 'text-[var(--ink-950)]')}>
        EventDZ
      </span>
    </span>
  )
}
