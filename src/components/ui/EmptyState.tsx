import { Button } from './Button'
import { Search, CalendarDays, Heart, MessageSquare, Bell, Star, Inbox } from 'lucide-react'

interface EmptyStateProps {
  icon?: string
  title: string
  description?: string
  action?: {
    label: string
    onClick: () => void
  }
}

export function EmptyState({ icon = '🔍', title, description, action }: EmptyStateProps) {
  const Icon = icon.includes('💬') ? MessageSquare : icon.includes('🔔') ? Bell : icon.includes('❤️') ? Heart : icon.includes('⭐') ? Star : icon.includes('📅') || icon.includes('🎉') ? CalendarDays : icon.includes('🔍') ? Search : Inbox
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-2xl)] border border-[var(--line)] bg-[var(--bg-card)] px-6 py-12 text-center">
      <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--brand-light)] text-[var(--brand-dark)]">
        <Icon className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
      </span>
      <h3 className="font-display text-[1.5rem] leading-tight text-[var(--ink-950)]">{title}</h3>
      {description && (
        <p className="mt-3 max-w-[22rem] text-[0.875rem] leading-[1.7] text-[var(--ink-700)]">
          {description}
        </p>
      )}
      {action && (
        <Button className="mt-6" onClick={action.onClick} variant="outline">
          {action.label}
        </Button>
      )}
    </div>
  )
}
