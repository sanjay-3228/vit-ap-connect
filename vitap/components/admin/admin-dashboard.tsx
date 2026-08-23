'use client'

import useSWR from 'swr'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { toast } from 'sonner'
import { Users, Radio, Heart, Flag, LogOut, Ban, XCircle } from 'lucide-react'
import { ThemeToggle } from '@/components/theme-toggle'

type DashboardData = {
  stats: {
    activeUsers: number
    waitingUsers: number
    activeMatches: number
    totalMatches: number
    totalReports: number
  }
  activeMatches: {
    id: string
    createdAt: string
    user1: string
    user2: string
    user1Id: string
    user2Id: string
  }[]
  recentReports: {
    id: string
    matchId: string | null
    reason: string
    createdAt: string
    reporter: string
    reported: string
    reportedUserId: string
    reportedBanned: boolean
  }[]
}

const fetcher = (url: string) => fetch(url).then((r) => r.json())

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

export function AdminDashboard() {
  const router = useRouter()
  const { data, isLoading, mutate } = useSWR<DashboardData>('/api/admin/data', fetcher, {
    refreshInterval: 5000,
  })

  async function act(body: Record<string, string>, successMsg: string) {
    const res = await fetch('/api/admin/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (res.ok) {
      toast.success(successMsg)
      mutate()
    } else {
      toast.error('Action failed.')
    }
  }

  async function logout() {
    await fetch('/api/admin/login', { method: 'DELETE' })
    router.replace('/admin')
    router.refresh()
  }

  const stats = data?.stats

  const statCards = [
    { label: 'Active users', value: stats?.activeUsers, icon: Users },
    { label: 'Waiting now', value: stats?.waitingUsers, icon: Radio },
    { label: 'Active matches', value: stats?.activeMatches, icon: Heart },
    { label: 'Total matches', value: stats?.totalMatches, icon: Heart },
    { label: 'Reports', value: stats?.totalReports, icon: Flag },
  ]

  return (
    <main className="mx-auto min-h-svh w-full max-w-5xl px-4 py-8">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Moderation dashboard</h1>
          <p className="text-sm text-muted-foreground">Live system overview. No location data is shown.</p>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="outline" onClick={logout}>
          <LogOut data-icon="inline-start" />
          Sign out
          </Button>
        </div>
      </header>

      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {statCards.map((s) => (
          <Card key={s.label}>
            <CardContent className="flex flex-col gap-1 p-4">
              <s.icon className="size-4 text-muted-foreground" />
              <span className="text-2xl font-bold tabular-nums">
                {isLoading ? '—' : (s.value ?? 0)}
              </span>
              <span className="text-xs text-muted-foreground">{s.label}</span>
            </CardContent>
          </Card>
        ))}
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Heart className="size-4 text-primary" />
              Active matches
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {data?.activeMatches.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active matches right now.</p>
            ) : (
              data?.activeMatches.map((m) => (
                <div key={m.id} className="flex flex-col gap-2 rounded-xl border border-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">
                      {m.user1} <span className="text-muted-foreground">&harr;</span> {m.user2}
                    </span>
                    <span className="text-xs text-muted-foreground">{timeAgo(m.createdAt)}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => act({ action: 'terminate_match', matchId: m.id }, 'Match terminated.')}
                    >
                      <XCircle data-icon="inline-start" />
                      End match
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => act({ action: 'ban_session', userId: m.user1Id }, 'Session banned.')}
                    >
                      <Ban data-icon="inline-start" />
                      Ban {m.user1}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => act({ action: 'ban_session', userId: m.user2Id }, 'Session banned.')}
                    >
                      <Ban data-icon="inline-start" />
                      Ban {m.user2}
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Flag className="size-4 text-destructive" />
              Recent reports
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {data?.recentReports.length === 0 ? (
              <p className="text-sm text-muted-foreground">No reports filed.</p>
            ) : (
              data?.recentReports.map((r) => (
                <div key={r.id} className="flex flex-col gap-2 rounded-xl border border-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm">
                      <span className="font-medium">{r.reporter}</span>
                      <span className="text-muted-foreground"> reported </span>
                      <span className="font-medium">{r.reported}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">{timeAgo(r.createdAt)}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">{r.reason}</p>
                  <Separator />
                  <div className="flex items-center justify-between gap-2">
                    {r.reportedBanned ? (
                      <Badge variant="destructive">Banned</Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => act({ action: 'ban_session', userId: r.reportedUserId }, 'Session banned.')}
                      >
                        <Ban data-icon="inline-start" />
                        Ban {r.reported}
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
