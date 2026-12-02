import { useCallback } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createDeposit,
  createWithdrawal,
  getMyWallet,
  getWalletTransactions,
  pollWalletOperation,
  type PollWalletOperationOptions,
  type PollWalletOperationResult,
} from '../api'
import {
  isWalletNotFoundError,
  type DepositPayload,
  type WalletTransactionsQueryParams,
  type WithdrawPayload,
} from '../types'
import { financialKeys } from './use-financial-history'

const PENDING_REFETCH_INTERVAL_MS = 10_000

export const walletKeys = {
  all: ['wallet'] as const,
  me: () => [...walletKeys.all, 'me'] as const,
  transactionsAll: () => [...walletKeys.all, 'transactions'] as const,
  transactions: (params?: WalletTransactionsQueryParams) =>
    [...walletKeys.transactionsAll(), params ?? {}] as const,
}

export function useWalletBalance(enabled = true) {
  const walletQuery = useQuery({
    queryKey: walletKeys.me(),
    queryFn: getMyWallet,
    enabled,
    refetchInterval: (query) =>
      (query.state.data?.withdrawalReservedBalance ?? 0) > 0 ? PENDING_REFETCH_INTERVAL_MS : false,
  })

  return {
    wallet: walletQuery.data ?? null,
    availableBalance: walletQuery.data?.availableBalance,
    lockedBalance: walletQuery.data?.lockedBalance ?? 0,
    withdrawalReservedBalance: walletQuery.data?.withdrawalReservedBalance ?? 0,
    isLoading: walletQuery.isLoading,
    error: walletQuery.error,
  }
}

export function useWallet(transactionParams?: WalletTransactionsQueryParams) {
  const queryClient = useQueryClient()

  const walletQuery = useQuery({
    queryKey: walletKeys.me(),
    queryFn: getMyWallet,
    refetchInterval: (query) => {
      if (isWalletNotFoundError(query.state.error)) return false
      if ((query.state.data?.withdrawalReservedBalance ?? 0) > 0) {
        return PENDING_REFETCH_INTERVAL_MS
      }
      const cachedTxPage = queryClient.getQueryData<{
        items?: Array<{ rawStatus?: string }>
      }>(walletKeys.transactions(transactionParams))
      const hasPendingTx = cachedTxPage?.items?.some((item) => item.rawStatus === 'PENDING')
      return hasPendingTx ? PENDING_REFETCH_INTERVAL_MS : false
    },
  })

  const walletNotFound = isWalletNotFoundError(walletQuery.error)

  const transactionsQuery = useQuery({
    queryKey: walletKeys.transactions(transactionParams),
    queryFn: () => getWalletTransactions(transactionParams),
    enabled: !walletNotFound,
    placeholderData: keepPreviousData,
    refetchInterval: (query) => {
      if (walletNotFound) return false
      const hasPendingTx = query.state.data?.items?.some((item) => item.rawStatus === 'PENDING')
      const hasReservedWithdrawal = (walletQuery.data?.withdrawalReservedBalance ?? 0) > 0
      return hasPendingTx || hasReservedWithdrawal ? PENDING_REFETCH_INTERVAL_MS : false
    },
  })

  const invalidateWalletData = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: walletKeys.all }),
      queryClient.invalidateQueries({ queryKey: financialKeys.all }),
    ])
  }, [queryClient])

  const depositMutation = useMutation({
    mutationFn: (payload: DepositPayload) => createDeposit(payload),
    onSuccess: () => {
      void invalidateWalletData()
    },
  })

  const withdrawMutation = useMutation({
    mutationFn: (payload: WithdrawPayload) => createWithdrawal(payload),
    onSuccess: () => {
      void invalidateWalletData()
    },
  })

  const trackOperation = useCallback(
    async (
      operationId: string,
      options?: PollWalletOperationOptions,
    ): Promise<PollWalletOperationResult> => {
      try {
        const result = await pollWalletOperation(operationId, options)
        await invalidateWalletData()
        return result
      } catch (error) {
        await invalidateWalletData()
        throw error
      }
    },
    [invalidateWalletData],
  )

  const refetchAll = useCallback(async () => {
    await Promise.all([walletQuery.refetch(), transactionsQuery.refetch()])
  }, [walletQuery, transactionsQuery])

  const wallet = walletQuery.data ?? null
  const transactionsPage = transactionsQuery.data ?? {
    items: [],
    page: transactionParams?.page ?? 0,
    size: transactionParams?.size ?? 20,
    totalElements: 0,
    totalPages: 0,
    last: true,
  }

  return {
    wallet,
    balance: wallet?.availableBalance ?? 0,
    availableBalance: wallet?.availableBalance ?? 0,
    lockedBalance: wallet?.lockedBalance ?? 0,
    withdrawalReservedBalance: wallet?.withdrawalReservedBalance ?? 0,
    transactions: transactionsPage.items,
    pagination: {
      page: transactionsPage.page,
      size: transactionsPage.size,
      totalElements: transactionsPage.totalElements,
      totalPages: transactionsPage.totalPages,
      last: transactionsPage.last,
    },
    walletNotFound,
    isLoadingWallet: walletQuery.isLoading,
    isLoadingTransactions: transactionsQuery.isLoading,
    isFetchingTransactions: transactionsQuery.isFetching,
    isLoading: walletQuery.isLoading || (!walletNotFound && transactionsQuery.isLoading),
    walletError: walletQuery.error,
    transactionsError: transactionsQuery.error,
    error: walletQuery.error || transactionsQuery.error,
    deposit: depositMutation.mutateAsync,
    isDepositing: depositMutation.isPending,
    withdraw: withdrawMutation.mutateAsync,
    isWithdrawing: withdrawMutation.isPending,
    trackOperation,
    refetchAll,
  }
}
