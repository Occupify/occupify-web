import { useCallback } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { getFinancialSummary, getFinancialTransactions } from '../api'
import {
  isWalletNotFoundError,
  type FinancialFilterState,
  type FinancialSummaryQueryParams,
  type WalletTransactionsQueryParams,
} from '../types'

const PENDING_REFETCH_INTERVAL_MS = 10_000

export const financialKeys = {
  all: ['financial-history'] as const,
  summary: (params?: FinancialSummaryQueryParams) =>
    [...financialKeys.all, 'summary', params ?? {}] as const,
  transactions: (params?: WalletTransactionsQueryParams) =>
    [...financialKeys.all, 'transactions', params ?? {}] as const,
}

export function useFinancialHistory(filter?: FinancialFilterState, page = 0, size = 10) {
  const queryClient = useQueryClient()

  const summaryParams: FinancialSummaryQueryParams = {
    fromDate: filter?.startDate || undefined,
    toDate: filter?.endDate || undefined,
  }

  const transactionParams: WalletTransactionsQueryParams = {
    direction: filter?.filterType ?? 'all',
    status: filter?.status && filter.status !== 'ALL' ? filter.status : undefined,
    fromDate: filter?.startDate || undefined,
    toDate: filter?.endDate || undefined,
    page,
    size,
  }

  const summaryQuery = useQuery({
    queryKey: financialKeys.summary(summaryParams),
    queryFn: () => getFinancialSummary(summaryParams),
    placeholderData: keepPreviousData,
    refetchInterval: (query) => {
      if (isWalletNotFoundError(query.state.error)) return false
      const cachedTxPage = queryClient.getQueryData<{
        items?: Array<{ rawStatus?: string }>
      }>(financialKeys.transactions(transactionParams))
      const hasPendingTx = cachedTxPage?.items?.some((item) => item.rawStatus === 'PENDING')
      return hasPendingTx ? PENDING_REFETCH_INTERVAL_MS : false
    },
  })

  const walletNotFound = isWalletNotFoundError(summaryQuery.error)

  const transactionsQuery = useQuery({
    queryKey: financialKeys.transactions(transactionParams),
    queryFn: () => getFinancialTransactions(transactionParams),
    enabled: !walletNotFound,
    placeholderData: keepPreviousData,
    refetchInterval: (query) => {
      if (walletNotFound) return false
      const hasPendingTx = query.state.data?.items?.some((item) => item.rawStatus === 'PENDING')
      return hasPendingTx ? PENDING_REFETCH_INTERVAL_MS : false
    },
  })

  const refetchAll = useCallback(async () => {
    await Promise.all([summaryQuery.refetch(), transactionsQuery.refetch()])
  }, [summaryQuery, transactionsQuery])

  const summary = summaryQuery.data
  const transactionsPage = transactionsQuery.data ?? {
    items: [],
    page,
    size,
    totalElements: 0,
    totalPages: 0,
    last: true,
  }

  return {
    transactions: transactionsPage.items,
    pagination: {
      page: transactionsPage.page,
      size: transactionsPage.size,
      totalElements: transactionsPage.totalElements,
      totalPages: transactionsPage.totalPages,
      last: transactionsPage.last,
    },
    cashflowMonths: summary?.monthly ?? [],
    totalIn: summary?.totalDeposit ?? 0,
    totalOut: summary?.totalWithdrawal ?? 0,
    netBalance: summary?.netFlow ?? 0,
    walletNotFound,
    isLoading: summaryQuery.isLoading || (!walletNotFound && transactionsQuery.isLoading),
    isLoadingSummary: summaryQuery.isLoading,
    isLoadingTransactions: transactionsQuery.isLoading,
    isFetchingTransactions: transactionsQuery.isFetching,
    summaryError: summaryQuery.error,
    transactionsError: transactionsQuery.error,
    error: summaryQuery.error || transactionsQuery.error,
    refetchAll,
  }
}
