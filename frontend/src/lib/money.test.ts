import { describe, expect, it } from 'vitest'
import {
  addEgp,
  calculateChange,
  calculateTotals,
  formatEgp,
  normalizeEgp,
  sanitizeMoneyInput,
} from './money.ts'

describe('money utils (EGP)', () => {
  it('sanitizes money input by stripping words and limiting to 2 decimals', () => {
    expect(sanitizeMoneyInput('abc12.345xyz')).toBe('12.34')
    expect(sanitizeMoneyInput('سعر 50 جنيه')).toBe('50')
    expect(sanitizeMoneyInput('١٢٫٥٠')).toBe('12.50')
    expect(sanitizeMoneyInput('12.3.4')).toBe('12.34')
    expect(sanitizeMoneyInput('.5')).toBe('0.5')
  })

  it('normalizes valid EGP strings to 2 decimal places', () => {
    expect(normalizeEgp('12.5')).toBe('12.50')
    expect(normalizeEgp('80')).toBe('80.00')
    expect(normalizeEgp(' ١٢٫٥ ')).toBe('12.50')
  })

  it('formats EGP amounts with grouped thousands and ج.م suffix', () => {
    expect(formatEgp('12.50')).toBe('12.50 ج.م')
    expect(formatEgp('1250.5')).toBe('1,250.50 ج.م')
  })

  it('rejects invalid inputs and third decimal places', () => {
    expect(() => normalizeEgp('10.005')).toThrow()
    expect(() => normalizeEgp('abc')).toThrow()
    expect(() => normalizeEgp('-5.00')).toThrow()
    expect(() => normalizeEgp('')).toThrow()
  })

  it('adds decimal strings without binary float drift', () => {
    expect(addEgp('0.10', '0.20')).toBe('0.30')
  })

  it('calculates totals and rejects discount above subtotal', () => {
    expect(
      calculateTotals(
        [
          { unitPrice: '80.00', qty: 1 },
          { unitPrice: '40.50', qty: 1 },
        ],
        '20.5',
      ),
    ).toEqual({
      subtotal: '120.50',
      discount: '20.50',
      total: '100.00',
    })

    expect(() => calculateTotals([{ unitPrice: '50.00', qty: 1 }], '60.00')).toThrow()
  })

  it('calculates change and rejects underpayment', () => {
    expect(calculateChange('75.00', '75.00')).toBe('0.00')
    expect(calculateChange('75.00', '100.00')).toBe('25.00')
    expect(() => calculateChange('75.00', '50.00')).toThrow()
  })
})
