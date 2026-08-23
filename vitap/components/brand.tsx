import { MapPin } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Brand({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <span className="brand-mark flex size-8 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <MapPin className="size-4" aria-hidden="true" />
      </span>
      <span className="brand-wordmark text-lg font-extrabold tracking-tight">
        <span className="brand-vit">VIT-AP</span>{' '}
        <span className="brand-connect">Connect</span>
      </span>
    </div>
  )
}
