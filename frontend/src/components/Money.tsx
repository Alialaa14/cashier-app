import { formatEgp } from '../lib/money.ts'

export type MoneyTone = 'default' | 'sales' | 'danger' | 'warning'

type MoneyProps = {
  amount: string
  tone?: MoneyTone
  className?: string
}

const TONE_COLOR: Record<MoneyTone, string> = {
  default: 'inherit',
  sales: 'var(--sales)',
  danger: 'var(--danger)',
  warning: 'var(--warning)',
}

export function Money({ amount, tone = 'default', className = '' }: MoneyProps) {
  return (
    <span
      className={`tabular-nums font-semibold ${className}`.trim()}
      style={{ color: TONE_COLOR[tone] }}
    >
      {formatEgp(amount)}
    </span>
  )
}
