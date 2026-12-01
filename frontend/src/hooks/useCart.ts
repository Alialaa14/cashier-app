import { useCallback, useMemo, useState } from 'react'
import { addEgp, calculateTotals, sanitizeMoneyInput } from '../lib/money.ts'
import type { Product } from '../types/domain.ts'

export type CartItem = {
  productId: number
  name: string
  unitPrice: string
  qty: 1
}

function createKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function useCart(initial?: { items?: CartItem[]; discount?: string }) {
  const [items, setItems] = useState<CartItem[]>(() => initial?.items ?? [])
  const [discount, setDiscountState] = useState(() =>
    initial?.discount !== undefined ? sanitizeMoneyInput(initial.discount) : '0.00',
  )
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => createKey())

  const addItem = useCallback((product: Pick<Product, 'id' | 'name' | 'price'>) => {
    setItems((prev) => {
      if (prev.some((item) => item.productId === product.id)) {
        return prev
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          unitPrice: product.price,
          qty: 1,
        },
      ]
    })
  }, [])

  const toggleItem = useCallback((product: Pick<Product, 'id' | 'name' | 'price'>) => {
    setItems((prev) => {
      if (prev.some((item) => item.productId === product.id)) {
        return prev.filter((item) => item.productId !== product.id)
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          unitPrice: product.price,
          qty: 1,
        },
      ]
    })
  }, [])

  const removeItem = useCallback((productId: number) => {
    setItems((prev) => prev.filter((item) => item.productId !== productId))
  }, [])

  const setDiscount = useCallback((raw: string) => {
    setDiscountState(sanitizeMoneyInput(raw))
  }, [])

  const clear = useCallback(() => {
    setItems([])
    setDiscountState('0.00')
    setIdempotencyKey(createKey())
  }, [])

  const totals = useMemo(() => {
    if (items.length === 0) {
      return { subtotal: '0.00', discount: '0.00', total: '0.00', error: null as string | null }
    }
    try {
      const result = calculateTotals(
        items.map((item) => ({ unitPrice: item.unitPrice, qty: 1 })),
        discount.trim() === '' || discount.trim() === '.' ? '0' : discount,
      )
      return { ...result, error: null as string | null }
    } catch (error) {
      const subtotal = items.reduce((acc, item) => addEgp(acc, item.unitPrice), '0.00')
      return {
        subtotal,
        discount: '0.00',
        total: subtotal,
        error: error instanceof Error ? error.message : 'خصم غير صالح',
      }
    }
  }, [items, discount])

  return {
    items,
    discount,
    idempotencyKey,
    totals,
    addItem,
    toggleItem,
    removeItem,
    setDiscount,
    clear,
  }
}
