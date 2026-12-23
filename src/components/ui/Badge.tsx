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
    default:  'border border-[var(--line)] bg-white/80 text-[var(--ink-800)]',
    success:  'border border-[rgba(28,138,121,0.16)] bg-[rgba(215,238,232,0.9)] text-[#14695d]',
    warning:  'border border-[rgba(216,109,56,0.18)] bg-[rgba(247,223,202,0.94)] text-[var(--brand-dark)]',
    danger:   'border border-[rgba(191,68,45,0.16)] bg-[rgba(252,228,223,0.9)] text-[#bf442d]',
    info:     'border border-[rgba(49,111,156,0.16)] bg-[rgba(224,237,247,0.92)] text-[#2e6385]',
    purple:   'border border-[rgba(169,118,78,0.16)] bg-[rgba(248,232,205,0.95)] text-[#8a5628]',
    pink:     'border border-[rgba(184,78,115,0.16)] bg-[rgba(252,230,238,0.92)] text-[#b84e73]',
  }

  const sizes = {
    sm: 'px-2.5 py-0.5 text-[0.6875rem]',
    md: 'px-3 py-1 text-[0.8125rem]',
  }

  return (
    <span className={cn(
      'inline-flex items-center gap-1 rounded-md font-medium',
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
  return <Badge className="border-transparent bg-[var(--ink-950)] text-white">À la une</Badge>
}
