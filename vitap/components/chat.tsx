'use client'

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { MAX_MESSAGE_LENGTH } from '@/lib/config'
import { toast } from 'sonner'
import { ThemeToggle } from '@/components/theme-toggle'
import { Send, Flag, Ban, LogOut, ChevronLeft } from 'lucide-react'

type ChatMessage = {
  id: string
  message: string
  createdAt: string
  mine: boolean
}

function timeLabel(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

export function Chat({
  matchId,
  partnerName,
  onEnded,
  onBack,
}: {
  matchId: string
  partnerName: string
  onEnded: () => void
  onBack: () => void
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const seenIds = useRef<Set<string>>(new Set())

  const appendUnique = useCallback((msg: ChatMessage) => {
    if (seenIds.current.has(msg.id)) return
    seenIds.current.add(msg.id)
    setMessages((prev) => [...prev, msg])
  }, [])

  // Load existing history (authorized + privacy-safe via the API).
  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const res = await fetch(`/api/message?matchId=${matchId}`)
        const data = await res.json()
        if (!active) return
        if (Array.isArray(data.messages)) {
          for (const m of data.messages as ChatMessage[]) {
            seenIds.current.add(m.id)
          }
          setMessages(data.messages)
        }
      } catch {
        /* ignore */
      }
    })()
    return () => {
      active = false
    }
  }, [matchId])

  // Poll through the authorized server API. We intentionally do not expose
  // Supabase Realtime/database rows to the browser, so only the two matched
  // participants can receive chat content.
  useEffect(() => {
    let active = true

    const poll = async () => {
      try {
        const res = await fetch(`/api/message?matchId=${matchId}`, { cache: 'no-store' })
        const data = await res.json()
        if (!active) return
        if (res.status === 401 || res.status === 403 || res.status === 409) {
          onEnded()
          return
        }
        if (Array.isArray(data.messages)) {
          setMessages((prev) => {
            const merged = [...prev]
            for (const m of data.messages as ChatMessage[]) {
              if (!merged.some((item) => item.id === m.id)) merged.push(m)
            }
            merged.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
            for (const m of merged) seenIds.current.add(m.id)
            return merged
          })
        }
      } catch {
        // Keep polling through transient network failures.
      }
    }

    const timer = window.setInterval(poll, 2000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [matchId, onEnded])

  // Auto-scroll to latest.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  async function send() {
    const text = draft.trim()
    if (!text || sending) return
    setSending(true)
    try {
      const res = await fetch('/api/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId, message: text }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? 'Could not send message.')
        return
      }
      // Optimistically add as "mine" and register the id so the realtime
      // echo is de-duplicated.
      appendUnique({ id: data.id, message: text, createdAt: data.createdAt, mine: true })
      setDraft('')
    } catch {
      toast.error('Network error. Please try again.')
    } finally {
      setSending(false)
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
      e.preventDefault()
      send()
    }
  }

  async function report(block: boolean) {
    try {
      const res = await fetch('/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId, reason: 'Reported from chat', block }),
      })
      if (res.ok) {
        toast.success(block ? 'User reported and blocked.' : 'User reported.')
        onEnded()
      } else {
        toast.error('Could not complete that action.')
      }
    } catch {
      toast.error('Network error.')
    }
  }

  async function endConnection() {
    try {
      await fetch('/api/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'end' }),
      })
    } finally {
      onEnded()
    }
  }

  const initial = partnerName.trim().charAt(0).toUpperCase() || '?'

  return (
    <div className="flex h-dvh flex-col bg-background">
      {/* Header */}
      <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-3">
        <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back" className="rounded-xl">
          <ChevronLeft />
        </Button>
        <span className="flex size-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
          {initial}
        </span>
        <div className="flex flex-1 flex-col">
          <span className="text-sm font-bold text-foreground">{partnerName}</span>
          <span className="text-xs text-muted-foreground">VIT-AP Student</span>
        </div>

        <Dialog>
          <DialogTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                aria-label="Report user"
                className="rounded-xl text-muted-foreground"
              />
            }
          >
            <Flag />
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Report this user?</DialogTitle>
              <DialogDescription>
                Reporting ends the connection. Blocking also prevents you from
                being matched with this person again.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="flex-col gap-2 sm:flex-col">
              <Button variant="destructive" onClick={() => report(true)} className="rounded-xl">
                <Ban data-icon="inline-start" />
                Report &amp; Block
              </Button>
              <Button variant="secondary" onClick={() => report(false)} className="rounded-xl">
                <Flag data-icon="inline-start" />
                Report only
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <ThemeToggle />

        <Button
          variant="ghost"
          size="icon"
          onClick={endConnection}
          aria-label="End connection"
          className="rounded-xl text-muted-foreground"
        >
          <LogOut />
        </Button>
      </header>

      {/* Safety banner */}
      <p className="bg-secondary/60 px-4 py-2 text-center text-xs text-muted-foreground">
        Don&apos;t share passwords, money, or your address with people you meet here.
      </p>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto flex max-w-md flex-col gap-3">
          {messages.length === 0 && (
            <p className="py-10 text-center text-sm text-muted-foreground">
              You&apos;re connected with {partnerName}. Say hello!
            </p>
          )}
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.mine ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  m.mine
                    ? 'rounded-br-md bg-primary text-primary-foreground'
                    : 'rounded-bl-md bg-secondary text-secondary-foreground'
                }`}
              >
                {m.message}
              </div>
              <span className="mt-1 px-1 font-mono text-[10px] text-muted-foreground">
                {timeLabel(m.createdAt)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Composer */}
      <div className="border-t border-border bg-card px-4 py-3">
        <div className="mx-auto flex max-w-md items-center gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, MAX_MESSAGE_LENGTH))}
            onKeyDown={handleKeyDown}
            placeholder="Type a message&hellip;"
            maxLength={MAX_MESSAGE_LENGTH}
            aria-label="Message"
            className="h-12 flex-1 rounded-2xl"
          />
          <Button
            size="icon"
            onClick={send}
            disabled={sending || !draft.trim()}
            aria-label="Send message"
            className="size-12 shrink-0 rounded-2xl"
          >
            <Send />
          </Button>
        </div>
      </div>
    </div>
  )
}
