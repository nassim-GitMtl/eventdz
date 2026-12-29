import { cn } from '@/lib/utils'
import { CheckCircle } from 'lucide-react'

interface BadgeProps {
  children: React.ReactNode
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'pink'
  size?: 'sm' | 'md'
  className?: string
}

export function Badge({ children, variant = 'default', size = 'sm', className }: BadgeProps) {
  const variants = {
    default:  'bg-[var(--bg-muted)] text-[var(--ink-800)]',
    success:  'bg-[var(--success-soft)] text-[var(--success)]',
    warning:  'bg-[var(--warning-soft)] text-[var(--warning)]',
    danger:   'bg-[var(--danger-soft)] text-[var(--danger)]',
    info:     'bg-[#e4eef6] text-[#2e5f80]',
    purple:   'bg-[var(--brand-light)] text-[var(--brand-dark)]',
    pink:     'bg-[#fbe7ee] text-[#a3405f]',
  }

  const sizes = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-2.5 py-1 text-[0.8125rem]',
  }

  return (
    <span className={cn(
      'inline-flex items-center gap-1 rounded-lg font-semibold',
      variants[variant],
      sizes[size],
      className
    )}>
      {children}
    </span>
  )
}

export function VerifiedBadge({ size = 'sm' }: { size?: 'sm' | 'md' }) {
  return (
    <Badge variant="success" size={size}>
      <CheckCircle className="h-2.5 w-2.5" strokeWidth={2.5} />
      Vérifié
    </Badge>
  )
}

export function WomenOnlyBadge() {
  return <Badge>Femmes</Badge>
}

export function FamilyBadge() {
  return <Badge>Famille</Badge>
}

export function FreeBadge() {
  return <Badge variant="success">Gratuit</Badge>
}

export function AlmostFullBadge() {
  return <Badge variant="warning">Presque complet</Badge>
}

export function FeaturedBadge() {
  return <Badge className="bg-[var(--forest)] text-[var(--forest-ink)]">À la une</Badge>
}
