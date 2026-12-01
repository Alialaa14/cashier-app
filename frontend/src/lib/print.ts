async function waitForPaint(): Promise<void> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready
    } catch {
      // Ignore font readiness failures and continue printing.
    }
  }

  if (typeof requestAnimationFrame === 'function') {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    })
  }
}

export async function printReceipt(): Promise<void> {
  await waitForPaint()

  if (window.electronAPI?.printReceipt) {
    await window.electronAPI.printReceipt()
    return
  }

  window.print()
}
