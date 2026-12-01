import { useEffect, useId, type KeyboardEvent, type RefObject } from 'react'
import { useDebounce } from '../hooks/useDebounce.ts'

type SearchInputProps = {
  value: string
  onChange: (value: string) => void
  onDebouncedChange?: (value: string) => void
  debounceMs?: number
  label: string
  hideLabel?: boolean
  placeholder?: string
  autoFocus?: boolean
  inputRef?: RefObject<HTMLInputElement | null>
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void
  className?: string
}

export function SearchInput({
  value,
  onChange,
  onDebouncedChange,
  debounceMs = 300,
  label,
  hideLabel = false,
  placeholder = 'بحث...',
  autoFocus = false,
  inputRef,
  onKeyDown,
  className = '',
}: SearchInputProps) {
  const id = useId()
  const debounced = useDebounce(value, debounceMs)

  useEffect(() => {
    onDebouncedChange?.(debounced)
  }, [debounced, onDebouncedChange])

  return (
    <div className={className}>
      <label
        htmlFor={id}
        className={hideLabel ? 'sr-only' : 'mb-1.5 block text-sm font-semibold'}
        style={{ color: 'var(--text)' }}
      >
        {label}
      </label>
      <div className="relative flex items-center">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute start-3.5 text-sm"
          style={{ color: 'var(--muted)' }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </span>
        <input
          ref={inputRef}
          id={id}
          type="search"
          dir="auto"
          value={value}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className="nc-control w-full border ps-10 pe-10 text-sm transition-colors"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--line)',
            color: 'var(--text)',
          }}
        />
        {value ? (
          <button
            type="button"
            aria-label="مسح البحث"
            onClick={() => onChange('')}
            className="absolute end-1.5 flex h-9 w-9 items-center justify-center rounded-lg text-sm font-medium hover:opacity-80"
            style={{ color: 'var(--muted)' }}
          >
            ✕
          </button>
        ) : null}
      </div>
    </div>
  )
}
