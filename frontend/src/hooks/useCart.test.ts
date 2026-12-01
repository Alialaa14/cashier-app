import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useCart } from './useCart.ts'

const haircut = { id: 1, name: 'قص شعر', price: '80.00' }
const beard = { id: 2, name: 'تحديد دقن', price: '45.50' }

describe('useCart (single service per customer)', () => {
  it('adds unique services with qty 1, toggles, removes, and sanitizes discount', () => {
    const { result } = renderHook(() => useCart())

    act(() => {
      result.current.addItem(haircut)
      result.current.addItem(haircut) // duplicate ignored — no counter
      result.current.addItem(beard)
    })

    expect(result.current.items).toHaveLength(2)
    expect(result.current.items.every((item) => item.qty === 1)).toBe(true)
    expect(result.current.totals).toEqual({
      subtotal: '125.50',
      discount: '0.00',
      total: '125.50',
      error: null,
    })

    act(() => {
      result.current.setDiscount('abc10.50xyz')
    })

    expect(result.current.discount).toBe('10.50')
    expect(result.current.totals).toEqual({
      subtotal: '125.50',
      discount: '10.50',
      total: '115.00',
      error: null,
    })

    act(() => {
      result.current.toggleItem(beard)
    })
    expect(result.current.items).toHaveLength(1)

    act(() => {
      result.current.removeItem(haircut.id)
    })
    expect(result.current.items).toHaveLength(0)
    expect(result.current.totals.total).toBe('0.00')
  })

  it('reuses one idempotency key until cleared, then mints a new key', () => {
    const { result } = renderHook(() => useCart())
    const initialKey = result.current.idempotencyKey

    act(() => {
      result.current.addItem(haircut)
      result.current.setDiscount('10.00')
    })

    expect(result.current.idempotencyKey).toBe(initialKey)

    act(() => {
      result.current.clear()
    })

    expect(result.current.items).toHaveLength(0)
    expect(result.current.discount).toBe('0.00')
    expect(result.current.idempotencyKey).not.toBe(initialKey)
  })
})
