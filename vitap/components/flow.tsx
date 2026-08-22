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
import { MapPinOff, Users, Clock, Frown, LogIn } from 'lucide-react'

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

export function Flow() {
  const router = useRouter()
  const [step, setStep] = useState<Step>('name')
  const [matchId, setMatchId] = useState<string | null>(null)
  const [partnerName, setPartnerName] = useState<string>('')

  async function submitName(name: string) {
    const res = await fetch('/api/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    })
    const data = await res.json()
    if (!res.ok) {
      throw new Error(data.error ?? 'Could not start. Please try again.')
    }
    setStep('location')
  }

  async function enterPool() {
    setStep('waiting')
    try {
      const res = await fetch('/api/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'enter' }),
      })
      const data = await res.json()
      if (res.status === 401 || data.code === 'SESSION_EXPIRED') {
        setStep('expired')
        return
      }
      if (res.status === 429) {
        toast.error(data.error ?? 'Too many attempts.')
        setStep('timeout')
        return
      }
      if (!res.ok) {
        if (data.code === 'NOT_ELIGIBLE') {
          setStep('outside')
          return
        }
        setStep('error')
        return
      }
      if (data.status === 'matched' && data.match) {
        setMatchId(data.match.matchId)
        setPartnerName(data.match.partnerName)
        setStep('matched')
      }
      // else remain on 'waiting' — the Waiting component polls.
    } catch {
      setStep('error')
    }
  }

  async function cancelWaiting() {
    await fetch('/api/match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'cancel' }),
    }).catch(() => {})
    router.push('/')
  }

  async function newMatch() {
    const res = await fetch('/api/match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'new' }),
    })
    const data = await res.json().catch(() => ({}))
    if (res.status === 429) {
      toast.error(data.error ?? 'Too many attempts. Please wait.')
      setStep('timeout')
      return
    }
    if (data.status === 'matched' && data.match) {
      setMatchId(data.match.matchId)
      setPartnerName(data.match.partnerName)
      setStep('matched')
    } else {
      setMatchId(null)
      setStep('waiting')
    }
  }

  async function endConnection() {
    await fetch('/api/match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'end' }),
    }).catch(() => {})
    setMatchId(null)
    setPartnerName('')
    setStep('name')
    router.push('/')
  }

  // Chat is full-screen (no shell).
  if (step === 'chat' && matchId) {
    return (
      <Chat
        matchId={matchId}
        partnerName={partnerName}
        onEnded={() => {
          setMatchId(null)
          setStep('name')
          router.push('/')
        }}
        onBack={() => setStep('matched')}
      />
    )
  }

  return (
    <StepShell>
      {step === 'name' && <NameForm onSubmit={submitName} />}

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
          title={"You\u2019re currently outside the 4 km VIT-AP area"}
          description="Matching is only available within 4 km of the VIT-AP campus. Move closer and try again."
          tone="destructive"
        >
          <Button onClick={() => setStep('location')} className="h-12 rounded-2xl">
            Try location again
          </Button>
          <Button variant="ghost" onClick={() => router.push('/')} className="h-11 rounded-2xl">
            Back home
          </Button>
        </StateScreen>
      )}

      {step === 'timeout' && (
        <StateScreen
          icon={Clock}
          title="Nobody is waiting right now"
          description={"We couldn\u2019t find someone at the moment. Try again in a bit."}
        >
          <Button onClick={enterPool} className="h-12 rounded-2xl">
            Try again
          </Button>
          <Button variant="ghost" onClick={() => router.push('/')} className="h-11 rounded-2xl">
            Back home
          </Button>
        </StateScreen>
      )}

      {step === 'expired' && (
        <StateScreen
          icon={LogIn}
          title="Your session expired"
          description={"For your privacy, sessions don\u2019t last forever. Start a new match to continue."}
        >
          <Button onClick={() => setStep('name')} className="h-12 rounded-2xl">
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
          <Button onClick={() => setStep('name')} className="h-12 rounded-2xl">
            Start over
          </Button>
        </StateScreen>
      )}

      {step === 'denied' && (
        <StateScreen
          icon={Users}
          title="Location permission is required"
          description="This is a campus-only service, so we need to verify you&rsquo;re near VIT-AP."
        >
          <Button onClick={() => setStep('location')} className="h-12 rounded-2xl">
            Enable location
          </Button>
        </StateScreen>
      )}
    </StepShell>
  )
}
