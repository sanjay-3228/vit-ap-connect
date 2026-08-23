'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { StepShell } from '@/components/step-shell'
import { NameForm } from '@/components/name-form'
import { LocationPermission } from '@/components/location-permission'
import { Waiting } from '@/components/waiting'
import { MatchCard } from '@/components/match-card'
import { Chat } from '@/components/chat'
import { StateScreen } from '@/components/state-screen'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import {
  MapPinOff,
  Users,
  Clock,
  Frown,
  LogIn,
} from 'lucide-react'

type Step =
  | 'name'
  | 'location'
  | 'outside'
  | 'denied'
  | 'waiting'
  | 'timeout'
  | 'matched'
  | 'chat'
  | 'expired'
  | 'error'

type ApiData = {
  error?: string
  code?: string
  status?: string
  retry?: boolean
  match?: {
    matchId: string
    partnerName: string
  }
}

async function readApiResponse(res: Response): Promise<ApiData> {
  const text = await res.text()

  if (!text.trim()) {
    return {}
  }

  try {
    return JSON.parse(text) as ApiData
  } catch {
    throw new Error(
      `Server returned an invalid response (${res.status}).`,
    )
  }
}

export function Flow() {
  const router = useRouter()

  const [step, setStep] = useState<Step>('name')
  const [matchId, setMatchId] = useState<string | null>(null)
  const [partnerName, setPartnerName] = useState<string>('')

  async function submitName(name: string) {
    try {
      const res = await fetch('/api/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name }),
      })

      const data = await readApiResponse(res)

      if (!res.ok) {
        throw new Error(
          data.error ??
            `Could not start session (${res.status}).`,
        )
      }

      setStep('location')
    } catch (error) {
      if (error instanceof Error) {
        throw error
      }

      throw new Error(
        'Could not connect to the server. Please try again.',
      )
    }
  }

  async function enterPool() {
    setStep('waiting')

    try {
      const res = await fetch('/api/match', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'enter',
        }),
      })

      const data = await readApiResponse(res)

      if (
        res.status === 401 ||
        data.code === 'SESSION_EXPIRED'
      ) {
        setStep('expired')
        return
      }

      if (res.status === 429) {
        toast.error(
          data.error ?? 'Too many attempts.',
        )
        setStep('error')
        return
      }

      if (!res.ok) {
        if (data.code === 'NOT_ELIGIBLE') {
          setStep('outside')
          return
        }

        toast.error(
          data.error ??
            `Could not enter the matching pool (${res.status}).`,
        )
        setStep('error')
        return
      }

      if (
        data.status === 'matched' &&
        data.match
      ) {
        setMatchId(data.match.matchId)
        setPartnerName(data.match.partnerName)
        setStep('matched')
      }

      // If not matched yet, Waiting continues polling.
    } catch (error) {
      console.error('Enter pool error:', error)

      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not connect to the server.',
      )

      setStep('error')
    }
  }

  async function cancelWaiting() {
    await fetch('/api/match', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'cancel',
      }),
    }).catch(() => {})

    router.push('/')
  }

  async function newMatch() {
    try {
      const res = await fetch('/api/match', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'new',
        }),
      })

      const data = await readApiResponse(res)

      if (res.status === 401) {
        setStep('expired')
        return
      }

      if (res.status === 429) {
        toast.error(
          data.error ??
            'Too many attempts. Please wait.',
        )
        setStep('error')
        return
      }

      if (!res.ok) {
        toast.error(
          data.error ??
            `Could not find a new match (${res.status}).`,
        )
        setStep('error')
        return
      }

      if (
        data.status === 'matched' &&
        data.match
      ) {
        setMatchId(data.match.matchId)
        setPartnerName(data.match.partnerName)
        setStep('matched')
      } else {
        setMatchId(null)
        setPartnerName('')
        setStep('waiting')
      }
    } catch (error) {
      console.error('New match error:', error)

      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not connect to the server.',
      )

      setStep('error')
    }
  }

  async function endConnection() {
    await fetch('/api/match', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'end',
      }),
    }).catch(() => {})

    setMatchId(null)
    setPartnerName('')
    setStep('name')

    router.push('/')
  }

  // Chat is full-screen.
  if (step === 'chat' && matchId) {
    return (
      <Chat
        matchId={matchId}
        partnerName={partnerName}
        onEnded={() => {
          setMatchId(null)
          setPartnerName('')
          setStep('name')
          router.push('/')
        }}
        onFindNew={newMatch}
        onBack={() => setStep('matched')}
      />
    )
  }

  return (
    <StepShell>
      {step === 'name' && (
        <NameForm onSubmit={submitName} />
      )}

      {step === 'location' && (
        <LocationPermission
          onVerified={enterPool}
          onOutside={() => setStep('outside')}
          onCancel={() => router.push('/')}
        />
      )}

      {step === 'waiting' && (
        <Waiting
          onMatched={(id, name) => {
            setMatchId(id)
            setPartnerName(name)
            setStep('matched')
          }}
          onTimeout={() => setStep('timeout')}
          onCancel={cancelWaiting}
          onExpired={() => setStep('expired')}
        />
      )}

      {step === 'matched' && matchId && (
        <MatchCard
          partnerName={partnerName}
          onStartChat={() => setStep('chat')}
          onNewMatch={newMatch}
          onEnd={endConnection}
        />
      )}

      {step === 'outside' && (
        <StateScreen
          icon={MapPinOff}
          title="You’re currently outside the 4 km VIT-AP area"
          description="Matching is only available within 4 km of the VIT-AP campus. Move closer and try again."
          tone="destructive"
        >
          <Button
            onClick={() => setStep('location')}
            className="h-12 rounded-2xl"
          >
            Try location again
          </Button>

          <Button
            variant="ghost"
            onClick={() => router.push('/')}
            className="h-11 rounded-2xl"
          >
            Back home
          </Button>
        </StateScreen>
      )}

      {step === 'timeout' && (
        <StateScreen
          icon={Clock}
          title="Search timed out"
          description="We searched the VIT-AP pool for five minutes but nobody became available. You can start a fresh search whenever you’re ready."
        >
          <Button
            onClick={enterPool}
            className="h-12 rounded-2xl"
          >
            Try again
          </Button>

          <Button
            variant="ghost"
            onClick={() => router.push('/')}
            className="h-11 rounded-2xl"
          >
            Back home
          </Button>
        </StateScreen>
      )}

      {step === 'expired' && (
        <StateScreen
          icon={LogIn}
          title="Your session expired"
          description="For your privacy, sessions don’t last forever. Start a new match to continue."
        >
          <Button
            onClick={() => setStep('name')}
            className="h-12 rounded-2xl"
          >
            Start a new match
          </Button>
        </StateScreen>
      )}

      {step === 'error' && (
        <StateScreen
          icon={Frown}
          title="Something went wrong"
          description="Please try again. If it keeps happening, come back a little later."
        >
          <Button
            onClick={() => setStep('name')}
            className="h-12 rounded-2xl"
          >
            Start over
          </Button>
        </StateScreen>
      )}

      {step === 'denied' && (
        <StateScreen
          icon={Users}
          title="Location permission is required"
          description="This is a campus-only service, so we need to verify you’re near VIT-AP."
        >
          <Button
            onClick={() => setStep('location')}
            className="h-12 rounded-2xl"
          >
            Enable location
          </Button>
        </StateScreen>
      )}
    </StepShell>
  )
}