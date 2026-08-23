'use client'

import {
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  Alert,
  AlertDescription,
} from '@/components/ui/alert'
import { ArrowRight, Sparkles } from 'lucide-react'

const MAX = 50

export function NameForm({
  onSubmit,
  initialName = '',
}: {
  onSubmit: (name: string) => Promise<void>
  initialName?: string
}) {
  const [name, setName] = useState(initialName)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e?: FormEvent) {
    e?.preventDefault()

    const trimmed = name.trim()

    if (trimmed.length < 2) {
      setError('Please enter at least 2 characters.')
      return
    }

    setError(null)
    setLoading(true)

    try {
      await onSubmit(trimmed)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.',
      )
    } finally {
      setLoading(false)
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
      handleSubmit()
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex flex-col gap-7"
    >
      {/* Ambient neon glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-24 h-64 w-64 rounded-full bg-cyan-400/20 blur-3xl"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-20 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl"
      />

      {/* Icon */}
      <div className="relative flex size-14 items-center justify-center">
        <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-cyan-400 to-violet-500 opacity-20 blur-md" />

        <div className="relative flex size-14 items-center justify-center rounded-2xl border border-cyan-300/40 bg-gradient-to-br from-cyan-400/10 to-violet-500/10 shadow-[0_0_14px_rgba(34,211,238,0.10)]">
          <Sparkles className="size-7 text-cyan-400" />
        </div>
      </div>

      {/* Heading */}
      <div className="relative flex flex-col gap-3">
        <h1 className="text-4xl font-black tracking-tight">
          <span className="name-heading-gradient bg-gradient-to-r from-cyan-400 via-blue-400 to-violet-500 bg-clip-text text-transparent">
            What&apos;s your name?
          </span>
        </h1>

        <p className="max-w-sm text-sm leading-6 text-muted-foreground">
          This is the only thing your match will see.
          No email, phone, or password needed.
        </p>
      </div>

      {/* Input */}
      <div className="relative flex flex-col gap-2">
        <div aria-hidden="true" className="name-glow" />

        <Input
          autoFocus
          value={name}
          onChange={(e) =>
            setName(e.target.value.slice(0, MAX))
          }
          onKeyDown={handleKeyDown}
          placeholder="Enter your name"
          maxLength={MAX}
          aria-label="Your name"
          aria-invalid={!!error}
          disabled={loading}
          className="relative h-14 rounded-2xl border-cyan-400/30 bg-background/80 text-lg shadow-[0_0_12px_rgba(34,211,238,0.06)] backdrop-blur-xl transition-all duration-300 placeholder:text-muted-foreground/50 focus:border-cyan-400/70 focus:ring-2 focus:ring-cyan-400/20 name-input"
        />

        <div className="flex items-center justify-between px-1">
          <span className="text-xs text-muted-foreground">
            2&ndash;50 characters
          </span>

          <span
            className={`font-mono text-xs transition-colors ${
              name.trim().length >= 2
                ? 'text-cyan-400'
                : 'text-muted-foreground'
            }`}
          >
            {name.trim().length}/{MAX}
          </span>
        </div>
      </div>

      {/* Error */}
      {error && (
        <Alert
          variant="destructive"
          className="border-red-400/30 bg-red-500/10"
        >
          <AlertDescription>
            {error}
          </AlertDescription>
        </Alert>
      )}

      {/* Continue button */}
      <div className="relative">
        <div className="absolute -inset-px rounded-2xl bg-gradient-to-r from-cyan-400/45 to-violet-500/45 opacity-35 blur-sm transition-opacity duration-300 group-hover:opacity-55" />

        <Button
          type="submit"
          size="lg"
          disabled={
            loading ||
            name.trim().length < 2
          }
          className="group relative h-14 w-full overflow-hidden rounded-2xl border-0 bg-gradient-to-r from-sky-400 via-blue-500 to-violet-600 text-base font-bold text-white shadow-[0_0_18px_rgba(59,130,246,0.18)] transition-all duration-300 hover:scale-[1.01] hover:shadow-[0_0_26px_rgba(139,92,246,0.28)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100 dark:brightness-125 dark:saturate-125"
        >
          <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full" />

          <span className="relative">
            {loading ? 'Starting...' : 'Continue'}
          </span>

          {!loading && (
            <ArrowRight
              data-icon="inline-end"
              className="relative transition-transform duration-300 group-hover:translate-x-1"
            />
          )}
        </Button>
      </div>

      {/* Small neon accent */}
      <div className="flex items-center justify-center gap-2 pt-1">
        <span className="size-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)]" />
        <span className="text-[11px] tracking-wide text-muted-foreground/70">
          VIT-AP CAMPUS CONNECT
        </span>
        <span className="size-1.5 rounded-full bg-violet-500 shadow-[0_0_8px_rgba(139,92,246,0.9)]" />
      </div>
    </form>
  )
}