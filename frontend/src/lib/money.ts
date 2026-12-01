import Decimal from 'decimal.js'

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP })

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩'

export function sanitizeMoneyInput(raw: string): string {
  const folded = raw
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/[٫,]/g, '.')

  let cleaned = ''
  let hasDot = false
  let decimals = 0

  for (const ch of folded) {
    if (ch >= '0' && ch <= '9') {
      if (hasDot) {
        if (decimals >= 2) continue
        decimals += 1
      }
      cleaned += ch
    } else if (ch === '.' && !hasDot) {
      hasDot = true
      cleaned += cleaned.length === 0 ? '0.' : '.'
    }
  }

  return cleaned
}

export function normalizeEgp(input: string): string {
  let folded = input.trim().replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
  folded = folded.replace('٫', '.')
  if (/^\d+,\d{1,2}$/.test(folded)) folded = folded.replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(folded)) {
    throw new Error('Enter an amount in Egyptian pounds with up to 2 decimals')
  }
  return new Decimal(folded).toFixed(2)
}

export function formatEgp(amount: string): string {
  const fixed = new Decimal(amount).toFixed(2)
  const negative = fixed.startsWith('-')
  const [whole, frac] = (negative ? fixed.slice(1) : fixed).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${negative ? '-' : ''}${grouped}.${frac} ج.م`
}

export function addEgp(left: string, right: string): string {
  return new Decimal(left).plus(right).toFixed(2)
}

export function lineTotal(unitPrice: string, qty: number): string {
  return new Decimal(unitPrice).times(qty).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2)
}

export function calculateTotals(
  lines: { unitPrice: string; qty: number }[],
  discount: string,
): { subtotal: string; discount: string; total: string } {
  if (lines.length === 0) throw new Error('Cart is empty')
  const subtotal = lines.reduce(
    (sum, line) => sum.plus(lineTotal(line.unitPrice, line.qty)),
    new Decimal(0),
  )
  const discountAmount = new Decimal(normalizeEgp(discount))
  if (discountAmount.greaterThan(subtotal)) {
    throw new Error('Discount cannot exceed subtotal')
  }
  return {
    subtotal: subtotal.toFixed(2),
    discount: discountAmount.toFixed(2),
    total: subtotal.minus(discountAmount).toFixed(2),
  }
}

export function calculateChange(total: string, received: string): string {
  const totalAmount = new Decimal(normalizeEgp(total))
  const receivedAmount = new Decimal(normalizeEgp(received))
  if (receivedAmount.lessThan(totalAmount)) {
    throw new Error('Amount received is less than the total')
  }
  return receivedAmount.minus(totalAmount).toFixed(2)
}
