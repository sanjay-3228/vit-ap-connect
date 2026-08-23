import { ThemeToggle } from "@/components/theme-toggle"
import Link from 'next/link'
import Image from 'next/image'
import {
  MapPin,
  UserRound,
  ShieldCheck,
  Sparkles,
  MessagesSquare,
  Clock,
  Lock,
  TriangleAlert,
  ArrowRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Brand } from '@/components/brand'

export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5">
      <Brand />

      <div className="flex items-center gap-3">
        <ThemeToggle />

        <Link
          href="/find"
          className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          Find Someone
        </Link>
      </div>
    </header>
  )
}

export function Hero() {
  return (
    <section className="relative mx-auto w-full max-w-5xl px-5 pb-8 pt-6 sm:pt-10">
      <div className="grid items-center gap-8 md:grid-cols-2">
        <div className="flex flex-col gap-6">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
            <MapPin className="size-3.5 text-primary" aria-hidden="true" />
            Campus-only · Within 4 km of VIT-AP
          </span>
          <h1 className="text-pretty text-4xl font-extrabold leading-[1.05] tracking-tight text-foreground sm:text-5xl">
            Meet Someone From <span className="text-primary">VIT-AP.</span>
          </h1>
          <p className="max-w-md text-pretty text-base leading-relaxed text-muted-foreground">
            A simple campus-only way to connect with another VIT-AP student
            nearby. Enter your name, verify you&apos;re close, and get matched.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              size="lg"
              className="h-12 rounded-2xl px-7 text-base font-semibold"
              render={<Link href="/find" />}
            >
              Find Someone
              <ArrowRight data-icon="inline-end" />
            </Button>
            <p className="text-sm text-muted-foreground">
              Available only within 4 km of VIT-AP.
            </p>
          </div>
        </div>

        <div className="relative">
          <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-xl shadow-primary/5">
            <Image
              src="/hero-campus.png"
              alt="Stylized map of a campus at dusk with two location pins connected nearby"
              width={900}
              height={900}
              className="h-auto w-full"
              priority
            />
          </div>
        </div>
      </div>
    </section>
  )
}

const STEPS = [
  { icon: UserRound, title: 'Enter your name', body: 'No email, no password, no student ID.' },
  { icon: MapPin, title: 'Verify you\u2019re near VIT-AP', body: 'Approximate location, checked once.' },
  { icon: Clock, title: 'Wait for another student', body: 'You join a small campus waiting pool.' },
  { icon: Sparkles, title: 'Get matched', body: 'We connect you with one nearby student.' },
  { icon: MessagesSquare, title: 'Start talking', body: 'Chat in real time, anonymously.' },
]

export function HowItWorks() {
  return (
    <section className="mx-auto w-full max-w-5xl px-5 py-14">
      <h2 className="text-2xl font-bold tracking-tight text-foreground">How it works</h2>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {STEPS.map((s, i) => (
          <div
            key={s.title}
            className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4"
          >
            <div className="flex items-center justify-between">
              <span className="flex size-9 items-center justify-center rounded-xl bg-secondary text-primary">
                <s.icon className="size-4.5" aria-hidden="true" />
              </span>
              <span className="font-mono text-xs text-muted-foreground">
                {String(i + 1).padStart(2, '0')}
              </span>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">{s.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export function PrivacyAndSafety() {
  return (
    <section className="mx-auto w-full max-w-5xl px-5 pb-14">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6">
          <span className="flex size-10 items-center justify-center rounded-2xl bg-secondary text-primary">
            <Lock className="size-5" aria-hidden="true" />
          </span>
          <h3 className="text-lg font-bold text-foreground">Privacy</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Your exact location is never shown to the person you match with. We
            only check whether you&apos;re within the campus radius, and we never
            store your precise coordinates.
          </p>
        </div>
        <div className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6">
          <span className="flex size-10 items-center justify-center rounded-2xl bg-secondary text-primary">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </span>
          <h3 className="text-lg font-bold text-foreground">Safety</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Don&apos;t share passwords, financial information, addresses, or other
            sensitive details with people you meet here. You can report, block,
            or end any connection instantly.
          </p>
        </div>
      </div>
    </section>
  )
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto w-full max-w-5xl px-5 py-8">
        <div className="flex items-start gap-3 rounded-2xl border border-border bg-secondary/50 p-4">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <p className="text-xs leading-relaxed text-muted-foreground">
            This is an independent student project and is not officially
            affiliated with VIT-AP.
          </p>
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Simple. Nearby. Student.
        </p>
      </div>
    </footer>
  )
}
