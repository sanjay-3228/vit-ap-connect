'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { WAITING_TIMEOUT_MS } from '@/lib/config'

/**
 * Waiting pool screen. Polls /api/match?status until matched or timed out.
 */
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
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'status' }),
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
          onMatched(data.match.matchId, data.match.partnerName)
          return
        }
      } catch {
        // network hiccup: keep trying until timeout
      }

      if (Date.now() - startRef.current >= WAITING_TIMEOUT_MS) {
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const seconds = Math.floor(elapsed / 1000)
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0')
  const ss = String(seconds % 60).padStart(2, '0')

  return (
    <div className="flex flex-col items-center gap-8 text-center">
      <div className="relative flex size-28 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
        <span className="absolute inset-3 animate-pulse rounded-full bg-primary/15" />
        <span className="relative flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
          <span className="font-mono text-sm">{mm}:{ss}</span>
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
          Searching&hellip;
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Finding another student near VIT-AP. Keep this screen open &mdash; we&apos;ll
          connect you the moment someone&apos;s available.
        </p>
      </div>

      <Button
        variant="ghost"
        onClick={onCancel}
        className="h-12 w-full rounded-2xl"
      >
        Cancel
      </Button>
    </div>
  )
}
