import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowsClockwiseIcon, ChartLineIcon, WarningCircleIcon } from '@phosphor-icons/react'
import {
  DepositModal,
  WalletHeroCard,
  WalletTransactionsList,
  WithdrawModal,
  getWalletErrorMessage,
  useWallet,
  type WalletDirectionFilter,
  type WalletStatusFilter,
  type WalletTransaction,
  type WithdrawPayload,
} from '@/features/wallet'
import { toast } from '@/components/feedback'
import { useAuthStore } from '@/stores'
import { formatVND } from '@/utils'

export interface MyWalletPageProps {
  balance?: number
  transactions?: WalletTransaction[]
  onOpenDeposit?: () => void
  onOpenWithdraw?: () => void
  onBack?: () => void
  onOpenFinancialHistory?: () => void
}

const WALLET_PAGE_SIZE = 10

export function MyWalletPage({
  balance: propBalance,
  transactions: propTransactions,
  onOpenDeposit: propOnOpenDeposit,
  onOpenWithdraw: propOnOpenWithdraw,
  onBack: _onBack,
  onOpenFinancialHistory,
}: MyWalletPageProps = {}) {
  const navigate = useNavigate()
  const authUser = useAuthStore((state) => state.user)

  const [filterDirection, setFilterDirection] = useState<WalletDirectionFilter>('all')
  const [statusFilter, setStatusFilter] = useState<WalletStatusFilter>('ALL')
  const [page, setPage] = useState(0)

  const walletQuery = useWallet({
    direction: filterDirection,
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    page,
    size: WALLET_PAGE_SIZE,
  })

  const currentBalance = propBalance ?? walletQuery.availableBalance
  const currentTransactions = propTransactions ?? walletQuery.transactions

  const [depositModalOpen, setDepositModalOpen] = useState(false)
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false)
  const [activeDepositOp, setActiveDepositOp] = useState<WalletTransaction | null>(null)
  const [depositTimedOut, setDepositTimedOut] = useState(false)
  const [activeWithdrawOp, setActiveWithdrawOp] = useState<WalletTransaction | null>(null)
  const [withdrawTimedOut, setWithdrawTimedOut] = useState(false)

  const pollAbortRef = useRef<AbortController | null>(null)

  const abortActivePolling = () => {
    if (pollAbortRef.current) {
      pollAbortRef.current.abort()
      pollAbortRef.current = null
    }
  }

  useEffect(() => {
    document.title = 'Ví của tôi | Occupify'
    return () => {
      abortActivePolling()
    }
  }, [])

  const handleOpenFinancialHistory = () => {
    if (onOpenFinancialHistory) {
      onOpenFinancialHistory()
    } else {
      navigate('/financial-history', { state: { from: '/wallet' } })
    }
  }

  const handleTriggerDepositModal = () => {
    if (propOnOpenDeposit) {
      propOnOpenDeposit()
    } else {
      abortActivePolling()
      setActiveDepositOp(null)
      setDepositTimedOut(false)
      setDepositModalOpen(true)
    }
  }

  const handleTriggerWithdrawModal = () => {
    if (propOnOpenWithdraw) {
      propOnOpenWithdraw()
    } else {
      abortActivePolling()
      setActiveWithdrawOp(null)
      setWithdrawTimedOut(false)
      setWithdrawModalOpen(true)
    }
  }

  const handleCloseDepositModal = () => {
    abortActivePolling()
    setDepositModalOpen(false)
    setActiveDepositOp(null)
    setDepositTimedOut(false)
  }

  const handleCloseWithdrawModal = () => {
    abortActivePolling()
    setWithdrawModalOpen(false)
    setActiveWithdrawOp(null)
    setWithdrawTimedOut(false)
  }

  const handleSubmitDeposit = async (amount: number) => {
    try {
      const acceptedOp = await walletQuery.deposit({ amount })
      setActiveDepositOp(acceptedOp)
      setDepositTimedOut(false)

      if (acceptedOp.rawStatus === 'SUCCESS') {
        toast.success(`Nạp tiền thành công! Đã cộng +${formatVND(acceptedOp.amount)} vào ví.`)
        return
      }
      if (acceptedOp.rawStatus === 'FAILED') {
        toast.error('Giao dịch nạp tiền sandbox thất bại.')
        return
      }

      abortActivePolling()
      const controller = new AbortController()
      pollAbortRef.current = controller

      try {
        const result = await walletQuery.trackOperation(acceptedOp.id, {
          intervalMs: 2_000,
          maxAttempts: 15,
          signal: controller.signal,
          onUpdate: (updatedOp) => {
            setActiveDepositOp(updatedOp)
          },
        })

        setActiveDepositOp(result.operation)
        setDepositTimedOut(result.timedOut)

        if (result.operation.rawStatus === 'SUCCESS') {
          toast.success(
            `Nạp tiền thành công! Đã cộng +${formatVND(result.operation.amount)} vào ví.`,
          )
        } else if (result.operation.rawStatus === 'FAILED') {
          toast.error('Giao dịch nạp tiền sandbox thất bại.')
        } else if (result.timedOut) {
          toast.info('Lệnh nạp đang chờ hệ thống đối soát tự động (PENDING).')
        }
      } catch (pollErr: unknown) {
        if (pollErr instanceof DOMException && pollErr.name === 'AbortError') {
          return
        }
        setDepositTimedOut(true)
        toast.error(getWalletErrorMessage(pollErr))
      }
    } catch (err: unknown) {
      toast.error(getWalletErrorMessage(err))
    }
  }

  const handleSubmitWithdraw = async (payload: WithdrawPayload) => {
    try {
      const acceptedOp = await walletQuery.withdraw(payload)
      setActiveWithdrawOp(acceptedOp)
      setWithdrawTimedOut(false)

      if (acceptedOp.rawStatus === 'SUCCESS') {
        toast.success(`Đã rút ${formatVND(acceptedOp.amount)} thành công!`)
        return
      }
      if (acceptedOp.rawStatus === 'FAILED') {
        toast.error('Lệnh rút tiền thất bại. Số tiền tạm giữ đã được hoàn lại.')
        return
      }

      abortActivePolling()
      const controller = new AbortController()
      pollAbortRef.current = controller

      try {
        const result = await walletQuery.trackOperation(acceptedOp.id, {
          intervalMs: 2_000,
          maxAttempts: 15,
          signal: controller.signal,
          onUpdate: (updatedOp) => {
            setActiveWithdrawOp(updatedOp)
          },
        })

        setActiveWithdrawOp(result.operation)
        setWithdrawTimedOut(result.timedOut)

        if (result.operation.rawStatus === 'SUCCESS') {
          toast.success(`Đã rút ${formatVND(result.operation.amount)} thành công!`)
        } else if (result.operation.rawStatus === 'FAILED') {
          toast.error('Lệnh rút tiền thất bại. Số tiền tạm giữ đã được hoàn lại vào ví.')
        } else if (result.timedOut) {
          toast.info('Lệnh rút đang ở trạng thái Đang xử lý (PENDING).')
        }
      } catch (pollErr: unknown) {
        if (pollErr instanceof DOMException && pollErr.name === 'AbortError') {
          return
        }
        setWithdrawTimedOut(true)
        toast.error(getWalletErrorMessage(pollErr))
      }
    } catch (err: unknown) {
      toast.error(getWalletErrorMessage(err))
    }
  }

  const handleChangeDirection = (nextDirection: WalletDirectionFilter) => {
    setFilterDirection(nextDirection)
    setPage(0)
  }

  const handleChangeStatus = (nextStatus: WalletStatusFilter) => {
    setStatusFilter(nextStatus)
    setPage(0)
  }

  return (
    <div style={{ minHeight: '100%', background: '#F4F2EE', paddingBottom: 48 }}>
      <div style={{ maxWidth: 1128, margin: '0 auto', padding: '24px 16px' }}>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 20,
          }}
        >
          <div>
            <h1
              style={{
                fontSize: 24,
                fontWeight: 700,
                color: 'rgba(0,0,0,0.90)',
                marginBottom: 4,
                letterSpacing: '-0.015em',
              }}
            >
              Ví của tôi
            </h1>
            <p style={{ fontSize: 14, color: 'rgba(0,0,0,0.60)' }}>
              Quản lý số dư, nạp tiền vào ví và rút tiền mô phỏng qua SePay Sandbox
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenFinancialHistory}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              borderRadius: 9999,
              border: '1px solid rgba(0,0,0,0.15)',
              background: '#fff',
              fontSize: 13,
              fontWeight: 600,
              color: 'rgba(0,0,0,0.75)',
              cursor: 'pointer',
            }}
          >
            <ChartLineIcon size={16} color="#0A66C2" weight="bold" /> Xem lịch sử dòng tiền
          </button>
        </div>

        {/* Error Alert (including PAYMENT_404_001 wallet not provisioned) */}
        {walletQuery.error && (
          <div
            style={{
              marginBottom: 16,
              padding: '14px 18px',
              borderRadius: 10,
              background: walletQuery.walletNotFound ? '#FFFBEB' : '#FEF2F2',
              border: `1px solid ${walletQuery.walletNotFound ? '#FDE68A' : '#FECACA'}`,
              color: walletQuery.walletNotFound ? '#92400E' : '#991B1B',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              fontSize: 13.5,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <WarningCircleIcon size={20} weight="fill" style={{ flexShrink: 0 }} />
              <span>{getWalletErrorMessage(walletQuery.error)}</span>
            </div>
            <button
              type="button"
              onClick={() => void walletQuery.refetchAll()}
              style={{
                padding: '6px 12px',
                borderRadius: 6,
                border: '1px solid currentColor',
                background: '#fff',
                color: 'inherit',
                fontSize: 12.5,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <ArrowsClockwiseIcon size={14} weight="bold" /> Thử lại
            </button>
          </div>
        )}

        {/* Hero Balance Card */}
        <WalletHeroCard
          balance={currentBalance}
          lockedBalance={walletQuery.lockedBalance}
          withdrawalReservedBalance={walletQuery.withdrawalReservedBalance}
          isLoading={walletQuery.isLoadingWallet && propBalance === undefined}
          disabled={walletQuery.walletNotFound || Boolean(walletQuery.walletError)}
          onOpenDeposit={handleTriggerDepositModal}
          onOpenWithdraw={handleTriggerWithdrawModal}
        />

        {/* Transactions Table Section */}
        <WalletTransactionsList
          transactions={currentTransactions}
          filterDirection={filterDirection}
          onChangeFilterDirection={handleChangeDirection}
          statusFilter={statusFilter}
          onChangeStatusFilter={handleChangeStatus}
          page={walletQuery.pagination.page}
          size={walletQuery.pagination.size}
          totalElements={
            propTransactions ? propTransactions.length : walletQuery.pagination.totalElements
          }
          totalPages={propTransactions ? 1 : walletQuery.pagination.totalPages}
          onPageChange={setPage}
          isLoading={walletQuery.isLoadingTransactions && propTransactions === undefined}
          isFetching={walletQuery.isFetchingTransactions}
          onRefresh={() => void walletQuery.refetchAll()}
        />
      </div>

      {/* Modals */}
      {depositModalOpen && (
        <DepositModal
          balance={currentBalance}
          isSubmitting={walletQuery.isDepositing}
          activeOperation={activeDepositOp}
          pollingTimedOut={depositTimedOut}
          onClose={handleCloseDepositModal}
          onSubmitDeposit={handleSubmitDeposit}
        />
      )}

      {withdrawModalOpen && (
        <WithdrawModal
          balance={currentBalance}
          defaultAccountName={authUser?.fullName ?? ''}
          isSubmitting={walletQuery.isWithdrawing}
          activeOperation={activeWithdrawOp}
          pollingTimedOut={withdrawTimedOut}
          onClose={handleCloseWithdrawModal}
          onSubmitWithdraw={handleSubmitWithdraw}
        />
      )}
    </div>
  )
}

export default MyWalletPage
