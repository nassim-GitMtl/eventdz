import Image from 'next/image'
import { cn, getAvatarInitials } from '@/lib/utils'

interface AvatarProps {
  src?: string | null
  name: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

const sizes = {
  xs: 'w-6 h-6 text-xs',
  sm: 'w-8 h-8 text-sm',
  md: 'w-10 h-10 text-base',
  lg: 'w-14 h-14 text-lg',
  xl: 'w-20 h-20 text-2xl',
}

const pixelSizes = { xs: 24, sm: 32, md: 40, lg: 56, xl: 80 }

export function Avatar({ src, name, size = 'md', className }: AvatarProps) {
  const initials = getAvatarInitials(name)
  const px = pixelSizes[size]

  if (src) {
    return (
      <div className={cn('relative rounded-full overflow-hidden flex-shrink-0', sizes[size], className)}>
        <Image src={src} alt={name} width={px} height={px} className="object-cover w-full h-full" />
      </div>
    )
  }

  return (
    <div className={cn(
      'rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center text-white font-semibold flex-shrink-0',
      sizes[size],
      className
    )}>
      {initials}
    </div>
  )
}
