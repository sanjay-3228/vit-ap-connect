
'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { PartyPopper, MessageCircle, RefreshCw, X, Sparkles } from 'lucide-react'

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
    try { await onNewMatch() } finally { setBusy(null) }
  }

  async function handleEnd() {
    setBusy('end')
    try { await onEnd() } finally { setBusy(null) }
  }

  const initial = partnerName.trim().charAt(0).toUpperCase() || '?'

  return (
    <motion.div initial={{ opacity: 0, scale: 0.94, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.5 }} className="flex flex-col items-center gap-6 text-center">
      <div className="relative flex size-20 items-center justify-center">
        <motion.div className="absolute inset-0 rounded-3xl bg-violet-500/20 blur-xl" animate={{ scale: [0.8, 1.2, 0.8], opacity: [0.3, 0.7, 0.3] }} transition={{ duration: 2, repeat: Infinity }} />
        <motion.div animate={{ rotate: [0, -5, 5, 0], scale: [1, 1.05, 1] }} transition={{ duration: 1.8, repeat: Infinity }} className="relative flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 via-blue-500 to-sky-400 text-white shadow-[0_0_30px_rgba(124,58,237,0.35)]"><PartyPopper className="size-7" /></motion.div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-center gap-2"><Sparkles className="size-4 text-sky-400" /><span className="text-xs font-semibold uppercase tracking-[0.25em] text-violet-500 dark:text-violet-300">Match Found</span><Sparkles className="size-4 text-violet-400" /></div>
        <h1 className="text-3xl font-extrabold tracking-tight"><span className="bg-gradient-to-r from-violet-600 via-blue-500 to-sky-400 bg-clip-text text-transparent dark:from-violet-400 dark:via-blue-400 dark:to-sky-300">You found someone!</span></h1>
      </div>

      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.4 }} className="relative w-full overflow-hidden rounded-3xl border border-violet-500/15 bg-card/75 p-8 shadow-[0_0_35px_rgba(124,58,237,0.08)] backdrop-blur-xl">
        <div className="absolute left-0 top-0 h-1 w-full bg-gradient-to-r from-violet-600 via-blue-500 to-sky-400" />
        <div className="flex flex-col items-center gap-4">
          <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.25, type: 'spring', stiffness: 180 }} className="relative flex size-24 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 via-blue-500 to-sky-400 text-4xl font-extrabold text-white shadow-[0_0_35px_rgba(124,58,237,0.35)]">
            <span>{initial}</span><span className="absolute bottom-1 right-1 size-4 rounded-full border-2 border-card bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.8)]" />
          </motion.div>
          <div className="flex flex-col gap-1"><p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">You matched with</p><p className="text-2xl font-extrabold text-foreground">{partnerName}</p><p className="text-sm text-muted-foreground">VIT-AP Student</p></div>
        </div>
      </motion.div>

      <div className="flex w-full flex-col gap-3">
        <Button size="lg" onClick={onStartChat} disabled={!!busy} className="group h-14 rounded-2xl border-0 bg-gradient-to-r from-violet-600 via-blue-500 to-sky-400 text-base font-semibold text-white shadow-[0_0_25px_rgba(124,58,237,0.25)] transition-all duration-300 hover:scale-[1.01] hover:shadow-[0_0_35px_rgba(56,189,248,0.2)]"><MessageCircle data-icon="inline-start" className="transition-transform duration-300 group-hover:scale-110" /> Start Chat</Button>
        <div className="flex gap-3">
          <Button variant="secondary" onClick={() => void handleNew()} disabled={!!busy} className="h-12 flex-1 rounded-2xl border border-violet-500/15 bg-card/70 text-foreground hover:border-violet-500/30 hover:bg-secondary"><RefreshCw data-icon="inline-start" className={busy === 'new' ? 'animate-spin' : ''} /> Find New Person</Button>
          <Button variant="ghost" onClick={() => void handleEnd()} disabled={!!busy} className="h-12 flex-1 rounded-2xl text-muted-foreground hover:bg-red-500/10 hover:text-red-500"><X data-icon="inline-start" /> Disconnect</Button>
        </div>
      </div>
    </motion.div>
  )
}
