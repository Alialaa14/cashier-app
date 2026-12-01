import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useEffect } from 'react'
import { describe, expect, it } from 'vitest'
import { api } from '../api/client.ts'
import { server } from '../test/setup.ts'
import { renderWithProviders } from '../test/utils.tsx'
import { GlobalApiLoader } from './Loader.tsx'

function TriggerRequest() {
  useEffect(() => {
    void api('/health').catch(() => {})
  }, [])
  return null
}

describe('GlobalApiLoader', () => {
  it('shows a loader while waiting for an API response and hides it once settled', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })

    server.use(
      http.get('/health', async () => {
        await gate
        return HttpResponse.json({ status: 'ok', database: 'connected' })
      }),
    )

    renderWithProviders(
      <>
        <GlobalApiLoader />
        <TriggerRequest />
      </>,
    )

    expect(await screen.findByTestId('global-api-loader')).toHaveTextContent('جاري جلب البيانات…')

    release()

    await waitFor(() => {
      expect(screen.queryByTestId('global-api-loader')).not.toBeInTheDocument()
    })
  })
})
