import { forwardRef, ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'
import { Loader2 } from 'lucide-react'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success'
  size?: 'sm' | 'md' | 'lg' | 'xl'
  loading?: boolean
  fullWidth?: boolean
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading, fullWidth, children, disabled, ...props }, ref) => {
    const base = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-full font-semibold transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-dark)] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100'

    // Orange fills carry dark ink: white on this orange fails contrast.
    const variants = {
      primary: 'bg-[var(--brand)] text-[var(--brand-ink)] hover:bg-[var(--brand-hover)]',
      secondary: 'bg-[var(--forest)] text-[var(--forest-ink)] hover:bg-[var(--forest-2)]',
      outline: 'border border-[var(--line-strong)] bg-[var(--bg-card)] text-[var(--ink-950)] hover:bg-[var(--bg-muted)]',
      ghost: 'text-[var(--ink-800)] hover:bg-[var(--bg-muted)]',
      danger: 'bg-[var(--danger)] text-white hover:bg-[#912018]',
      success: 'bg-[var(--success)] text-white hover:bg-[#186440]',
    }

    const sizes = {
      sm: 'px-4 py-2 text-sm',
      md: 'px-5 py-2.5 text-sm',
      lg: 'px-6 py-3 text-base',
      xl: 'px-8 py-4 text-lg',
    }

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(base, variants[variant], sizes[size], fullWidth && 'w-full', className)}
        {...props}
      >
        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
        {children}
      </button>
    )
  }
)

Button.displayName = 'Button'
export { Button }
