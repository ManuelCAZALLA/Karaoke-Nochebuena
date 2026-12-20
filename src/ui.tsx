import type { ButtonHTMLAttributes, ReactNode } from 'react'

export function Screen({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <main className="relative min-h-dvh overflow-hidden px-4 pb-10 pt-6">
      <Snowfall />
      <div className={`relative mx-auto w-full ${wide ? 'max-w-2xl' : 'max-w-md'}`}>{children}</div>
    </main>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-3xl border border-white/25 bg-white/95 p-5 shadow-xl shadow-black/20 ${className}`}
    >
      {children}
    </section>
  )
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'gold' | 'ghost' | 'danger'
  full?: boolean
}

export function Button({
  variant = 'primary',
  full = false,
  className = '',
  children,
  ...props
}: ButtonProps) {
  const variants = {
    primary: 'bg-noel-red text-white hover:bg-red-800 active:bg-red-900',
    gold: 'bg-noel-gold text-noel-green hover:bg-amber-300 active:bg-amber-400',
    ghost: 'bg-white/15 text-white ring-1 ring-white/40 hover:bg-white/25',
    danger: 'bg-white text-red-800 ring-1 ring-red-200 hover:bg-red-50',
  }
  return (
    <button
      {...props}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${full ? 'w-full' : ''} ${className}`}
    >
      {children}
    </button>
  )
}

export function Badge({ children, tone = 'red' }: { children: ReactNode; tone?: 'red' | 'green' | 'gold' | 'gray' }) {
  const tones = {
    red: 'bg-red-100 text-red-800',
    green: 'bg-green-100 text-green-800',
    gold: 'bg-amber-100 text-amber-900',
    gray: 'bg-slate-100 text-slate-700',
  }
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${tones[tone]}`}>
      {children}
    </span>
  )
}

export function ConnectionBadge({ fromCache, error }: { fromCache: boolean; error?: string | null }) {
  if (error || fromCache) {
    return (
      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
        ⚠️ Sin conexión
      </span>
    )
  }
  return (
    <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800">
      ● En directo
    </span>
  )
}

export function Title({ children, subtitle }: { children: ReactNode; subtitle?: string }) {
  return (
    <header className="mb-5 text-center text-white">
      <h1 className="text-3xl font-black drop-shadow-sm sm:text-4xl">{children}</h1>
      {subtitle && <p className="mt-2 text-sm text-white/85">{subtitle}</p>}
    </header>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-noel-green/70">
        {label}
      </span>
      {children}
    </label>
  )
}

export const inputClass =
  'min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 text-base text-noel-green outline-none focus:border-noel-red focus:ring-2 focus:ring-noel-red/20'

function Snowfall() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: 14 }, (_, i) => (
        <span
          key={i}
          className="absolute top-[-5%] text-white/40"
          style={{
            left: `${(i * 37) % 100}%`,
            fontSize: `${10 + (i % 5) * 4}px`,
            animation: `snow ${9 + (i % 6)}s linear ${(i % 7) * -2}s infinite`,
          }}
        >
          ❄
        </span>
      ))}
    </div>
  )
}
