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
    const base = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-dark)] disabled:opacity-50 disabled:cursor-not-allowed'

    const variants = {
      primary: 'bg-[var(--brand)] text-white hover:bg-[var(--brand-dark)]',
      secondary: 'bg-[var(--ink-950)] text-white hover:bg-[var(--ink-800)]',
      outline: 'border border-[rgba(117,88,59,0.18)] bg-white/80 text-[var(--ink-950)] hover:bg-white focus:ring-[var(--brand)]',
      ghost: 'text-[var(--ink-800)] hover:bg-white/80 focus:ring-[rgba(117,88,59,0.22)]',
      danger: 'bg-[#b33f30] text-white hover:bg-[#932e23]',
      success: 'bg-[#17665f] text-white hover:bg-[#155f58]',
    }

    const sizes = {
      sm: 'px-3.5 py-2 text-sm',
      md: 'px-4 py-2.5 text-sm',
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
