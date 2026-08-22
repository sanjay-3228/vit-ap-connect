import Link from 'next/link'
import type { ReactNode } from 'react'
import { Brand } from '@/components/brand'
import { ThemeToggle } from '@/components/theme-toggle'

/**
 * Centered, mobile-first shell used for every step in the matching flow.
 */
export function StepShell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col bg-background">
      <header className="mx-auto flex w-full max-w-md items-center justify-between px-5 py-5">
        <Link href="/" aria-label="VIT-AP Connect home">
          <Brand />
        </Link>
        <ThemeToggle />
      </header>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 pb-10">
        {children}
      </div>
    </main>
  )
}
