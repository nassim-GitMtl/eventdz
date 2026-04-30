import { Button } from './Button'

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
  return (
    <div className="surface-panel flex flex-col items-center justify-center rounded-[28px] border border-dashed border-[rgba(117,88,59,0.18)] px-6 py-14 text-center">
      <span className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[rgba(255,255,255,0.88)] text-3xl shadow-[0_12px_24px_rgba(69,49,27,0.08)]">{icon}</span>
      <h3 className="font-display text-3xl text-[var(--ink-950)]">{title}</h3>
      {description && <p className="mt-3 max-w-sm text-sm leading-7 text-[var(--ink-700)]">{description}</p>}
      {action && (
        <Button className="mt-7" onClick={action.onClick}>{action.label}</Button>
      )}
    </div>
  )
}
