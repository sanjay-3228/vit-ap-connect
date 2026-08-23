
'use client'

import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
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
  // Keep the client search window independent of Vercel environment variables.
  // The server also enforces a 5-minute minimum, so a stale/small env value
  // cannot make the UI exit the waiting screen after a few seconds.
  const CLIENT_WAITING_TIMEOUT_MS = 5 * 60 * 1000

  const [elapsed, setElapsed] = useState(0)
  const startRef = useRef(Date.now())
  const stoppedRef = useRef(false)

  useEffect(() => {
    stoppedRef.current = false
    startRef.current = Date.now()
    setElapsed(0)

    const tick = window.setInterval(() => {
      setElapsed(Date.now() - startRef.current)
    }, 1000)

    let timeout: number | undefined

    const poll = async () => {
      if (stoppedRef.current) return

      try {
        const res = await fetch('/api/match', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'status' }),
          cache: 'no-store',
        })

        const text = await res.text()
        let data: {
          status?: string
          match?: { matchId?: string; partnerName?: string }
        } = {}

        if (text.trim()) {
          try {
            data = JSON.parse(text)
          } catch {
            // Keep polling through a transient malformed response.
          }
        }

        if (stoppedRef.current) return

        if (res.status === 401 || data.status === 'expired') {
          stoppedRef.current = true
          onExpired()
          return
        }

        if (data.status === 'matched' && data.match?.matchId && data.match.partnerName) {
          stoppedRef.current = true
          onMatched(data.match.matchId, data.match.partnerName)
          return
        }
      } catch {
        // Keep polling through temporary network failures.
      }

      if (Date.now() - startRef.current >= CLIENT_WAITING_TIMEOUT_MS) {
        stoppedRef.current = true
        onTimeout()
        return
      }

      if (!stoppedRef.current) timeout = window.setTimeout(poll, 2500)
    }

    timeout = window.setTimeout(poll, 900)

    return () => {
      stoppedRef.current = true
      window.clearInterval(tick)
      if (timeout !== undefined) window.clearTimeout(timeout)
    }
  }, [onExpired, onMatched, onTimeout])

  const seconds = Math.floor(elapsed / 1000)
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0')
  const remaining = String(seconds % 60).padStart(2, '0')

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="flex flex-col items-center gap-7 text-center">
      <div className="relative flex size-48 items-center justify-center">
        <motion.div className="absolute size-40 rounded-full border border-violet-500/25" animate={{ scale: [0.7, 1.25], opacity: [0.7, 0] }} transition={{ duration: 2.1, repeat: Infinity, ease: 'easeOut' }} />
        <motion.div className="absolute size-32 rounded-full border border-sky-400/30" animate={{ scale: [0.7, 1.3], opacity: [0.6, 0] }} transition={{ duration: 2.1, delay: 0.7, repeat: Infinity, ease: 'easeOut' }} />
        <div className="absolute size-24 rounded-full border border-violet-400/20" />
        <div className="absolute size-16 rounded-full border border-sky-400/20" />

        <motion.div className="absolute size-40 rounded-full" animate={{ rotate: 360 }} transition={{ duration: 3.2, repeat: Infinity, ease: 'linear' }}>
          <div className="absolute left-1/2 top-0 h-1/2 w-px bg-gradient-to-b from-sky-400 to-transparent shadow-[0_0_8px_rgba(56,189,248,0.7)]" />
        </motion.div>

        <motion.div className="relative z-10 flex size-24 flex-col items-center justify-center rounded-full bg-gradient-to-br from-violet-600 via-blue-500 to-sky-400 text-white shadow-[0_0_35px_rgba(124,58,237,0.3)]" animate={{ scale: [1, 1.06, 1] }} transition={{ duration: 1.5, repeat: Infinity }}>
          <Radar className="mb-1 size-6" />
          <span className="font-mono text-sm font-bold">{minutes}:{remaining}</span>
        </motion.div>

        <motion.div className="absolute left-0 top-10 flex size-9 items-center justify-center rounded-full border border-violet-500/20 bg-violet-500/10 text-violet-500 dark:text-violet-300" animate={{ y: [0, -8, 0], opacity: [0.4, 1, 0.4] }} transition={{ duration: 2, repeat: Infinity }}><Users className="size-4" /></motion.div>
        <motion.div className="absolute bottom-5 right-0 flex size-9 items-center justify-center rounded-full border border-sky-500/20 bg-sky-500/10 text-sky-500 dark:text-sky-300" animate={{ y: [0, 8, 0], opacity: [0.4, 1, 0.4] }} transition={{ duration: 2.3, repeat: Infinity }}><Users className="size-4" /></motion.div>
      </div>

      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight"><span className="bg-gradient-to-r from-violet-600 via-blue-500 to-sky-400 bg-clip-text text-transparent dark:from-violet-400 dark:via-blue-400 dark:to-sky-300">Finding your match...</span></h1>
        <p className="text-sm leading-relaxed text-muted-foreground">Scanning the VIT-AP campus pool.<br />We&apos;ll connect you as soon as another student is available.</p>
      </div>

      <div className="flex items-center gap-2 rounded-full border border-violet-500/15 bg-card/70 px-4 py-2 text-xs text-muted-foreground shadow-[0_0_25px_rgba(124,58,237,0.06)] backdrop-blur-xl">
        <motion.span className="size-2 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)]" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1.5, repeat: Infinity }} />
        Looking for a nearby match
      </div>

      <Button variant="ghost" onClick={onCancel} className="h-12 w-full rounded-2xl border border-border bg-card/40 text-muted-foreground hover:bg-secondary hover:text-foreground">
        <X className="size-4" />
        Cancel search
      </Button>
    </motion.div>
  )
}
