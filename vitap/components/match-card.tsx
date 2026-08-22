'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import {
  PartyPopper,
  MessageCircle,
  RefreshCw,
  X,
  Sparkles,
} from 'lucide-react'

export function MatchCard({
  partnerName,
  onStartChat,
  onNewMatch,
  onEnd,
}: {
  partnerName: string
  onStartChat: () => void
  onNewMatch: () => Promise<void>
  onEnd: () => Promise<void>
}) {
  const [busy, setBusy] = useState<'new' | 'end' | null>(null)

  async function handleNew() {
    setBusy('new')

    try {
      await onNewMatch()
    } finally {
      setBusy(null)
    }
  }

  async function handleEnd() {
    setBusy('end')

    try {
      await onEnd()
    } finally {
      setBusy(null)
    }
  }

  const initial =
    partnerName.trim().charAt(0).toUpperCase() || '?'

  return (
    <motion.div
      initial={{
        opacity: 0,
        scale: 0.92,
        y: 20,
      }}
      animate={{
        opacity: 1,
        scale: 1,
        y: 0,
      }}
      transition={{
        duration: 0.5,
        ease: 'easeOut',
      }}
      className="flex flex-col items-center gap-6 text-center"
    >
      {/* Match icon */}
      <div className="relative flex size-20 items-center justify-center">
        <motion.div
          className="absolute inset-0 rounded-3xl bg-purple-500/20 blur-xl"
          animate={{
            scale: [0.8, 1.2, 0.8],
            opacity: [0.3, 0.7, 0.3],
          }}
          transition={{
            duration: 2,
            repeat: Infinity,
          }}
        />

        <motion.div
          animate={{
            rotate: [0, -5, 5, 0],
            scale: [1, 1.05, 1],
          }}
          transition={{
            duration: 1.8,
            repeat: Infinity,
          }}
          className="relative flex size-16 items-center justify-center rounded-2xl border border-purple-400/30 bg-gradient-to-br from-purple-600 to-cyan-500 text-white shadow-[0_0_30px_rgba(168,85,247,0.35)]"
        >
          <PartyPopper className="size-7" />
        </motion.div>
      </div>

      {/* Heading */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-center gap-2">
          <Sparkles className="size-4 text-cyan-300" />

          <span className="text-xs font-semibold uppercase tracking-[0.25em] text-cyan-300">
            Match Found
          </span>

          <Sparkles className="size-4 text-purple-300" />
        </div>

        <h1 className="text-3xl font-extrabold tracking-tight">
          <span className="bg-gradient-to-r from-purple-400 via-fuchsia-400 to-cyan-400 bg-clip-text text-transparent">
            You found someone!
          </span>
        </h1>
      </div>

      {/* Partner card */}
      <motion.div
        initial={{
          opacity: 0,
          y: 15,
        }}
        animate={{
          opacity: 1,
          y: 0,
        }}
        transition={{
          delay: 0.15,
          duration: 0.4,
        }}
        className="relative w-full overflow-hidden rounded-3xl border border-purple-500/20 bg-white/[0.04] p-8 shadow-[0_0_35px_rgba(168,85,247,0.08)] backdrop-blur-xl"
      >
        <div className="absolute left-0 top-0 h-1 w-full bg-gradient-to-r from-purple-500 via-fuchsia-500 to-cyan-400" />

        <div className="flex flex-col items-center gap-4">
          {/* Avatar */}
          <motion.div
            initial={{
              scale: 0.5,
              opacity: 0,
            }}
            animate={{
              scale: 1,
              opacity: 1,
            }}
            transition={{
              delay: 0.25,
              type: 'spring',
              stiffness: 180,
            }}
            className="relative flex size-24 items-center justify-center rounded-full bg-gradient-to-br from-purple-600 via-fuchsia-500 to-cyan-400 text-4xl font-extrabold text-white shadow-[0_0_35px_rgba(168,85,247,0.35)]"
          >
            <span>{initial}</span>

            <span className="absolute bottom-1 right-1 size-4 rounded-full border-2 border-slate-950 bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.8)]" />
          </motion.div>

          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-white/40">
              You matched with
            </p>

            <p className="text-2xl font-extrabold text-white">
              {partnerName}
            </p>

            <p className="text-sm text-white/50">
              VIT-AP Student
            </p>
          </div>
        </div>
      </motion.div>

      {/* Buttons */}
      <div className="flex w-full flex-col gap-3">
        <Button
          size="lg"
          onClick={onStartChat}
          disabled={!!busy}
          className="group h-14 rounded-2xl border-0 bg-gradient-to-r from-purple-600 via-fuchsia-500 to-cyan-500 text-base font-semibold text-white shadow-[0_0_25px_rgba(168,85,247,0.25)] transition-all duration-300 hover:scale-[1.01] hover:shadow-[0_0_35px_rgba(168,85,247,0.4)]"
        >
          <MessageCircle
            data-icon="inline-start"
            className="transition-transform duration-300 group-hover:scale-110"
          />

          Start Chat
        </Button>

        <div className="flex gap-3">
          <Button
            variant="secondary"
            onClick={handleNew}
            disabled={!!busy}
            className="h-12 flex-1 rounded-2xl border border-purple-500/10 bg-white/[0.05] text-white/70 hover:bg-white/[0.09] hover:text-white"
          >
            <RefreshCw
              data-icon="inline-start"
              className={
                busy === 'new'
                  ? 'animate-spin'
                  : ''
              }
            />

            New Match
          </Button>

          <Button
            variant="ghost"
            onClick={handleEnd}
            disabled={!!busy}
            className="h-12 flex-1 rounded-2xl text-white/40 hover:bg-red-500/10 hover:text-red-300"
          >
            <X data-icon="inline-start" />

            End
          </Button>
        </div>
      </div>
    </motion.div>
  )
}