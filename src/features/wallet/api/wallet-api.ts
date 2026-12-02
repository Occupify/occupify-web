import { apiClient } from '../../../lib/api-client.ts'
import {
  toWalletSummary,
  toWalletTransaction,
  type DepositPayload,
  type WalletSummary,
  type WalletTransaction,
  type WalletTransactionsPage,
  type WalletTransactionsQueryParams,
  type WithdrawPayload,
} from '../types/index.ts'
import {
  createDepositRequestSchema,
  createWithdrawalRequestSchema,
  walletEnvelopeSchema,
  walletOperationEnvelopeSchema,
  walletTransactionsPageEnvelopeSchema,
} from './schemas.ts'

export async function getMyWallet(): Promise<WalletSummary> {
  const raw = await apiClient.get<unknown>('/wallets/me')
  const parsed = walletEnvelopeSchema.parse(raw)
  return toWalletSummary(parsed.data)
}

export async function createDeposit(payload: DepositPayload): Promise<WalletTransaction> {
  const validatedPayload = createDepositRequestSchema.parse(payload)
  const raw = await apiClient.post<unknown>('/wallets/me/deposits', validatedPayload)
  const parsed = walletOperationEnvelopeSchema.parse(raw)
  return toWalletTransaction(parsed.data)
}

export async function createWithdrawal(payload: WithdrawPayload): Promise<WalletTransaction> {
  const validatedPayload = createWithdrawalRequestSchema.parse(payload)
  const raw = await apiClient.post<unknown>('/wallets/me/withdrawals', validatedPayload)
  const parsed = walletOperationEnvelopeSchema.parse(raw)
  return toWalletTransaction(parsed.data)
}

export async function getWalletOperation(operationId: string): Promise<WalletTransaction> {
  const raw = await apiClient.get<unknown>(
    `/wallets/me/operations/${encodeURIComponent(operationId)}`,
  )
  const parsed = walletOperationEnvelopeSchema.parse(raw)
  return toWalletTransaction(parsed.data)
}

export async function getWalletTransactions(
  params?: WalletTransactionsQueryParams,
): Promise<WalletTransactionsPage> {
  const queryParams: Record<string, string | number | undefined> = {
    direction: params?.direction ?? 'all',
    status: params?.status || undefined,
    fromDate: params?.fromDate || undefined,
    toDate: params?.toDate || undefined,
    page: params?.page ?? 0,
    size: params?.size ?? 20,
  }

  const raw = await apiClient.get<unknown>('/wallets/me/transactions', {
    params: queryParams,
  })
  const parsed = walletTransactionsPageEnvelopeSchema.parse(raw)

  return {
    items: parsed.data.items.map(toWalletTransaction),
    page: parsed.data.page,
    size: parsed.data.size,
    totalElements: parsed.data.totalElements,
    totalPages: parsed.data.totalPages,
    last: parsed.data.last,
  }
}

export interface PollWalletOperationOptions {
  intervalMs?: number
  maxAttempts?: number
  signal?: AbortSignal
  onUpdate?: (operation: WalletTransaction) => void
}

export interface PollWalletOperationResult {
  operation: WalletTransaction
  timedOut: boolean
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Polling aborted', 'AbortError'))
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(new DOMException('Polling aborted', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

export async function pollWalletOperation(
  operationId: string,
  options: PollWalletOperationOptions = {},
): Promise<PollWalletOperationResult> {
  const intervalMs = options.intervalMs ?? 2_000
  const maxAttempts = options.maxAttempts ?? 15
  const { signal, onUpdate } = options

  let latest = await getWalletOperation(operationId)
  onUpdate?.(latest)
  if (latest.rawStatus !== 'PENDING') {
    return { operation: latest, timedOut: false }
  }

  for (let attempt = 1; attempt < maxAttempts; attempt++) {
    await sleep(intervalMs, signal)
    latest = await getWalletOperation(operationId)
    onUpdate?.(latest)
    if (latest.rawStatus !== 'PENDING') {
      return { operation: latest, timedOut: false }
    }
  }

  return { operation: latest, timedOut: true }
}
