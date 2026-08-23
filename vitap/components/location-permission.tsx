'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  MapPin,
  ShieldCheck,
  Loader2,
  Navigation,
} from 'lucide-react'

type Coords = {
  latitude: number
  longitude: number
  accuracy: number
}

export function LocationPermission({
  onVerified,
  onOutside,
  onCancel,
}: {
  onVerified: () => void
  onOutside: () => void
  onCancel: () => void
}) {
  const [status, setStatus] = useState<
    'idle' | 'locating' | 'verifying'
  >('idle')

  const [error, setError] = useState<string | null>(null)

  function getPosition(): Promise<Coords> {
    return new Promise((resolve, reject) => {
      if (!('geolocation' in navigator)) {
        reject(
          new Error(
            'Your browser doesn’t support location. Try a different browser.',
          ),
        )
        return
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          })
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            reject(
              new Error(
                'Location permission is required because this is a campus-only service.',
              ),
            )
          } else if (err.code === err.TIMEOUT) {
            reject(
              new Error('Location timed out. Please try again.'),
            )
          } else {
            reject(
              new Error(
                'We couldn’t verify your location. Please enable location and retry.',
              ),
            )
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        },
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
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(coords),
      })

      const text = await res.text()
      let data: { eligible?: boolean; retry?: boolean; error?: string } = {}
      if (text.trim()) {
        try {
          data = JSON.parse(text)
        } catch {
          throw new Error(`Server returned an invalid response (${res.status}).`)
        }
      }

      if (!res.ok) {
        throw new Error(
          data.error ??
            'We couldn’t verify your location. Please try again.',
        )
      }

      if (data.retry) {
        throw new Error(
          data.error ??
            'Location reading was imprecise. Please try again.',
        )
      }

      if (data.eligible) {
        onVerified()
      } else {
        onOutside()
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.',
      )

      setStatus('idle')
    }
  }

  const busy = status !== 'idle'

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.45,
        ease: 'easeOut',
      }}
      className="flex flex-col gap-6"
    >
      {/* Location icon */}
      <motion.div
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{
          delay: 0.1,
          duration: 0.4,
        }}
        className="relative flex size-16 items-center justify-center"
      >
        <motion.div
          className="absolute inset-0 rounded-2xl bg-cyan-500/20 blur-xl"
          animate={{
            opacity: [0.3, 0.7, 0.3],
            scale: [0.9, 1.1, 0.9],
          }}
          transition={{
            duration: 2.5,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />

        <div className="relative flex size-16 items-center justify-center rounded-2xl border border-cyan-400/30 bg-cyan-500/10 text-cyan-300 shadow-[0_0_25px_rgba(6,182,212,0.15)] backdrop-blur-xl">
          <MapPin
            className="size-7"
            aria-hidden="true"
          />
        </div>
      </motion.div>

      {/* Heading */}
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">
          <span className="bg-gradient-to-r from-violet-500 via-blue-500 to-sky-400 bg-clip-text text-transparent">
            This website is campus-only
          </span>
        </h1>

        <p className="text-sm leading-relaxed text-muted-foreground">
          We need your approximate current location to verify
          that you&apos;re within 4&nbsp;km of VIT-AP. Your exact
          location will not be shown to other users, and we never
          store your precise coordinates.
        </p>
      </div>

      {/* Privacy card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          delay: 0.15,
          duration: 0.35,
        }}
        className="relative overflow-hidden rounded-2xl border border-purple-500/20 bg-card/70 p-4 backdrop-blur-xl shadow-[0_0_25px_rgba(168,85,247,0.05)]"
      >
        <div className="absolute left-0 top-0 h-full w-1 bg-gradient-to-b from-purple-500 to-cyan-500" />

        <div className="flex items-start gap-3 pl-1">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-purple-500/10">
            <ShieldCheck
              className="size-5 text-purple-300"
              aria-hidden="true"
            />
          </div>

          <p className="text-sm leading-relaxed text-muted-foreground">
            We only check{' '}
            <span className="font-semibold text-foreground">
              eligibility
            </span>
            {' '}a simple yes or no. No coordinates, distance, or
            location history is shared or kept.
          </p>
        </div>
      </motion.div>

      {/* Error */}
      {error && (
        <motion.div
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Alert
            variant="destructive"
            className="border-red-500/30 bg-red-500/10"
          >
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        </motion.div>
      )}

      {/* Buttons */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          delay: 0.2,
          duration: 0.35,
        }}
        className="flex flex-col gap-3"
      >
        <Button
          size="lg"
          onClick={handleAllow}
          disabled={busy}
          className="group relative h-14 overflow-hidden rounded-2xl border-0 bg-gradient-to-r from-violet-600 via-blue-500 to-sky-400 text-base font-semibold text-white shadow-[0_0_25px_rgba(168,85,247,0.25)] transition-all duration-300 hover:scale-[1.015] hover:shadow-[0_0_35px_rgba(168,85,247,0.4)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100"
        >
          {busy ? (
            <>
              <Loader2
                data-icon="inline-start"
                className="animate-spin"
              />

              {status === 'locating'
                ? 'Getting location…'
                : 'Verifying…'}
            </>
          ) : (
            <>
              <Navigation
                data-icon="inline-start"
                className="size-5 transition-transform duration-300 group-hover:-translate-y-0.5"
              />

              Allow Location
            </>
          )}
        </Button>

        <Button
          size="lg"
          variant="ghost"
          onClick={onCancel}
          disabled={busy}
          className="h-12 rounded-2xl text-foreground/50 transition-all duration-200 hover:bg-secondary hover:text-foreground"
        >
          Cancel
        </Button>
      </motion.div>
    </motion.div>
  )
}