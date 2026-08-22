'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Brand } from '@/components/brand'
import { ThemeToggle } from '@/components/theme-toggle'

export function StepShell({ children }: { children: ReactNode }) {
  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-[#050510] text-white">
      
      {/* Background glow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <motion.div
          className="absolute -left-32 -top-32 h-72 w-72 rounded-full bg-purple-600/20 blur-3xl"
          animate={{
            x: [0, 30, 0],
            y: [0, 20, 0],
          }}
          transition={{
            duration: 8,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />

        <motion.div
          className="absolute -bottom-32 -right-32 h-80 w-80 rounded-full bg-cyan-500/15 blur-3xl"
          animate={{
            x: [0, -30, 0],
            y: [0, -20, 0],
          }}
          transition={{
            duration: 10,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />

        {/* Neon grid */}
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage: `
              linear-gradient(
                rgba(168, 85, 247, 0.04) 1px,
                transparent 1px
              ),
              linear-gradient(
                90deg,
                rgba(6, 182, 212, 0.04) 1px,
                transparent 1px
              )
            `,
            backgroundSize: '40px 40px',
          }}
        />
      </div>

      {/* Header */}
      <header className="relative z-10 mx-auto flex w-full max-w-md items-center justify-between px-5 py-5">
        <Link
          href="/"
          aria-label="VIT-AP Connect home"
          className="transition-transform duration-200 hover:scale-[1.03]"
        >
          <Brand />
        </Link>

        <div className="rounded-xl border border-purple-500/20 bg-white/5 p-1 backdrop-blur-xl">
          <ThemeToggle />
        </div>
      </header>

      {/* Main content */}
      <motion.div
        initial={{
          opacity: 0,
          y: 18,
        }}
        animate={{
          opacity: 1,
          y: 0,
        }}
        transition={{
          duration: 0.45,
          ease: 'easeOut',
        }}
        className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 pb-10"
      >
        {children}
      </motion.div>
    </main>
  )
}