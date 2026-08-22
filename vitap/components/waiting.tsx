'use client'

import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { WAITING_TIMEOUT_MS } from '@/lib/config'
import { Radar, Users, X } from 'lucide-react'

export function Waiting({
  onMatched,
  onTimeout,
  onCancel,
  onExpired,
}: {
  onMatched: (matchId: string, partnerName: string) => void
  onTimeout: () => void
  onCancel: () => void
  onExpired: () => void
}) {
  const [elapsed, setElapsed] = useState(0)
  const startRef = useRef(Date.now())
  const stoppedRef = useRef(false)

  useEffect(() => {
    stoppedRef.current = false

    const tick = setInterval(() => {
      setElapsed(Date.now() - startRef.current)
    }, 1000)

    async function poll() {
      if (stoppedRef.current) return

      try {
        const res = await fetch('/api/match', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            action: 'status',
          }),
        })

        const data = await res.json()

        if (stoppedRef.current) return

        if (res.status === 401 || data.status === 'expired') {
          stoppedRef.current = true
          onExpired()
          return
        }

        if (data.status === 'matched' && data.match) {
          stoppedRef.current = true

          onMatched(
            data.match.matchId,
            data.match.partnerName,
          )

          return
        }
      } catch {
        // Keep polling after temporary network errors.
      }

      if (
        Date.now() - startRef.current >=
        WAITING_TIMEOUT_MS
      ) {
        stoppedRef.current = true
        onTimeout()
        return
      }

      if (!stoppedRef.current) {
        timeout = setTimeout(poll, 2500)
      }
    }

    let timeout = setTimeout(poll, 1200)

    return () => {
      stoppedRef.current = true
      clearInterval(tick)
      clearTimeout(timeout)
    }
  }, [onExpired, onMatched, onTimeout])

  const seconds = Math.floor(elapsed / 1000)
  const minutes = String(
    Math.floor(seconds / 60),
  ).padStart(2, '0')

  const remaining = String(
    seconds % 60,
  ).padStart(2, '0')

  return (
    <motion.div
      initial={{
        opacity: 0,
        y: 20,
      }}
      animate={{
        opacity: 1,
        y: 0,
      }}
      transition={{
        duration: 0.4,
      }}
      className="flex flex-col items-center gap-7 text-center"
    >
      <div className="relative flex size-44 items-center justify-center">

        <motion.div
          className="absolute size-36 rounded-full border border-purple-500/30"
          animate={{
            scale: [0.7, 1.2],
            opacity: [0.7, 0],
          }}
          transition={{
            duration: 2,
            repeat: Infinity,
          }}
        />

        <motion.div
          className="absolute size-28 rounded-full border border-cyan-400/30"
          animate={{
            scale: [0.7, 1.3],
            opacity: [0.6, 0],
          }}
          transition={{
            duration: 2,
            delay: 0.7,
            repeat: Infinity,
          }}
        />

        <div className="absolute size-24 rounded-full border border-purple-400/20" />

        <div className="absolute size-16 rounded-full border border-cyan-400/20" />

        <motion.div
          className="absolute size-36 rounded-full"
          animate={{
            rotate: 360,
          }}
          transition={{
            duration: 3,
            repeat: Infinity,
            ease: 'linear',
          }}
        >
          <div className="absolute left-1/2 top-0 h-1/2 w-px bg-cyan-300" />
        </motion.div>

        <motion.div
          className="relative z-10 flex size-20 flex-col items-center justify-center rounded-full bg-gradient-to-br from-purple-600 to-cyan-500 text-white"
          animate={{
            scale: [1, 1.08, 1],
          }}
          transition={{
            duration: 1.5,
            repeat: Infinity,
          }}
        >
          <Radar className="mb-1 size-5" />

          <span className="font-mono text-sm font-bold">
            {minutes}:{remaining}
          </span>
        </motion.div>

        <motion.div
          className="absolute left-2 top-10 flex size-8 items-center justify-center rounded-full bg-purple-500/20 text-purple-300"
          animate={{
            y: [0, -8, 0],
            opacity: [0.4, 1, 0.4],
          }}
          transition={{
            duration: 2,
            repeat: Infinity,
          }}
        >
          <Users className="size-4" />
        </motion.div>

        <motion.div
          className="absolute bottom-5 right-2 flex size-8 items-center justify-center rounded-full bg-cyan-500/20 text-cyan-300"
          animate={{
            y: [0, 8, 0],
            opacity: [0.4, 1, 0.4],
          }}
          transition={{
            duration: 2.3,
            repeat: Infinity,
          }}
        >
          <Users className="size-4" />
        </motion.div>
      </div>

      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">
          <span className="bg-gradient-to-r from-purple-400 via-fuchsia-400 to-cyan-400 bg-clip-text text-transparent">
            Searching...
          </span>
        </h1>

        <p className="text-sm leading-relaxed text-white/60">
          Finding another student near VIT-AP.
          <br />
          Keep this screen open and we&apos;ll connect you
          when someone is available.
        </p>
      </div>

      <div className="flex items-center gap-2 rounded-full border border-purple-500/20 bg-white/[0.03] px-4 py-2 text-xs text-white/50">
        <motion.span
          className="size-2 rounded-full bg-cyan-400"
          animate={{
            opacity: [0.3, 1, 0.3],
          }}
          transition={{
            duration: 1.5,
            repeat: Infinity,
          }}
        />

        Looking for a nearby match
      </div>

      <Button
        variant="ghost"
        onClick={onCancel}
        className="h-12 w-full rounded-2xl border border-white/5 text-white/50 hover:bg-white/[0.05] hover:text-white"
      >
        <X className="size-4" />
        Cancel search
      </Button>
    </motion.div>
  )
}