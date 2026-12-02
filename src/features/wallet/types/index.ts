import { ZodError } from 'zod'
import { ApiError } from '../../../types/api.ts'
import { formatVND } from '../../../utils/format.ts'
import { findBankByCode } from '../api/banks.ts'
import {
  walletErrorResponseSchema,
  type FinancialSummaryDto,
  type MonthlyCashflowDto,
  type WalletDto,
  type WalletOperationDirection,
  type WalletOperationDto,
  type WalletOperationStatus,
  type WalletOperationType,
} from '../api/schemas.ts'

export type WalletTransactionType = 'deposit' | 'withdraw'
export type WalletTransactionStatus = 'success' | 'pending' | 'failed'
export type WalletDirectionFilter = 'all' | 'in' | 'out'
export type WalletStatusFilter = 'ALL' | WalletOperationStatus

export interface BankInfo {
  code: string
  shortName: string
  fullName: string
}

export interface WalletSummary {
  walletId: string
  userId: string
  userEmail: string
  availableBalance: number
  lockedBalance: number
  withdrawalReservedBalance: number
  currency: string
  updatedAt: string
}

export interface WalletTransaction {
  id: string
  type: WalletTransactionType
  rawType: WalletOperationType
  direction: WalletOperationDirection
  title: string
  subtitle: string
  amount: number
  date: string
  isoDate: string
  time: string
  timestamp: string
  createdAt: string
  status: WalletTransactionStatus
  rawStatus: WalletOperationStatus
  code: string
  simulated: boolean
  bankCode: string | null
  bankDisplayName: string | null
  maskedAccountNumber: string | null
  accountName: string | null
}

export interface WalletTransactionsPage {
  items: WalletTransaction[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  last: boolean
}

export interface WalletTransactionsQueryParams {
  direction?: WalletDirectionFilter
  status?: WalletOperationStatus
  fromDate?: string
  toDate?: string
  page?: number
  size?: number
}

export interface CashflowMonthData {
  monthKey: string
  month: string
  year: string
  inAmount: number
  outAmount: number
  netAmount: number
  inVal: number
  outVal: number
  formattedIn: string
  formattedOut: string
  net: string
}

export interface FinancialSummary {
  totalDeposit: number
  totalWithdrawal: number
  netFlow: number
  monthly: CashflowMonthData[]
}

export interface FinancialSummaryQueryParams {
  fromDate?: string
  toDate?: string
}

export interface DepositPayload {
  amount: number
}

export interface WithdrawPayload {
  bankCode: string
  accountNumber: string
  accountName: string
  amount: number
}

export interface FinancialFilterState {
  filterType: WalletDirectionFilter
  status: WalletStatusFilter
  startDate: string
  endDate: string
}

const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh'

export function formatVietnamDateParts(isoTimestamp: string): {
  date: string
  isoDate: string
  time: string
  timestamp: string
} {
  const parsed = new Date(isoTimestamp)
  if (Number.isNaN(parsed.getTime())) {
    return {
      date: '--/--/----',
      isoDate: '',
      time: '--:--',
      timestamp: '--:-- - --/--/----',
    }
  }

  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: VN_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

  const parts = formatter.formatToParts(parsed)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '00'

  const day = get('day')
  const month = get('month')
  const year = get('year')
  const hour = get('hour')
  const minute = get('minute')

  const date = `${day}/${month}/${year}`
  const isoDate = `${year}-${month}-${day}`
  const time = `${hour}:${minute}`
  return {
    date,
    isoDate,
    time,
    timestamp: `${time} - ${date}`,
  }
}

export function mapOperationStatus(status: WalletOperationStatus): WalletTransactionStatus {
  switch (status) {
    case 'SUCCESS':
      return 'success'
    case 'FAILED':
      return 'failed'
    case 'PENDING':
    default:
      return 'pending'
  }
}

export function toWalletSummary(dto: WalletDto): WalletSummary {
  return {
    walletId: dto.walletId,
    userId: dto.userId,
    userEmail: dto.userEmail,
    availableBalance: dto.availableBalance,
    lockedBalance: dto.lockedBalance,
    withdrawalReservedBalance: dto.withdrawalReservedBalance,
    currency: dto.currency || 'VND',
    updatedAt: dto.updatedAt,
  }
}

export function toWalletTransaction(dto: WalletOperationDto): WalletTransaction {
  const isDeposit = dto.type === 'DEPOSIT'
  const dateParts = formatVietnamDateParts(dto.createdAt)
  const matchedBank = findBankByCode(dto.bankCode)
  const bankLabel = matchedBank
    ? `${matchedBank.shortName} (${matchedBank.code})`
    : dto.bankCode || null

  const title = isDeposit
    ? 'Nạp tiền vào ví'
    : bankLabel
      ? `Rút tiền về ${bankLabel}`
      : 'Rút tiền về tài khoản ngân hàng'

  const withdrawDetails = [
    dto.maskedAccountNumber ? `STK: ${dto.maskedAccountNumber}` : null,
    dto.accountName ? dto.accountName : null,
  ]
    .filter(Boolean)
    .join(' • ')

  const subtitle = isDeposit
    ? `SePay Sandbox • Mã GD: ${dto.referenceCode}`
    : withdrawDetails || `SePay Sandbox • Mã GD: ${dto.referenceCode}`

  return {
    id: dto.id,
    type: isDeposit ? 'deposit' : 'withdraw',
    rawType: dto.type,
    direction: dto.direction,
    title,
    subtitle,
    amount: Math.abs(dto.amount),
    date: dateParts.date,
    isoDate: dateParts.isoDate,
    time: dateParts.time,
    timestamp: dateParts.timestamp,
    createdAt: dto.createdAt,
    status: mapOperationStatus(dto.status),
    rawStatus: dto.status,
    code: dto.referenceCode,
    simulated: dto.simulated,
    bankCode: dto.bankCode ?? null,
    bankDisplayName: bankLabel,
    maskedAccountNumber: dto.maskedAccountNumber ?? null,
    accountName: dto.accountName ?? null,
  }
}

export function formatSignedVND(amount: number): string {
  if (amount > 0) return `+${formatVND(amount)}`
  if (amount < 0) return `-${formatVND(amount)}`
  return formatVND(0)
}

export function toCashflowMonthData(dto: MonthlyCashflowDto): CashflowMonthData {
  const match = /^(\d{4})-(\d{2})$/.exec(dto.month.trim())
  const year = match ? match[1] : ''
  const monthNum = match ? Number(match[2]) : NaN
  const monthLabel = Number.isFinite(monthNum) ? `Tháng ${monthNum}` : dto.month

  const inAmount = Math.max(0, dto.deposit)
  const outAmount = Math.max(0, dto.withdrawal)
  const netAmount = inAmount - outAmount

  return {
    monthKey: dto.month,
    month: monthLabel,
    year,
    inAmount,
    outAmount,
    netAmount,
    inVal: Number((inAmount / 1_000_000).toFixed(3)),
    outVal: Number((outAmount / 1_000_000).toFixed(3)),
    formattedIn: inAmount > 0 ? `+${formatVND(inAmount)}` : formatVND(0),
    formattedOut: outAmount > 0 ? `-${formatVND(outAmount)}` : formatVND(0),
    net: formatSignedVND(netAmount),
  }
}

export function toFinancialSummary(dto: FinancialSummaryDto): FinancialSummary {
  const totalDeposit = Math.max(0, dto.totalDeposit)
  const totalWithdrawal = Math.max(0, dto.totalWithdrawal)
  return {
    totalDeposit,
    totalWithdrawal,
    netFlow: totalDeposit - totalWithdrawal,
    monthly: dto.monthly.map(toCashflowMonthData),
  }
}

const VALIDATION_FIELD_LABELS: Record<string, string> = {
  amount: 'Số tiền',
  bankCode: 'Mã ngân hàng',
  accountNumber: 'Số tài khoản',
  accountName: 'Tên chủ tài khoản',
  direction: 'Loại giao dịch',
  status: 'Trạng thái',
  fromDate: 'Từ ngày',
  toDate: 'Đến ngày',
  page: 'Trang',
  size: 'Kích thước trang',
}

export function extractValidationItemsMessage(details: unknown): string | null {
  const parsed = walletErrorResponseSchema.safeParse(details)
  if (!parsed.success || !parsed.data.items) {
    return null
  }
  const entries = Object.entries(parsed.data.items)
    .filter(([, messages]) => Array.isArray(messages) && messages.length > 0)
    .map(([field, messages]) => {
      const label = VALIDATION_FIELD_LABELS[field] ?? field
      return `${label}: ${messages.join(', ')}`
    })
  return entries.length > 0 ? entries.join(' • ') : null
}

export function isWalletNotFoundError(error: unknown): boolean {
  return error instanceof ApiError && error.errorCode === 'PAYMENT_404_001'
}

export function getWalletErrorMessage(error: unknown): string {
  if (error instanceof ZodError) {
    return error.issues[0]?.message || 'Dữ liệu nhập không hợp lệ. Vui lòng kiểm tra lại.'
  }

  if (error instanceof ApiError) {
    switch (error.errorCode) {
      case 'WEB_400_VAL': {
        const detailMsg = extractValidationItemsMessage(error.details)
        return detailMsg
          ? `Dữ liệu không hợp lệ (${detailMsg})`
          : 'Dữ liệu nhập không hợp lệ. Vui lòng kiểm tra lại.'
      }
      case 'WEB_400':
        return 'Yêu cầu hoặc tham số truy vấn không hợp lệ.'
      case 'PAYMENT_400_001':
        return 'Số dư khả dụng không đủ để thực hiện giao dịch rút tiền.'
      case 'PAYMENT_400_005':
        return 'Tham số lọc hoặc giá trị giao dịch không hợp lệ (kiểm tra khoảng ngày, số trang hoặc số tiền).'
      case 'PAYMENT_401_001':
        return 'Xác thực cổng thanh toán SePay không hợp lệ.'
      case 'WEB_401':
      case 'AUTH_SESSION_EXPIRED':
        return 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.'
      case 'PAYMENT_403_001':
        return 'Không thể xác định quyền sở hữu ví cho tài khoản hiện tại.'
      case 'WEB_403':
        return 'Bạn không có quyền thực hiện thao tác này.'
      case 'PAYMENT_404_001':
        return 'Tài khoản của bạn chưa được khởi tạo ví. Vui lòng đảm bảo tài khoản đã được kích hoạt hoặc liên hệ hỗ trợ.'
      case 'PAYMENT_404_002':
        return 'Không tìm thấy giao dịch ví yêu cầu hoặc giao dịch không thuộc tài khoản của bạn.'
      case 'WEB_404':
        return 'Không tìm thấy endpoint dịch vụ ví trên máy chủ.'
      case 'PAYMENT_503_001':
        return 'Dịch vụ SePay Sandbox tạm thời chưa sẵn sàng cấu hình. Vui lòng thử lại sau.'
      case 'WEB_500':
        return 'Hệ thống thanh toán gặp lỗi nội bộ. Vui lòng thử lại sau.'
      case 'NETWORK_ERROR':
        return 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.'
    }

    switch (error.statusCode) {
      case 0:
        return 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.'
      case 400:
        return error.message || 'Yêu cầu không hợp lệ.'
      case 401:
        return 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.'
      case 403:
        return 'Bạn không có quyền truy cập ví này.'
      case 404:
        return error.message || 'Không tìm thấy thông tin ví.'
      case 503:
        return 'Dịch vụ thanh toán tạm thời không khả dụng. Vui lòng thử lại sau.'
      case 504:
        return 'Hết thời gian phản hồi từ dịch vụ thanh toán. Vui lòng thử lại.'
      default:
        return error.message || 'Có lỗi xảy ra khi xử lý giao dịch ví.'
    }
  }

  if (error instanceof Error && error.message) {
    return error.message
  }

  return 'Có lỗi xảy ra khi xử lý yêu cầu ví.'
}
