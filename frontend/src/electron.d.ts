export {}

declare global {
  interface Window {
    electronAPI?: {
      printReceipt: () => Promise<void>
    }
  }
}
