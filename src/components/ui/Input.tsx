import { forwardRef, InputHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
}

const baseInput = [
  'w-full rounded-[18px]',
  'border border-[var(--line)]',
  'bg-white/90 px-4 py-3 text-sm',
  'text-[var(--ink-950)] placeholder:text-[var(--ink-500)]',
  'focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/40 focus:border-[var(--brand)]',
  'disabled:bg-[var(--bg-muted)] disabled:text-[var(--ink-500)] disabled:cursor-not-allowed',
  'transition-all duration-200',
].join(' ')

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, hint, leftIcon, rightIcon, ...props }, ref) => {
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label className="text-sm font-semibold text-[var(--ink-800)]">
            {label}
            {props.required && <span className="text-[#bf442d] ml-1">*</span>}
          </label>
        )}
        <div className="relative">
          {leftIcon && (
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ink-500)]">{leftIcon}</div>
          )}
          <input
            ref={ref}
            className={cn(
              baseInput,
              error && 'border-[#bf442d] focus:ring-[#bf442d]/30 focus:border-[#bf442d]',
              leftIcon && 'pl-11',
              rightIcon && 'pr-11',
              className
            )}
            {...props}
          />
          {rightIcon && (
            <div className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--ink-500)]">{rightIcon}</div>
          )}
        </div>
        {error && <p className="text-xs font-medium text-[#bf442d]">{error}</p>}
        {hint && !error && <p className="text-xs text-[var(--ink-700)]">{hint}</p>}
      </div>
    )
  }
)
Input.displayName = 'Input'

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
  hint?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, hint, ...props }, ref) => {
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label className="text-sm font-semibold text-[var(--ink-800)]">
            {label}
            {props.required && <span className="text-[#bf442d] ml-1">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          className={cn(
            'w-full rounded-[18px] border border-[var(--line)] bg-white/90 px-4 py-3 text-sm',
            'text-[var(--ink-950)] placeholder:text-[var(--ink-500)] resize-y min-h-[100px]',
            'focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/40 focus:border-[var(--brand)]',
            'disabled:bg-[var(--bg-muted)] disabled:text-[var(--ink-500)] disabled:cursor-not-allowed',
            'transition-all duration-200',
            error && 'border-[#bf442d] focus:ring-[#bf442d]/30 focus:border-[#bf442d]',
            className
          )}
          {...props}
        />
        {error && <p className="text-xs font-medium text-[#bf442d]">{error}</p>}
        {hint && !error && <p className="text-xs text-[var(--ink-700)]">{hint}</p>}
      </div>
    )
  }
)
Textarea.displayName = 'Textarea'

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  error?: string
  hint?: string
  options: { value: string | number; label: string }[]
  placeholder?: string
}

export function Select({ label, error, hint, options, placeholder, className, ...props }: SelectProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label className="text-sm font-semibold text-[var(--ink-800)]">
          {label}
          {props.required && <span className="text-[#bf442d] ml-1">*</span>}
        </label>
      )}
      <select
        className={cn(
          'w-full rounded-[18px] border border-[var(--line)] bg-white/90 px-4 py-3 text-sm',
          'text-[var(--ink-950)]',
          'focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/40 focus:border-[var(--brand)]',
          'disabled:bg-[var(--bg-muted)] disabled:cursor-not-allowed',
          'transition-all duration-200',
          error && 'border-[#bf442d] focus:ring-[#bf442d]/30 focus:border-[#bf442d]',
          className
        )}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map(opt => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      {error && <p className="text-xs font-medium text-[#bf442d]">{error}</p>}
      {hint && !error && <p className="text-xs text-[var(--ink-700)]">{hint}</p>}
    </div>
  )
}
