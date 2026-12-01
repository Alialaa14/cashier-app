import { formatCairo } from '../lib/dates.ts'
import { formatEgp } from '../lib/money.ts'
import type { Receipt as ReceiptType, ReceiptSettings } from '../types/domain.ts'

export type ReceiptData = Omit<ReceiptType, 'settings'> & {
  settings?: ReceiptSettings
}

type ReceiptProps = {
  receipt: ReceiptData
  settings?: ReceiptSettings
  isReprint?: boolean
  printable?: boolean
}

export function Receipt({ receipt, settings: settingsOverride, isReprint, printable = true }: ReceiptProps) {
  const settings = settingsOverride ?? receipt.settings
  if (!settings) {
    throw new Error('إعدادات الفاتورة مطلوبة لعرض الإيصال')
  }

  const reprint = isReprint ?? receipt.prints.some((entry) => entry.isReprint)
  const widthMm = settings.paperWidth === 58 ? 58 : 80
  const isNarrow = widthMm === 58

  return (
    <>
      {printable ? (
        <style>{`@media print { @page { size: ${widthMm}mm auto; margin: 0; } }`}</style>
      ) : null}
      <article
        id={printable ? 'receipt' : undefined}
        data-paper-width={widthMm}
        dir="rtl"
        className={`nc-card mx-auto ${isNarrow ? 'p-3 text-[11px]' : 'p-4 text-xs'}`}
        style={{
          width: `${widthMm}mm`,
          maxWidth: '100%',
          backgroundColor: 'var(--surface)',
          color: 'var(--text)',
        }}
      >
        {reprint ? (
          <div
            className="mb-2.5 rounded-lg border border-dashed px-2 py-1 text-center text-[11px] font-bold"
            style={{
              borderColor: 'var(--warning)',
              color: 'var(--warning)',
              backgroundColor: '#fffaeb',
            }}
          >
            نسخة معاد طباعتها (REPRINT)
          </div>
        ) : null}

        <header className="border-b border-dashed pb-3 text-center" style={{ borderColor: 'var(--line)' }}>
          {settings.showLogo && settings.logoText ? (
            <div
              className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl border text-sm font-extrabold text-white"
              style={{ backgroundColor: 'var(--ink)', borderColor: 'var(--ink)' }}
            >
              {settings.logoText}
            </div>
          ) : null}
          <h2 dir="auto" className={`${isNarrow ? 'text-sm' : 'text-base'} font-extrabold`} style={{ color: 'var(--ink)' }}>
            {settings.shopName}
          </h2>
          {settings.showAddress && settings.address ? (
            <p dir="auto" className="mt-0.5 text-[11px]" style={{ color: 'var(--muted)' }}>
              {settings.address}
            </p>
          ) : null}
          {settings.showPhone && settings.phone ? (
            <p dir="ltr" className="tabular-nums mt-0.5 text-[11px]" style={{ color: 'var(--muted)' }}>
              {settings.phone}
            </p>
          ) : null}
          {settings.showTaxNumber && settings.taxNumber ? (
            <p className="tabular-nums mt-0.5 text-[11px]" style={{ color: 'var(--muted)' }}>
              الرقم الضريبي: {settings.taxNumber}
            </p>
          ) : null}
        </header>

        <section className="space-y-1 border-b border-dashed py-2.5" style={{ borderColor: 'var(--line)' }}>
          <div className="flex justify-between gap-2">
            <span style={{ color: 'var(--muted)' }}>رقم الفاتورة</span>
            <span className="tabular-nums font-bold">#{receipt.receiptNo}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span style={{ color: 'var(--muted)' }}>التاريخ</span>
            <span className="tabular-nums">{formatCairo(receipt.createdAt)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span style={{ color: 'var(--muted)' }}>طريقة الدفع</span>
            <span className="font-semibold">{receipt.paymentMethod === 'card' ? 'بطاقة' : 'نقدي'}</span>
          </div>
          {receipt.customerName ? (
            <div className="flex justify-between gap-2">
              <span style={{ color: 'var(--muted)' }}>العميل</span>
              <span dir="auto" className="font-medium">
                {receipt.customerName}
              </span>
            </div>
          ) : null}
        </section>

        <section className="border-b border-dashed py-2.5" style={{ borderColor: 'var(--line)' }}>
          <div className="mb-1.5 flex justify-between border-b pb-1 text-[11px] font-bold" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
            <span>الخدمة</span>
            <span>السعر</span>
          </div>
          <ul className="space-y-1.5">
            {receipt.items.map((item, idx) => (
              <li key={`${item.nameSnapshot}-${idx}`} className="flex items-start justify-between gap-2">
                <p dir="auto" className="min-w-0 flex-1 font-semibold leading-snug">
                  {item.nameSnapshot}
                </p>
                <span className="tabular-nums shrink-0 font-semibold">{formatEgp(item.lineTotal)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-1 py-2.5">
          <div className="flex justify-between">
            <span style={{ color: 'var(--muted)' }}>المجموع الفرعي</span>
            <span className="tabular-nums">{formatEgp(receipt.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span style={{ color: 'var(--muted)' }}>الخصم</span>
            <span className="tabular-nums">{formatEgp(receipt.discount)}</span>
          </div>
          <div
            className={`mt-1 flex justify-between border-t border-dashed pt-1.5 font-extrabold ${isNarrow ? 'text-xs' : 'text-sm'}`}
            style={{ borderColor: 'var(--line)', color: 'var(--ink)' }}
          >
            <span>الإجمالي</span>
            <span className="tabular-nums">{formatEgp(receipt.total)}</span>
          </div>
          <div className="flex justify-between pt-0.5">
            <span style={{ color: 'var(--muted)' }}>المدفوع</span>
            <span className="tabular-nums">{formatEgp(receipt.amountReceived)}</span>
          </div>
          <div className="flex justify-between">
            <span style={{ color: 'var(--muted)' }}>الباقي</span>
            <span className="tabular-nums font-bold">{formatEgp(receipt.changeGiven)}</span>
          </div>
        </section>

        {settings.showFooter && settings.footer ? (
          <footer
            dir="auto"
            className="border-t border-dashed pt-2.5 text-center text-[11px]"
            style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}
          >
            {settings.footer}
          </footer>
        ) : null}
      </article>
    </>
  )
}
