'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { MapPin, ShieldCheck, Loader2 } from 'lucide-react'

type Coords = { latitude: number; longitude: number; accuracy: number }

export function LocationPermission({
  onVerified,
  onOutside,
  onCancel,
}: {
  onVerified: () => void
  onOutside: () => void
  onCancel: () => void
}) {
  const [status, setStatus] = useState<'idle' | 'locating' | 'verifying'>('idle')
  const [error, setError] = useState<string | null>(null)

  function getPosition(): Promise<Coords> {
    return new Promise((resolve, reject) => {
      if (!('geolocation' in navigator)) {
        reject(new Error('Your browser doesn\u2019t support location. Try a different browser.'))
        return
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          }),
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            reject(
              new Error(
                'Location permission is required because this is a campus-only service.',
              ),
            )
          } else if (err.code === err.TIMEOUT) {
            reject(new Error('Location timed out. Please try again.'))
          } else {
            reject(
              new Error('We couldn\u2019t verify your location. Please enable location and retry.'),
            )
          }
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
      )
    })
  }

  async function handleAllow() {
    setError(null)
    setStatus('locating')
    try {
      const coords = await getPosition()
      setStatus('verifying')
      const res = await fetch('/api/location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(coords),
      })
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error ?? 'We couldn\u2019t verify your location. Please try again.')
      }
      if (data.retry) {
        throw new Error(data.error ?? 'Location reading was imprecise. Please try again.')
      }
      if (data.eligible) {
        onVerified()
      } else {
        onOutside()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      setStatus('idle')
    }
  }

  const busy = status !== 'idle'

  return (
    <div className="flex flex-col gap-6">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-primary">
        <MapPin className="size-7" aria-hidden="true" />
      </span>

      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
          This website is campus-only
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          We need your approximate current location to verify that you&apos;re
          within 4&nbsp;km of VIT-AP. Your exact location will not be shown to
          other users, and we never store your precise coordinates.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
        <p className="text-sm leading-relaxed text-muted-foreground">
          We only check <span className="font-semibold text-foreground">eligibility</span> &mdash;
          a simple yes or no. No coordinates, distance, or location history is
          shared or kept.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-3">
        <Button
          size="lg"
          onClick={handleAllow}
          disabled={busy}
          className="h-14 rounded-2xl text-base font-semibold"
        >
          {status === 'locating' && (
            <>
              <Loader2 data-icon="inline-start" className="animate-spin" />
              Getting location&hellip;
            </>
          )}
          {status === 'verifying' && (
            <>
              <Loader2 data-icon="inline-start" className="animate-spin" />
              Verifying&hellip;
            </>
          )}
          {status === 'idle' && 'Allow Location'}
        </Button>
        <Button
          size="lg"
          variant="ghost"
          onClick={onCancel}
          disabled={busy}
          className="h-12 rounded-2xl"
        >
          Cancel
        </Button>
      </div>
    </div>
  )
}
