import { apiClient } from '../../../lib/api-client.ts'
import {
  toFinancialSummary,
  type FinancialSummary,
  type FinancialSummaryQueryParams,
  type WalletTransactionsPage,
  type WalletTransactionsQueryParams,
} from '../types/index.ts'
import { financialSummaryEnvelopeSchema } from './schemas.ts'
import { getWalletTransactions } from './wallet-api.ts'

export async function getFinancialSummary(
  params?: FinancialSummaryQueryParams,
): Promise<FinancialSummary> {
  const queryParams: Record<string, string | undefined> = {
    fromDate: params?.fromDate || undefined,
    toDate: params?.toDate || undefined,
  }

  const raw = await apiClient.get<unknown>('/wallets/me/financial-summary', {
    params: queryParams,
  })
  const parsed = financialSummaryEnvelopeSchema.parse(raw)
  return toFinancialSummary(parsed.data)
}

export async function getFinancialTransactions(
  params?: WalletTransactionsQueryParams,
): Promise<WalletTransactionsPage> {
  return getWalletTransactions(params)
}
