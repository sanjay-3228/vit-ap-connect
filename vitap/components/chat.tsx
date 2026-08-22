'use client'

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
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
  const [entering, setEntering] = useState(true)

  const scrollRef = useRef<HTMLDivElement>(null)
  const seenIds = useRef<Set<string>>(new Set())

  const appendUnique = useCallback((msg: ChatMessage) => {
    if (seenIds.current.has(msg.id)) return

    seenIds.current.add(msg.id)

    setMessages((prev) => [...prev, msg])
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setEntering(false)
    }, 700)

    return () => {
      window.clearTimeout(timer)
    }
  }, [])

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
        // Ignore initial network errors.
      }
    })()

    return () => {
      active = false
    }
  }, [matchId])

  useEffect(() => {
    let active = true

    const poll = async () => {
      try {
        const res = await fetch(
          `/api/message?matchId=${matchId}`,
          {
            cache: 'no-store',
          },
        )

        const data = await res.json()

        if (!active) return

        if (
          res.status === 401 ||
          res.status === 403 ||
          res.status === 409
        ) {
          onEnded()
          return
        }

        if (Array.isArray(data.messages)) {
          setMessages((prev) => {
            const merged = [...prev]

            for (const m of data.messages as ChatMessage[]) {
              if (!merged.some((item) => item.id === m.id)) {
                merged.push(m)
              }
            }

            merged.sort((a, b) =>
              a.createdAt.localeCompare(b.createdAt),
            )

            for (const m of merged) {
              seenIds.current.add(m.id)
            }

            return merged
          })
        }
      } catch {
        // Keep polling through temporary network errors.
      }
    }

    const timer = window.setInterval(poll, 2000)

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [matchId, onEnded])

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    })
  }, [messages])

  async function send() {
    const text = draft.trim()

    if (!text || sending) return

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

      const data = await res.json()

      if (!res.ok) {
        toast.error(
          data.error ?? 'Could not send message.',
        )
        return
      }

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

  function handleKeyDown(
    e: KeyboardEvent<HTMLInputElement>,
  ) {
    if (
      e.key === 'Enter' &&
      !e.nativeEvent.isComposing &&
      e.keyCode !== 229
    ) {
      e.preventDefault()
      send()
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
          block
            ? 'User reported and blocked.'
            : 'User reported.',
        )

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
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'end',
        }),
      })
    } finally {
      onEnded()
    }
  }

  const initial =
    partnerName.trim().charAt(0).toUpperCase() || '?'

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-[#070510] text-white">

      {/* Neon background */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <motion.div
          className="absolute -left-32 top-20 size-72 rounded-full bg-purple-600/10 blur-3xl"
          animate={{
            x: [0, 40, 0],
            y: [0, 30, 0],
          }}
          transition={{
            duration: 8,
            repeat: Infinity,
          }}
        />

        <motion.div
          className="absolute -right-32 bottom-20 size-72 rounded-full bg-cyan-500/10 blur-3xl"
          animate={{
            x: [0, -40, 0],
            y: [0, -30, 0],
          }}
          transition={{
            duration: 7,
            repeat: Infinity,
          }}
        />
      </div>

      {/* Chat entrance animation */}
      <motion.div
        initial={{
          opacity: 0,
          y: 25,
          scale: 0.98,
        }}
        animate={{
          opacity: 1,
          y: 0,
          scale: 1,
        }}
        transition={{
          duration: 0.55,
          ease: 'easeOut',
        }}
        className="relative z-10 flex h-full flex-col"
      >

        {/* Header */}
        <header className="flex items-center gap-3 border-b border-white/10 bg-[#0b0815]/90 px-4 py-3 backdrop-blur-xl">

          <Button
            variant="ghost"
            size="icon"
            onClick={onBack}
            aria-label="Back"
            className="rounded-xl text-white/60 hover:bg-white/10 hover:text-white"
          >
            <ChevronLeft />
          </Button>

          <div className="relative">
            <div className="flex size-10 items-center justify-center rounded-full bg-gradient-to-br from-purple-600 to-cyan-400 text-sm font-bold shadow-[0_0_18px_rgba(168,85,247,0.35)]">
              {initial}
            </div>

            <span className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-[#0b0815] bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
          </div>

          <div className="flex flex-1 flex-col">
            <span className="text-sm font-bold text-white">
              {partnerName}
            </span>

            <span className="flex items-center gap-1 text-xs text-cyan-300/70">
              <span className="size-1.5 rounded-full bg-cyan-400" />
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
                  className="rounded-xl text-white/40 hover:bg-white/10 hover:text-white"
                />
              }
            >
              <Flag />
            </DialogTrigger>

            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  Report this user?
                </DialogTitle>

                <DialogDescription>
                  Reporting ends the connection. Blocking
                  also prevents you from being matched with
                  this person again.
                </DialogDescription>
              </DialogHeader>

              <DialogFooter className="flex-col gap-2 sm:flex-col">
                <Button
                  variant="destructive"
                  onClick={() => report(true)}
                  className="rounded-xl"
                >
                  <Ban data-icon="inline-start" />
                  Report &amp; Block
                </Button>

                <Button
                  variant="secondary"
                  onClick={() => report(false)}
                  className="rounded-xl"
                >
                  <Flag data-icon="inline-start" />
                  Report only
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Button
            variant="ghost"
            size="icon"
            onClick={endConnection}
            aria-label="End connection"
            className="rounded-xl text-white/40 hover:bg-red-500/10 hover:text-red-300"
          >
            <LogOut />
          </Button>
        </header>

        {/* Safety banner */}
        <div className="flex items-center justify-center gap-2 border-b border-purple-500/10 bg-purple-500/[0.04] px-4 py-2">
          <ShieldCheck className="size-3.5 text-cyan-400" />

          <p className="text-center text-[11px] text-white/40">
            Don&apos;t share passwords, money, or your address.
          </p>
        </div>

        {/* Messages */}
        <div
          ref={scrollRef}
          className="relative flex-1 overflow-y-auto px-4 py-5"
        >
          <div className="mx-auto flex max-w-md flex-col gap-4">

            {messages.length === 0 && (
              <motion.div
                initial={{
                  opacity: 0,
                  scale: 0.95,
                }}
                animate={{
                  opacity: 1,
                  scale: 1,
                }}
                transition={{
                  delay: 0.3,
                }}
                className="flex flex-col items-center justify-center py-20 text-center"
              >
                <div className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-purple-500/20 bg-purple-500/10">
                  <Sparkles className="size-6 text-purple-300" />
                </div>

                <p className="text-sm font-medium text-white/70">
                  You&apos;re connected with {partnerName}
                </p>

                <p className="mt-1 text-xs text-white/35">
                  Say hello and start the conversation.
                </p>
              </motion.div>
            )}

            <AnimatePresence initial={false}>
              {messages.map((m) => (
                <motion.div
                  key={m.id}
                  initial={{
                    opacity: 0,
                    y: 12,
                    scale: 0.96,
                  }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    scale: 1,
                  }}
                  transition={{
                    duration: 0.25,
                  }}
                  className={`flex flex-col ${
                    m.mine
                      ? 'items-end'
                      : 'items-start'
                  }`}
                >
                  <div
                    className={
                      m.mine
                        ? 'max-w-[80%] rounded-2xl rounded-br-md border border-purple-400/20 bg-gradient-to-br from-purple-600 to-fuchsia-600 px-4 py-2.5 text-sm leading-relaxed text-white shadow-[0_0_18px_rgba(168,85,247,0.12)]'
                        : 'max-w-[80%] rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.06] px-4 py-2.5 text-sm leading-relaxed text-white/85 backdrop-blur-md'
                    }
                  >
                    {m.message}
                  </div>

                  <span className="mt-1 px-1 font-mono text-[10px] text-white/25">
                    {timeLabel(m.createdAt)}
                  </span>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>

        {/* Composer */}
        <div className="border-t border-white/10 bg-[#0b0815]/95 px-4 py-3 backdrop-blur-xl">
          <div className="mx-auto flex max-w-md items-center gap-2">

            <Input
              value={draft}
              onChange={(e) =>
                setDraft(
                  e.target.value.slice(
                    0,
                    MAX_MESSAGE_LENGTH,
                  ),
                )
              }
              onKeyDown={handleKeyDown}
              placeholder="Type a message..."
              maxLength={MAX_MESSAGE_LENGTH}
              aria-label="Message"
              className="h-12 flex-1 rounded-2xl border-white/10 bg-white/[0.05] text-white placeholder:text-white/25 focus-visible:border-purple-500/50 focus-visible:ring-purple-500/20"
            />

            <motion.div
              whileTap={{
                scale: 0.9,
              }}
            >
              <Button
                size="icon"
                onClick={send}
                disabled={
                  sending || !draft.trim()
                }
                aria-label="Send message"
                className="size-12 shrink-0 rounded-2xl border-0 bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-[0_0_20px_rgba(168,85,247,0.2)] hover:shadow-[0_0_28px_rgba(168,85,247,0.35)]"
              >
                <motion.div
                  animate={
                    sending
                      ? {
                          rotate: 360,
                        }
                      : {
                          rotate: 0,
                        }
                  }
                  transition={{
                    duration: 0.6,
                    repeat: sending ? Infinity : 0,
                    ease: 'linear',
                  }}
                >
                  <Send className="size-4" />
                </motion.div>
              </Button>
            </motion.div>
          </div>
        </div>
      </motion.div>

      {/* Entrance glow */}
      <AnimatePresence>
        {entering && (
          <motion.div
            initial={{
              opacity: 0.8,
            }}
            animate={{
              opacity: 0,
            }}
            exit={{
              opacity: 0,
            }}
            transition={{
              duration: 0.7,
            }}
            className="pointer-events-none absolute inset-0 z-50 bg-gradient-to-br from-purple-600/20 via-transparent to-cyan-400/20"
          />
        )}
      </AnimatePresence>
    </div>
  )
}