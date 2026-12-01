import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { receiptSettingsQueryOptions, saveReceiptSettings } from '../../api/resources.ts'
import { Receipt, type ReceiptData } from '../../components/Receipt.tsx'
import { receiptSettingsSchema } from '../../lib/schemas.ts'
import type { ReceiptSettings } from '../../types/domain.ts'

type TemplateValues = z.infer<typeof receiptSettingsSchema>

const SAMPLE_RECEIPT: ReceiptData = {
  id: 1,
  receiptNo: 1042,
  subtotal: '160.00',
  discount: '10.00',
  total: '150.00',
  paymentMethod: 'cash',
  amountReceived: '200.00',
  changeGiven: '50.00',
  customerName: 'كريم محمود',
  createdAt: '2026-12-01T10:30:00.000Z',
  updatedById: null,
  updatedBy: null,
  updatedAt: null,
  items: [
    { productId: 1, nameSnapshot: 'قص شعر كلاسيك', unitPrice: '100.00', qty: 1, lineTotal: '100.00' },
    { productId: 2, nameSnapshot: 'تحديد دقن', unitPrice: '60.00', qty: 1, lineTotal: '60.00' },
  ],
  prints: [],
}

const DEFAULT_VALUES: TemplateValues = {
  shopName: 'صالون القمة',
  address: '١٢ شارع التحرير، القاهرة',
  phone: '01000000000',
  logoText: 'PQ',
  footer: 'شكراً لزيارتكم',
  taxNumber: '',
  showAddress: true,
  showPhone: true,
  showTaxNumber: false,
  showFooter: true,
  showLogo: true,
  paperWidth: 80,
}

export function ReceiptTemplatePage() {
  const queryClient = useQueryClient()
  const [savedNotice, setSavedNotice] = useState(false)

  const shopNameId = useId()
  const logoTextId = useId()
  const addressId = useId()
  const phoneId = useId()
  const taxNumberId = useId()
  const footerId = useId()

  const settingsQuery = useQuery(receiptSettingsQueryOptions())

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors },
  } = useForm<TemplateValues>({
    resolver: zodResolver(receiptSettingsSchema),
    defaultValues: DEFAULT_VALUES,
  })

  useEffect(() => {
    if (settingsQuery.data) {
      reset(settingsQuery.data)
    }
  }, [settingsQuery.data, reset])

  const watched = useWatch({ control }) as Partial<ReceiptSettings>
  const previewSettings: ReceiptSettings = {
    ...DEFAULT_VALUES,
    ...watched,
    paperWidth: watched.paperWidth === 58 ? 58 : 80,
  }

  const saveMutation = useMutation({
    mutationFn: (values: TemplateValues) => saveReceiptSettings(values),
    onSuccess: (updated) => {
      queryClient.setQueryData(['receipt-settings'], updated)
      reset(updated)
      setSavedNotice(true)
    },
  })

  if (settingsQuery.isLoading) {
    return (
      <div className="nc-card p-8 text-center" role="status">
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          جاري تحميل تصميم الفاتورة…
        </p>
      </div>
    )
  }

  if (settingsQuery.isError) {
    return (
      <div className="nc-card flex items-center justify-between gap-4 p-6" role="alert">
        <p className="text-sm font-medium" style={{ color: 'var(--danger)' }}>
          {settingsQuery.error instanceof Error ? settingsQuery.error.message : 'تعذر تحميل الإعدادات'}
        </p>
        <button
          type="button"
          onClick={() => void settingsQuery.refetch()}
          className="nc-control px-4 text-sm font-semibold text-white"
          style={{ backgroundColor: 'var(--ink)' }}
        >
          إعادة المحاولة
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--ink)' }}>
          تصميم الفاتورة
        </h1>
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          خصّص بيانات الصالون ومقاس الورق الحراري والعناصر الظاهرة مع معاينة مباشرة.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit((values) => {
            setSavedNotice(false)
            saveMutation.mutate(values)
          })}
          className="nc-card space-y-4 p-6 lg:col-span-7"
          noValidate
        >
          {saveMutation.isError ? (
            <div
              role="alert"
              className="rounded-xl border px-3 py-2 text-xs font-medium"
              style={{ borderColor: 'var(--danger)', backgroundColor: '#fef3f2', color: 'var(--danger)' }}
            >
              {saveMutation.error instanceof Error ? saveMutation.error.message : 'تعذر حفظ الإعدادات'}
            </div>
          ) : null}

          {savedNotice ? (
            <div
              role="status"
              className="rounded-xl border px-3 py-2 text-xs font-bold"
              style={{ borderColor: 'var(--sales)', backgroundColor: '#ecfdf3', color: 'var(--sales)' }}
            >
              تم حفظ تصميم الفاتورة بنجاح.
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={shopNameId} className="mb-1 block text-sm font-semibold">
                اسم الصالون
              </label>
              <input
                id={shopNameId}
                type="text"
                dir="auto"
                {...register('shopName')}
                className="nc-control w-full border px-3.5 text-sm"
                style={{ borderColor: errors.shopName ? 'var(--danger)' : 'var(--line)' }}
              />
              {errors.shopName ? (
                <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>
                  {errors.shopName.message}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor={logoTextId} className="mb-1 block text-sm font-semibold">
                نص الشعار المختصر
              </label>
              <input
                id={logoTextId}
                type="text"
                dir="auto"
                {...register('logoText')}
                className="nc-control w-full border px-3.5 text-sm"
                style={{ borderColor: errors.logoText ? 'var(--danger)' : 'var(--line)' }}
              />
            </div>

            <div>
              <label htmlFor={addressId} className="mb-1 block text-sm font-semibold">
                العنوان
              </label>
              <input
                id={addressId}
                type="text"
                dir="auto"
                {...register('address')}
                className="nc-control w-full border px-3.5 text-sm"
                style={{ borderColor: 'var(--line)' }}
              />
            </div>

            <div>
              <label htmlFor={phoneId} className="mb-1 block text-sm font-semibold">
                رقم الهاتف
              </label>
              <input
                id={phoneId}
                type="text"
                dir="ltr"
                {...register('phone')}
                className="nc-control tabular-nums w-full border px-3.5 text-sm"
                style={{ borderColor: 'var(--line)' }}
              />
            </div>

            <div>
              <label htmlFor={taxNumberId} className="mb-1 block text-sm font-semibold">
                الرقم الضريبي
              </label>
              <input
                id={taxNumberId}
                type="text"
                dir="ltr"
                {...register('taxNumber')}
                className="nc-control tabular-nums w-full border px-3.5 text-sm"
                style={{ borderColor: 'var(--line)' }}
              />
            </div>

            <div>
              <label htmlFor={footerId} className="mb-1 block text-sm font-semibold">
                رسالة أسفل الفاتورة
              </label>
              <input
                id={footerId}
                type="text"
                dir="auto"
                {...register('footer')}
                className="nc-control w-full border px-3.5 text-sm"
                style={{ borderColor: 'var(--line)' }}
              />
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-semibold">عرض ورق الطابعة</span>
            <div className="grid grid-cols-2 gap-3">
              {([80, 58] as const).map((width) => {
                const selected = previewSettings.paperWidth === width
                return (
                  <button
                    key={width}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setValue('paperWidth', width, { shouldDirty: true })}
                    className="nc-control border text-sm font-bold"
                    style={{
                      backgroundColor: selected ? 'var(--accent-soft)' : 'var(--surface)',
                      borderColor: selected ? 'var(--accent)' : 'var(--line)',
                      color: selected ? 'var(--accent)' : 'var(--text)',
                    }}
                  >
                    ورق حراري {width} مم
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 border-t pt-4 sm:grid-cols-2" style={{ borderColor: 'var(--line)' }}>
            {(
              [
                ['showLogo', 'إظهار الشعار'],
                ['showAddress', 'إظهار العنوان'],
                ['showPhone', 'إظهار الهاتف'],
                ['showTaxNumber', 'إظهار الرقم الضريبي'],
                ['showFooter', 'إظهار التذييل'],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="flex min-h-[44px] items-center gap-3 text-sm font-medium">
                <input type="checkbox" {...register(field)} className="h-5 w-5" />
                {label}
              </label>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="nc-control px-6 text-sm font-bold text-white disabled:opacity-50"
              style={{ backgroundColor: 'var(--ink)' }}
            >
              {saveMutation.isPending ? 'جاري الحفظ…' : 'حفظ التصميم'}
            </button>
          </div>
        </form>

        <div className="space-y-3 lg:col-span-5">
          <h2 className="text-sm font-bold" style={{ color: 'var(--muted)' }}>
            معاينة مباشرة ({previewSettings.paperWidth} مم)
          </h2>
          <div className="rounded-2xl border border-dashed p-4" style={{ borderColor: 'var(--line)' }}>
            <Receipt receipt={SAMPLE_RECEIPT} settings={previewSettings} printable={false} />
          </div>
        </div>
      </div>
    </div>
  )
}
