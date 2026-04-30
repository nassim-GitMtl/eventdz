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
    const base = 'inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-[-0.01em] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[var(--bg-app)] disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]'

    const variants = {
      primary: 'bg-[linear-gradient(135deg,var(--brand),#ea9258)] text-white shadow-[0_14px_28px_rgba(216,109,56,0.18)] hover:-translate-y-0.5 hover:shadow-[0_18px_36px_rgba(216,109,56,0.24)] focus:ring-[var(--brand)]',
      secondary: 'bg-[linear-gradient(135deg,#17665f,#249183)] text-white shadow-[0_14px_28px_rgba(27,123,115,0.16)] hover:-translate-y-0.5 hover:shadow-[0_18px_34px_rgba(27,123,115,0.22)] focus:ring-[var(--accent)]',
      outline: 'border border-[rgba(117,88,59,0.18)] bg-white/80 text-[var(--ink-950)] hover:bg-white focus:ring-[var(--brand)]',
      ghost: 'text-[var(--ink-800)] hover:bg-white/80 focus:ring-[rgba(117,88,59,0.22)]',
      danger: 'bg-[linear-gradient(135deg,#d8593f,#ea7c61)] text-white shadow-[0_14px_28px_rgba(216,89,63,0.18)] hover:-translate-y-0.5 focus:ring-[#d8593f]',
      success: 'bg-[linear-gradient(135deg,#1c8a79,#3ca995)] text-white shadow-[0_14px_28px_rgba(28,138,121,0.18)] hover:-translate-y-0.5 focus:ring-[#1c8a79]',
    }

    const sizes = {
      sm: 'px-3.5 py-2 text-sm',
      md: 'px-4.5 py-2.5 text-sm',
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
