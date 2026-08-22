'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { PartyPopper, MessageCircle, RefreshCw, X } from 'lucide-react'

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

  const initial = partnerName.trim().charAt(0).toUpperCase() || '?'

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
        <PartyPopper className="size-7" aria-hidden="true" />
      </span>

      <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
        You found someone!
      </h1>

      <div className="flex w-full flex-col items-center gap-4 rounded-3xl border border-border bg-card p-8 shadow-lg shadow-primary/5">
        <span className="flex size-20 items-center justify-center rounded-full bg-primary text-3xl font-extrabold text-primary-foreground">
          {initial}
        </span>
        <div className="flex flex-col gap-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            You matched with
          </p>
          <p className="text-2xl font-extrabold text-foreground">{partnerName}</p>
          <p className="text-sm text-muted-foreground">VIT-AP Student</p>
        </div>
      </div>

      <div className="flex w-full flex-col gap-3">
        <Button
          size="lg"
          onClick={onStartChat}
          disabled={!!busy}
          className="h-14 rounded-2xl text-base font-semibold"
        >
          <MessageCircle data-icon="inline-start" />
          Start Chat
        </Button>
        <div className="flex gap-3">
          <Button
            variant="secondary"
            onClick={handleNew}
            disabled={!!busy}
            className="h-12 flex-1 rounded-2xl"
          >
            <RefreshCw data-icon="inline-start" className={busy === 'new' ? 'animate-spin' : ''} />
            New Match
          </Button>
          <Button
            variant="ghost"
            onClick={handleEnd}
            disabled={!!busy}
            className="h-12 flex-1 rounded-2xl text-muted-foreground"
          >
            <X data-icon="inline-start" />
            End
          </Button>
        </div>
      </div>
    </div>
  )
}
