'use client'

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { getBrowserClient } from '@/lib/supabase/client'
import { motion, AnimatePresence } from 'framer-motion'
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
import {
  Send,
  Flag,
  Ban,
  LogOut,
  ChevronLeft,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  UserRoundX,
} from 'lucide-react'

type ChatMessage = {
  id: string
  message: string
  createdAt: string
  mine: boolean
}

function timeLabel(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

async function readJson(res: Response): Promise<Record<string, any>> {
  const text = await res.text()
  if (!text.trim()) return {}

  try {
    return JSON.parse(text) as Record<string, any>
  } catch {
    return {}
  }
}

export function Chat({
  matchId,
  partnerName,
  onEnded,
  onFindNew,
  onBack,
}: {
  matchId: string
  partnerName: string
  onEnded: () => void
  onFindNew: () => Promise<void>
  onBack: () => void
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [entering, setEntering] = useState(true)
  const [busyAction, setBusyAction] = useState<'new' | 'end' | null>(null)
  const [connectionEnded, setConnectionEnded] = useState(false)

  const scrollRef = useRef<HTMLDivElement>(null)
  const seenIds = useRef<Set<string>>(new Set())

  const appendUnique = useCallback((msg: ChatMessage) => {
    if (seenIds.current.has(msg.id)) return

    seenIds.current.add(msg.id)

    setMessages((prev) => {
      const next = [...prev, msg]
      next.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      return next
    })
  }, [])

  // Entry animation
  useEffect(() => {
    const timer = window.setTimeout(() => setEntering(false), 700)
    return () => window.clearTimeout(timer)
  }, [])

  // Load existing messages when chat opens
  useEffect(() => {
    let active = true

    ;(async () => {
      try {
        const res = await fetch(`/api/message?matchId=${matchId}`, {
          cache: 'no-store',
        })

        const data = await readJson(res)

        if (!active) return

        if (res.status === 401) {
          onEnded()
          return
        }

        if (res.status === 403 || res.status === 409) {
          setConnectionEnded(true)
          return
        }

        if (data.userId) {
          setCurrentUserId(data.userId)
        }

        if (Array.isArray(data.messages)) {
          for (const m of data.messages as ChatMessage[]) {
            seenIds.current.add(m.id)
          }

          setMessages(data.messages as ChatMessage[])
        }
      } catch {
        toast.error('Could not load messages.')
      }
    })()

    return () => {
      active = false
    }
  }, [matchId, onEnded])

  // REAL-TIME MESSAGE LISTENER
  useEffect(() => {
    if (connectionEnded) return

    const supabase = getBrowserClient()

    const channel = supabase
      .channel(`chat-${matchId}`)
      .on(
        'broadcast',
        { event: 'message' },
        ({ payload }) => {
          const message = payload as {
            id: string
            message: string
            createdAt: string
            senderId: string
          }

          if (!message?.id) return

          appendUnique({
            id: message.id,
            message: message.message,
            createdAt: message.createdAt,
            mine: message.senderId === currentUserId,
          })
        },
      )
      .subscribe((status) => {
        console.log(`[Realtime] chat-${matchId}: ${status}`)
      })

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [
    matchId,
    currentUserId,
    connectionEnded,
    appendUnique,
  ])

  // Auto-scroll
  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    })
  }, [messages])

  async function send() {
    const text = draft.trim()

    if (!text || sending || connectionEnded) return

    setSending(true)

    try {
      const res = await fetch('/api/message', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          matchId,
          message: text,
        }),
      })

      const data = await readJson(res)

      if (res.status === 401) {
        onEnded()
        return
      }

      if (res.status === 403 || res.status === 409) {
        setConnectionEnded(true)
        return
      }

      if (!res.ok) {
        toast.error(
          data.error ?? `Could not send message (${res.status}).`,
        )
        return
      }

      // Immediately show our own message.
      // Realtime will also deliver it, but appendUnique prevents duplication.
      appendUnique({
        id: data.id,
        message: text,
        createdAt: data.createdAt,
        mine: true,
      })

      setDraft('')
    } catch {
      toast.error('Network error. Please try again.')
    } finally {
      setSending(false)
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (
      e.key === 'Enter' &&
      !e.nativeEvent.isComposing &&
      e.keyCode !== 229
    ) {
      e.preventDefault()
      void send()
    }
  }

  async function report(block: boolean) {
    try {
      const res = await fetch('/api/report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          matchId,
          reason: 'Reported from chat',
          block,
        }),
      })

      if (res.ok) {
        toast.success(
          block ? 'User reported and blocked.' : 'User reported.',
        )
        onEnded()
      } else {
        const data = await readJson(res)
        toast.error(data.error ?? 'Could not complete that action.')
      }
    } catch {
      toast.error('Network error.')
    }
  }

  async function endConnection() {
    setBusyAction('end')

    try {
      await fetch('/api/match', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'end',
        }),
      })
    } finally {
      setBusyAction(null)
      onEnded()
    }
  }

  async function findNewPerson() {
    setBusyAction('new')

    try {
      await onFindNew()
    } finally {
      setBusyAction(null)
    }
  }

  const initial =
    partnerName.trim().charAt(0).toUpperCase() || '?'

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <motion.div
          className="absolute -left-32 top-20 size-72 rounded-full bg-violet-500/15 blur-3xl"
          animate={{ x: [0, 40, 0], y: [0, 30, 0] }}
          transition={{ duration: 8, repeat: Infinity }}
        />

        <motion.div
          className="absolute -right-32 bottom-20 size-72 rounded-full bg-sky-400/15 blur-3xl"
          animate={{ x: [0, -40, 0], y: [0, -30, 0] }}
          transition={{ duration: 7, repeat: Infinity }}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 25, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, ease: 'easeOut' }}
        className="relative z-10 flex h-full flex-col"
      >
        <header className="flex items-center gap-3 border-b border-border/70 bg-card/85 px-4 py-3 backdrop-blur-xl">
          <Button
            variant="ghost"
            size="icon"
            onClick={onBack}
            aria-label="Back"
            className="rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <ChevronLeft />
          </Button>

          <div className="relative">
            <div className="flex size-10 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 via-blue-500 to-sky-400 text-sm font-bold text-white">
              {initial}
            </div>

            <span className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-card bg-sky-400" />
          </div>

          <div className="flex flex-1 flex-col">
            <span className="text-sm font-bold text-foreground">
              {partnerName}
            </span>

            <span className="flex items-center gap-1 text-xs text-sky-500 dark:text-sky-300">
              <span className="size-1.5 rounded-full bg-sky-400" />
              VIT-AP Student
            </span>
          </div>

          <Dialog>
            <DialogTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Report user"
                  className="rounded-xl text-muted-foreground hover:bg-secondary"
                />
              }
            >
              <Flag />
            </DialogTrigger>

            <DialogContent>
              <DialogHeader>
                <DialogTitle>Report this user?</DialogTitle>
                <DialogDescription>
                  Reporting ends the connection. Blocking also prevents you
                  from being matched with this person again.
                </DialogDescription>
              </DialogHeader>

              <DialogFooter className="flex-col gap-2 sm:flex-col">
                <Button
                  variant="destructive"
                  onClick={() => void report(true)}
                  className="rounded-xl"
                >
                  <Ban data-icon="inline-start" />
                  Report &amp; Block
                </Button>

                <Button
                  variant="secondary"
                  onClick={() => void report(false)}
                  className="rounded-xl"
                >
                  <Flag data-icon="inline-start" />
                  Report only
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog>
            <DialogTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Find a new person"
                  className="rounded-xl text-muted-foreground hover:bg-secondary"
                  disabled={!!busyAction}
                />
              }
            >
              <RefreshCw
                className={busyAction === 'new' ? 'animate-spin' : ''}
              />
            </DialogTrigger>

            <DialogContent>
              <DialogHeader>
                <DialogTitle>Find a new person?</DialogTitle>
                <DialogDescription>
                  Your current chat will be disconnected and you'll
                  immediately re-enter the matching pool.
                </DialogDescription>
              </DialogHeader>

              <DialogFooter className="flex-col gap-2 sm:flex-col">
                <Button
                  onClick={() => void findNewPerson()}
                  disabled={!!busyAction}
                  className="rounded-xl bg-gradient-to-r from-violet-600 via-blue-500 to-sky-400 text-white"
                >
                  <RefreshCw
                    data-icon="inline-start"
                    className={
                      busyAction === 'new' ? 'animate-spin' : ''
                    }
                  />
                  Find New Person
                </Button>

                <Button variant="secondary" className="rounded-xl">
                  Keep Chat
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => void endConnection()}
            disabled={!!busyAction}
            aria-label="Disconnect chat"
            className="rounded-xl text-muted-foreground hover:bg-red-500/10 hover:text-red-500"
          >
            <LogOut />
          </Button>
        </header>

        <div className="flex items-center justify-center gap-2 border-b border-border/60 bg-violet-500/[0.04] px-4 py-2">
          <ShieldCheck className="size-3.5 text-sky-500 dark:text-sky-300" />
          <p className="text-center text-[11px] text-muted-foreground">
            Don't share passwords, money, or your address.
          </p>
        </div>

        <div
          ref={scrollRef}
          className="relative flex-1 overflow-y-auto px-4 py-5"
        >
          <div className="mx-auto flex max-w-md flex-col gap-4">
            {messages.length === 0 && !connectionEnded && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 }}
                className="flex flex-col items-center justify-center py-20 text-center"
              >
                <div className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-violet-500/20 bg-violet-500/10">
                  <Sparkles className="size-6 text-violet-500 dark:text-violet-300" />
                </div>

                <p className="text-sm font-medium text-foreground/80">
                  You're connected with {partnerName}
                </p>

                <p className="mt-1 text-xs text-muted-foreground">
                  Say hello and start the conversation.
                </p>
              </motion.div>
            )}

            <AnimatePresence initial={false}>
              {messages.map((m) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  className={`flex flex-col ${
                    m.mine ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={
                      m.mine
                        ? 'max-w-[80%] rounded-2xl rounded-br-md border border-violet-400/20 bg-gradient-to-br from-violet-600 via-blue-500 to-sky-500 px-4 py-2.5 text-sm leading-relaxed text-white'
                        : 'max-w-[80%] rounded-2xl rounded-bl-md border border-border bg-card/80 px-4 py-2.5 text-sm leading-relaxed text-foreground'
                    }
                  >
                    {m.message}
                  </div>

                  <span className="mt-1 px-1 font-mono text-[10px] text-muted-foreground">
                    {timeLabel(m.createdAt)}
                  </span>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>

        <div className="border-t border-border/70 bg-card/90 px-4 py-3 backdrop-blur-xl">
          <div className="mx-auto flex max-w-md items-center gap-2">
            <Input
              value={draft}
              onChange={(e) =>
                setDraft(
                  e.target.value.slice(0, MAX_MESSAGE_LENGTH),
                )
              }
              onKeyDown={handleKeyDown}
              placeholder="Type a message..."
              maxLength={MAX_MESSAGE_LENGTH}
              aria-label="Message"
              disabled={connectionEnded || !!busyAction}
              className="h-12 flex-1 rounded-2xl border-border bg-background/80"
            />

            <Button
              size="icon"
              onClick={() => void send()}
              disabled={
                sending ||
                !draft.trim() ||
                connectionEnded ||
                !!busyAction
              }
              aria-label="Send message"
              className="size-12 shrink-0 rounded-2xl border-0 bg-gradient-to-r from-violet-600 via-blue-500 to-sky-400 text-white"
            >
              <Send className="size-4" />
            </Button>
          </div>
        </div>
      </motion.div>

      <AnimatePresence>
        {connectionEnded && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-40 flex items-center justify-center bg-background/85 p-5 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className="w-full max-w-sm rounded-3xl border border-violet-500/20 bg-card p-7 text-center"
            >
              <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-500">
                <UserRoundX className="size-7" />
              </div>

              <h2 className="mt-5 text-2xl font-extrabold">
                Connection ended
              </h2>

              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                This chat is no longer active. You can find another
                VIT-AP student right away.
              </p>

              <div className="mt-6 flex flex-col gap-3">
                <Button
                  onClick={() => void findNewPerson()}
                  disabled={!!busyAction}
                  className="h-12 rounded-2xl bg-gradient-to-r from-violet-600 via-blue-500 to-sky-400 text-white"
                >
                  <RefreshCw
                    data-icon="inline-start"
                    className={
                      busyAction === 'new'
                        ? 'animate-spin'
                        : ''
                    }
                  />
                  Find New Person
                </Button>

                <Button
                  variant="ghost"
                  onClick={onEnded}
                  className="h-11 rounded-2xl"
                >
                  Back Home
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {entering && (
          <motion.div
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.95, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0 z-50 bg-gradient-to-br from-violet-600/20 via-transparent to-sky-400/20"
          >
            <div className="chat-wind" aria-hidden="true">
              <span className="chat-wind-line" />
              <span className="chat-wind-line" />
              <span className="chat-wind-line" />
              <span className="chat-wind-line" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
