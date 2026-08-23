import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

/**
 * Polished, reusable screen for error / empty / info states.
 */
export function StateScreen({
  icon: Icon,
  title,
  description,
  tone = 'neutral',
  children,
}: {
  icon: LucideIcon
  title: string
  description: string
  tone?: 'neutral' | 'primary' | 'destructive'
  children?: ReactNode
}) {
  const toneClass =
    tone === 'destructive'
      ? 'bg-destructive/10 text-destructive'
      : tone === 'primary'
        ? 'bg-primary text-primary-foreground'
        : 'bg-secondary text-primary'

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <span className={`flex size-16 items-center justify-center rounded-3xl ${toneClass}`}>
        <Icon className="size-8" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground text-balance">
          {title}
        </h1>
        <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      {children && <div className="flex w-full flex-col gap-3">{children}</div>}
    </div>
  )
}
