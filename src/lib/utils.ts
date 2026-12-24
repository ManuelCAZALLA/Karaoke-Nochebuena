import type { PerformanceStatus, PerformanceType } from '../types'

export function nameKeyOf(name: string) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
}

export function makeAccessCode() {
  const bytes = new Uint32Array(1)
  crypto.getRandomValues(bytes)
  return String(bytes[0] % 1_000_000).padStart(6, '0')
}

export function friendlyError(error: unknown) {
  const code = (error as { code?: string })?.code ?? ''
  if (code.includes('permission-denied')) {
    return 'No se ha podido guardar. Puede que el apodo ya esté en uso o que la sala no esté en la fase correcta.'
  }
  if (code.includes('unavailable') || code.includes('network')) {
    return 'Sin conexión. El cambio se guardará cuando vuelva la red.'
  }
  return error instanceof Error ? error.message : 'Ha ocurrido un error inesperado.'
}

export const typeLabel: Record<PerformanceType, string> = {
  solo: 'Solista',
  duo: 'Dúo',
  group: 'Grupo',
  challenge: 'Reto',
  joke: 'Chiste',
}

export const statusLabel: Record<PerformanceStatus, string> = {
  pending: 'Pendiente',
  revealed: 'Revelada',
  inProgress: 'En curso',
  finished: 'Finalizada',
  skipped: 'Saltada',
}

export function toMillis(value: unknown): number | null {
  if (typeof value === 'number') return value
  if (value && typeof value === 'object' && 'toMillis' in value) {
    const fn = (value as { toMillis?: unknown }).toMillis
    if (typeof fn === 'function') return (fn as () => number).call(value)
  }
  return null
}

export const typeIcon: Record<PerformanceType, string> = {
  solo: '🎤',
  duo: '🎤🎤',
  group: '🎶',
  challenge: '🎩',
  joke: '😂',
}
