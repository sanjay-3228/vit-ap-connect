'use client'

import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ArrowRight } from 'lucide-react'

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
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // Respect IME composition (CJK) before submitting on Enter.
    if (
      e.key === 'Enter' &&
      !e.nativeEvent.isComposing &&
      e.keyCode !== 229
    ) {
      handleSubmit()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
          What&apos;s your name?
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          This is the only thing your match will see. No email, phone, or
          password needed.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <Input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, MAX))}
          onKeyDown={handleKeyDown}
          placeholder="Enter your name"
          maxLength={MAX}
          aria-label="Your name"
          aria-invalid={!!error}
          className="h-14 rounded-2xl text-lg"
        />
        <div className="flex items-center justify-between px-1">
          <span className="text-xs text-muted-foreground">2&ndash;50 characters</span>
          <span className="font-mono text-xs text-muted-foreground">
            {name.trim().length}/{MAX}
          </span>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Button
        type="submit"
        size="lg"
        disabled={loading || name.trim().length < 2}
        className="h-14 rounded-2xl text-base font-semibold"
      >
        {loading ? 'Starting\u2026' : 'Continue'}
        {!loading && <ArrowRight data-icon="inline-end" />}
      </Button>
    </form>
  )
}
