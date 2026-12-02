import {
  ArrowDownLeftIcon,
  ArrowsClockwiseIcon,
  ArrowUpRightIcon,
  CaretLeftIcon,
  CaretRightIcon,
} from '@phosphor-icons/react'
import type {
  WalletDirectionFilter,
  WalletStatusFilter,
  WalletTransaction,
  WalletTransactionStatus,
} from '../types'
import { formatVND } from '@/utils'

export interface WalletTransactionsListProps {
  transactions: WalletTransaction[]
  filterDirection: WalletDirectionFilter
  onChangeFilterDirection: (direction: WalletDirectionFilter) => void
  statusFilter: WalletStatusFilter
  onChangeStatusFilter: (status: WalletStatusFilter) => void
  page: number
  size: number
  totalElements: number
  totalPages: number
  onPageChange: (page: number) => void
  isLoading?: boolean
  isFetching?: boolean
  onRefresh?: () => void
}

function getStatusBadgeStyle(status: WalletTransactionStatus): {
  label: string
  background: string
  color: string
} {
  switch (status) {
    case 'success':
      return { label: 'Thành công', background: '#E5F6E8', color: '#057642' }
    case 'failed':
      return { label: 'Thất bại', background: '#FEE2E2', color: '#B91C1C' }
    case 'pending':
    default:
      return { label: 'Đang xử lý', background: '#FEF3C7', color: '#B45309' }
  }
}

export function WalletTransactionsList({
  transactions,
  filterDirection,
  onChangeFilterDirection,
  statusFilter,
  onChangeStatusFilter,
  page,
  size,
  totalElements,
  totalPages,
  onPageChange,
  isLoading = false,
  isFetching = false,
  onRefresh,
}: WalletTransactionsListProps) {
  const safeTotalPages = Math.max(1, totalPages)
  const startIndex = totalElements === 0 ? 0 : page * size + 1
  const endIndex = Math.min((page + 1) * size, totalElements)

  return (
    <div
      style={{
        background: '#fff',
        borderRadius: 8,
        boxShadow: '0 0 0 1px rgba(0,0,0,0.08)',
        overflow: 'hidden',
      }}
    >
      {/* Section Header & Filters */}
      <div
        style={{
          padding: '18px 24px',
          borderBottom: '1px solid rgba(0,0,0,0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: 'rgba(0,0,0,0.90)' }}>
            Lịch sử nạp và rút tiền
          </h2>
          <p style={{ fontSize: 12.5, color: 'rgba(0,0,0,0.55)', marginTop: 2 }}>
            Ghi nhận chi tiết các lần nạp tiền vào ví và rút tiền về tài khoản ngân hàng (SePay
            Sandbox)
          </p>
        </div>

        {/* Filter Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'in', label: 'Nạp tiền' },
                { id: 'out', label: 'Rút tiền' },
              ] as const
            ).map((tab) => {
              const isActive = filterDirection === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeFilterDirection(tab.id)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 9999,
                    border: isActive ? '1px solid #0A66C2' : '1px solid rgba(0,0,0,0.12)',
                    background: isActive ? '#EAF1FA' : 'transparent',
                    color: isActive ? '#0A66C2' : 'rgba(0,0,0,0.70)',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    transition: 'all 120ms ease',
                  }}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          <select
            value={statusFilter}
            aria-label="Lọc theo trạng thái"
            onChange={(e) => onChangeStatusFilter(e.target.value as WalletStatusFilter)}
            style={{
              padding: '6px 10px',
              borderRadius: 9999,
              border: '1px solid rgba(0,0,0,0.15)',
              background: '#fff',
              color: 'rgba(0,0,0,0.75)',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              outline: 'none',
            }}
          >
            <option value="ALL">Mọi trạng thái</option>
            <option value="SUCCESS">Thành công</option>
            <option value="PENDING">Đang xử lý</option>
            <option value="FAILED">Thất bại</option>
          </select>

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isFetching}
              title="Làm mới danh sách giao dịch"
              style={{
                padding: '6px 10px',
                borderRadius: 9999,
                border: '1px solid rgba(0,0,0,0.12)',
                background: '#fff',
                color: 'rgba(0,0,0,0.70)',
                fontSize: 12,
                fontWeight: 600,
                cursor: isFetching ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <ArrowsClockwiseIcon
                size={13}
                weight="bold"
                className={isFetching ? 'animate-spin' : undefined}
              />
              <span>Làm mới</span>
            </button>
          )}
        </div>
      </div>

      {/* List */}
      <div style={{ display: 'flex', flexDirection: 'column', opacity: isFetching ? 0.7 : 1 }}>
        {isLoading ? (
          <div
            style={{
              padding: '48px 24px',
              textAlign: 'center',
              color: 'rgba(0,0,0,0.50)',
              fontSize: 14,
            }}
          >
            Đang tải lịch sử giao dịch...
          </div>
        ) : transactions.length === 0 ? (
          <div
            style={{
              padding: '48px 24px',
              textAlign: 'center',
              color: 'rgba(0,0,0,0.45)',
              fontSize: 14,
            }}
          >
            Không có giao dịch nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          transactions.map((tx, idx) => {
            const isDeposit = tx.direction === 'in'
            const statusBadge = getStatusBadgeStyle(tx.status)

            return (
              <div
                key={tx.id}
                style={{
                  padding: '16px 24px',
                  borderBottom:
                    idx === transactions.length - 1 ? 'none' : '1px solid rgba(0,0,0,0.06)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  transition: 'background 150ms ease',
                }}
                onMouseEnter={(e) =>
                  ((e.currentTarget as HTMLElement).style.background = '#FAFAF9')
                }
                onMouseLeave={(e) =>
                  ((e.currentTarget as HTMLElement).style.background = 'transparent')
                }
              >
                {/* Left Icon + Text */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    minWidth: 0,
                  }}
                >
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: '50%',
                      background: isDeposit ? '#E5F6E8' : '#FBE2E2',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      color: isDeposit ? '#057642' : '#C03A2B',
                    }}
                  >
                    {isDeposit ? (
                      <ArrowDownLeftIcon size={20} weight="bold" />
                    ) : (
                      <ArrowUpRightIcon size={20} weight="bold" />
                    )}
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        color: 'rgba(0,0,0,0.90)',
                        marginBottom: 2,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {tx.title}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        color: 'rgba(0,0,0,0.55)',
                        display: 'flex',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 6,
                      }}
                    >
                      <span>{tx.subtitle}</span>
                      <span>•</span>
                      <span style={{ fontFamily: 'monospace' }}>{tx.code}</span>
                      <span>•</span>
                      <span>
                        {tx.time} {tx.date}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right Amount + Status */}
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div
                    style={{
                      fontSize: 16,
                      fontWeight: 700,
                      color: isDeposit ? '#137333' : '#C03A2B',
                      letterSpacing: '-0.01em',
                      marginBottom: 4,
                    }}
                  >
                    {isDeposit ? `+${formatVND(tx.amount)}` : `-${formatVND(tx.amount)}`}
                  </div>
                  <span
                    style={{
                      display: 'inline-block',
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: 9999,
                      background: statusBadge.background,
                      color: statusBadge.color,
                    }}
                  >
                    {statusBadge.label}
                  </span>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Pagination */}
      {totalElements > 0 && (
        <div
          style={{
            padding: '14px 24px',
            borderTop: '1px solid rgba(0,0,0,0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            background: '#FAFAF9',
          }}
        >
          <span style={{ fontSize: 12.5, color: 'rgba(0,0,0,0.60)' }}>
            Hiển thị <strong>{startIndex}</strong> - <strong>{endIndex}</strong> trên tổng số{' '}
            <strong>{totalElements}</strong> giao dịch
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              disabled={page <= 0 || isFetching}
              onClick={() => onPageChange(Math.max(0, page - 1))}
              style={{
                padding: '6px 10px',
                borderRadius: 6,
                border: '1px solid rgba(0,0,0,0.15)',
                background: '#fff',
                color: 'rgba(0,0,0,0.75)',
                fontSize: 12,
                fontWeight: 600,
                opacity: page <= 0 || isFetching ? 0.4 : 1,
                cursor: page <= 0 || isFetching ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <CaretLeftIcon size={12} weight="bold" /> Trước
            </button>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'rgba(0,0,0,0.75)' }}>
              Trang {page + 1} / {safeTotalPages}
            </span>
            <button
              type="button"
              disabled={page + 1 >= safeTotalPages || isFetching}
              onClick={() => onPageChange(page + 1)}
              style={{
                padding: '6px 10px',
                borderRadius: 6,
                border: '1px solid rgba(0,0,0,0.15)',
                background: '#fff',
                color: 'rgba(0,0,0,0.75)',
                fontSize: 12,
                fontWeight: 600,
                opacity: page + 1 >= safeTotalPages || isFetching ? 0.4 : 1,
                cursor: page + 1 >= safeTotalPages || isFetching ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              Sau <CaretRightIcon size={12} weight="bold" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
