import { cn } from '@/lib/utils'

interface BadgeProps {
  children: React.ReactNode
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'pink'
  size?: 'sm' | 'md'
  className?: string
}

export function Badge({ children, variant = 'default', size = 'sm', className }: BadgeProps) {
  const variants = {
    default: 'border border-[rgba(117,88,59,0.12)] bg-[rgba(255,255,255,0.76)] text-[var(--ink-800)]',
    success: 'border border-[rgba(28,138,121,0.14)] bg-[rgba(215,238,232,0.88)] text-[#14695d]',
    warning: 'border border-[rgba(216,109,56,0.16)] bg-[rgba(247,223,202,0.92)] text-[#b95526]',
    danger: 'border border-[rgba(216,89,63,0.16)] bg-[rgba(252,228,223,0.9)] text-[#bf442d]',
    info: 'border border-[rgba(49,111,156,0.16)] bg-[rgba(224,237,247,0.92)] text-[#2e6385]',
    purple: 'border border-[rgba(169,118,78,0.16)] bg-[rgba(248,232,205,0.94)] text-[#8a5628]',
    pink: 'border border-[rgba(217,93,130,0.16)] bg-[rgba(252,230,238,0.92)] text-[#b84e73]',
  }

  const sizes = {
    sm: 'px-2.5 py-1 text-[11px]',
    md: 'px-3 py-1.5 text-sm',
  }

  return (
    <span className={cn(
      'inline-flex items-center gap-1 rounded-full font-semibold tracking-[-0.01em]',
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
      ✓ Vérifié
    </Badge>
  )
}

export function WomenOnlyBadge() {
  return <Badge variant="pink">👩 Femmes</Badge>
}

export function FamilyBadge() {
  return <Badge variant="info">👨‍👩‍👧 Famille</Badge>
}

export function FreeBadge() {
  return <Badge variant="success">🎟 Gratuit</Badge>
}

export function AlmostFullBadge() {
  return <Badge variant="warning">⚡ Presque complet</Badge>
}

export function FeaturedBadge() {
  return <Badge variant="purple">⭐ À la une</Badge>
}
