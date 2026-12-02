import { z } from 'zod'

const finiteNumberSchema = z.union([
  z.number(),
  z
    .string()
    .trim()
    .min(1)
    .refine((value) => !Number.isNaN(Number(value)) && Number.isFinite(Number(value)), {
      message: 'Giá trị số không hợp lệ',
    })
    .transform((value) => Number(value)),
])

export function createWalletEnvelopeSchema<T extends z.ZodType>(dataSchema: T) {
  return z.object({
    httpStatus: z.number().optional(),
    statusCode: z.number().optional(),
    message: z.string().optional().default(''),
    data: dataSchema,
  })
}

export const walletDtoSchema = z.object({
  walletId: z.string(),
  userId: z.string(),
  userEmail: z.string(),
  availableBalance: finiteNumberSchema,
  lockedBalance: finiteNumberSchema,
  withdrawalReservedBalance: finiteNumberSchema,
  currency: z.string().default('VND'),
  updatedAt: z.string(),
})

export const walletEnvelopeSchema = createWalletEnvelopeSchema(walletDtoSchema)

export const walletOperationTypeSchema = z.enum(['DEPOSIT', 'WITHDRAWAL'])
export const walletOperationStatusSchema = z.enum(['PENDING', 'SUCCESS', 'FAILED'])
export const walletOperationDirectionSchema = z.enum(['in', 'out'])

export const walletOperationDtoSchema = z.object({
  id: z.string(),
  type: walletOperationTypeSchema,
  status: walletOperationStatusSchema,
  amount: finiteNumberSchema,
  referenceCode: z.string(),
  createdAt: z.string(),
  simulated: z.boolean().optional().default(true),
  direction: walletOperationDirectionSchema,
  bankCode: z.string().nullable().optional().default(null),
  maskedAccountNumber: z.string().nullable().optional().default(null),
  accountName: z.string().nullable().optional().default(null),
})

export const walletOperationEnvelopeSchema = createWalletEnvelopeSchema(walletOperationDtoSchema)

export const walletTransactionsPageDtoSchema = z.object({
  items: z.array(walletOperationDtoSchema),
  page: z.number().int().min(0),
  size: z.number().int().min(1),
  totalElements: z.number().int().min(0),
  totalPages: z.number().int().min(0),
  last: z.boolean(),
})

export const walletTransactionsPageEnvelopeSchema = createWalletEnvelopeSchema(
  walletTransactionsPageDtoSchema,
)

export const monthlyCashflowDtoSchema = z.object({
  month: z.string(),
  deposit: finiteNumberSchema,
  withdrawal: finiteNumberSchema,
})

export const financialSummaryDtoSchema = z.object({
  totalDeposit: finiteNumberSchema,
  totalWithdrawal: finiteNumberSchema,
  monthly: z.array(monthlyCashflowDtoSchema),
})

export const financialSummaryEnvelopeSchema = createWalletEnvelopeSchema(financialSummaryDtoSchema)

export const createDepositRequestSchema = z.object({
  amount: z
    .number()
    .int('Số tiền nạp phải là số nguyên VND')
    .min(10_000, 'Số tiền nạp tối thiểu là 10.000 ₫'),
})

export const createWithdrawalRequestSchema = z.object({
  amount: z
    .number()
    .int('Số tiền rút phải là số nguyên VND')
    .min(50_000, 'Số tiền rút tối thiểu là 50.000 ₫'),
  bankCode: z
    .string()
    .trim()
    .min(1, 'Vui lòng chọn hoặc nhập mã ngân hàng')
    .max(30, 'Mã ngân hàng tối đa 30 ký tự')
    .transform((value) => value.toUpperCase()),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{6,40}$/, 'Số tài khoản ngân hàng phải gồm 6 đến 40 chữ số'),
  accountName: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tên chủ tài khoản')
    .max(150, 'Tên chủ tài khoản tối đa 150 ký tự'),
})

export const walletErrorResponseSchema = z.object({
  httpStatus: z.number().optional(),
  statusCode: z.number().optional(),
  errorCode: z.string().optional(),
  message: z.string().optional(),
  path: z.string().optional(),
  timestamp: z.string().optional(),
  items: z.record(z.string(), z.array(z.string())).optional(),
})

export type WalletDto = z.infer<typeof walletDtoSchema>
export type WalletOperationType = z.infer<typeof walletOperationTypeSchema>
export type WalletOperationStatus = z.infer<typeof walletOperationStatusSchema>
export type WalletOperationDirection = z.infer<typeof walletOperationDirectionSchema>
export type WalletOperationDto = z.infer<typeof walletOperationDtoSchema>
export type WalletTransactionsPageDto = z.infer<typeof walletTransactionsPageDtoSchema>
export type MonthlyCashflowDto = z.infer<typeof monthlyCashflowDtoSchema>
export type FinancialSummaryDto = z.infer<typeof financialSummaryDtoSchema>
export type CreateDepositRequest = z.infer<typeof createDepositRequestSchema>
export type CreateWithdrawalRequest = z.infer<typeof createWithdrawalRequestSchema>
export type WalletErrorResponseDto = z.infer<typeof walletErrorResponseSchema>
