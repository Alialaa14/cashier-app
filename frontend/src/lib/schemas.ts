import { z } from 'zod'

export const EGP_REGEX = /^\d+(\.\d{1,2})?$/

export const egpStringSchema = z
  .string()
  .trim()
  .regex(EGP_REGEX, 'أدخل مبلغاً صحيحاً بالجنيه المصري (بحد أقصى رقمين عشريين مثل 50.00)')

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'اسم المستخدم مطلوب'),
  password: z.string().min(1, 'كلمة المرور مطلوبة'),
})

export const productSchema = z.object({
  name: z.string().trim().min(1, 'اسم الخدمة مطلوب').max(100, 'الاسم يجب ألا يتجاوز 100 حرف'),
  description: z.string().trim().max(500, 'الوصف طويل جداً'),
  price: egpStringSchema,
})

export const createUserSchema = z.object({
  username: z.string().trim().min(3, 'اسم المستخدم يجب أن يكون 3 أحرف على الأقل').max(50),
  fullName: z.string().trim().min(1, 'الاسم الكامل مطلوب').max(100),
  password: z.string().min(6, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل'),
  role: z.enum(['ADMIN', 'EMPLOYEE']),
})

export const updateUserSchema = z.object({
  username: z.string().trim().min(3, 'اسم المستخدم يجب أن يكون 3 أحرف على الأقل').max(50).optional(),
  fullName: z.string().trim().min(1, 'الاسم الكامل مطلوب').max(100),
  password: z
    .string()
    .refine((val) => val.length === 0 || val.length >= 6, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل')
    .optional(),
  role: z.enum(['ADMIN', 'EMPLOYEE']),
  isActive: z.boolean(),
})

export const updateSelfSchema = z
  .object({
    username: z.string().trim().min(3, 'اسم المستخدم يجب أن يكون 3 أحرف على الأقل').max(50),
    fullName: z.string().trim().min(1, 'الاسم الكامل مطلوب').max(100),
    currentPassword: z.string().optional(),
    password: z
      .string()
      .refine((val) => val.length === 0 || val.length >= 6, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل')
      .optional(),
  })

export const expenseSchema = z.object({
  title: z.string().trim().min(1, 'عنوان المصروف مطلوب').max(100),
  amount: egpStringSchema,
  note: z.string().trim().max(500),
  spentAt: z.string().min(1, 'التاريخ مطلوب'),
})

export const receiptSettingsSchema = z.object({
  shopName: z.string().trim().min(1, 'اسم المحل مطلوب').max(100),
  address: z.string().trim().max(200),
  phone: z.string().trim().max(40),
  logoText: z.string().trim().max(12),
  footer: z.string().trim().max(200),
  taxNumber: z.string().trim().max(50),
  showAddress: z.boolean(),
  showPhone: z.boolean(),
  showTaxNumber: z.boolean(),
  showFooter: z.boolean(),
  showLogo: z.boolean(),
  paperWidth: z.union([z.literal(58), z.literal(80)]),
})
