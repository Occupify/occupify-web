import { useEffect, useState } from 'react'
import {
  ArrowRightIcon,
  ArrowsClockwiseIcon,
  CheckCircleIcon,
  ClockCountdownIcon,
  InfoIcon,
  WalletIcon,
  XCircleIcon,
  XIcon,
} from '@phosphor-icons/react'
import type { WalletTransaction } from '../types'
import { formatVND } from '@/utils'

export interface DepositModalProps {
  balance: number
  isSubmitting?: boolean
  activeOperation?: WalletTransaction | null
  pollingTimedOut?: boolean
  onClose: () => void
  onSubmitDeposit: (amount: number) => Promise<void>
}

export function DepositModal({
  balance,
  isSubmitting = false,
  activeOperation = null,
  pollingTimedOut = false,
  onClose,
  onSubmitDeposit,
}: DepositModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, isSubmitting])

  const [depositAmount, setDepositAmount] = useState<string>('100000')
  const [customError, setCustomError] = useState<string | null>(null)

  const quickAmounts = [100000, 200000, 500000, 1000000, 2000000, 5000000]
  const numericAmount = parseInt(depositAmount.replace(/\D/g, ''), 10) || 0

  const handleQuickAdd = (val: number) => {
    setDepositAmount(val.toString())
    setCustomError(null)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value.replace(/\D/g, '')
    setDepositAmount(rawVal)
    if (customError) setCustomError(null)
  }

  const handleProceed = async () => {
    if (numericAmount < 10000) {
      setCustomError('Số tiền nạp tối thiểu là 10.000 ₫')
      return
    }
    setCustomError(null)
    await onSubmitDeposit(numericAmount)
  }

  const isPendingOperation = activeOperation?.rawStatus === 'PENDING'
  const isSuccessOperation = activeOperation?.rawStatus === 'SUCCESS'
  const isFailedOperation = activeOperation?.rawStatus === 'FAILED'

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 500,
        background: 'rgba(0,0,0,0.60)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={() => {
        if (!isSubmitting) onClose()
      }}
    >
      <div
        style={{
          background: '#fff',
          borderRadius: 12,
          maxWidth: 480,
          width: '100%',
          boxShadow: '0 20px 40px rgba(0,0,0,0.25)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid rgba(0,0,0,0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: '#EAF1FA',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#0A66C2',
              }}
            >
              <WalletIcon size={22} weight="bold" />
            </div>
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: 'rgba(0,0,0,0.90)' }}>
                Nạp tiền vào ví
              </h3>
              <p style={{ fontSize: 13, color: 'rgba(0,0,0,0.55)' }}>
                Mô phỏng nạp tiền tự động qua SePay Bank Hub Sandbox
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Đóng"
            style={{
              background: 'none',
              border: 'none',
              cursor: isSubmitting ? 'not-allowed' : 'pointer',
              color: 'rgba(0,0,0,0.50)',
              padding: 4,
              borderRadius: 6,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <XIcon size={20} weight="bold" />
          </button>
        </div>

        {/* Body */}
        {activeOperation ? (
          <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                borderRadius: 10,
                padding: '18px',
                textAlign: 'center',
                background: isSuccessOperation
                  ? '#ECFDF5'
                  : isFailedOperation
                    ? '#FEF2F2'
                    : '#EFF6FF',
                border: `1px solid ${
                  isSuccessOperation ? '#A7F3D0' : isFailedOperation ? '#FECACA' : '#BFDBFE'
                }`,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  marginBottom: 10,
                  color: isSuccessOperation ? '#059669' : isFailedOperation ? '#DC2626' : '#0A66C2',
                }}
              >
                {isSuccessOperation ? (
                  <CheckCircleIcon size={40} weight="fill" />
                ) : isFailedOperation ? (
                  <XCircleIcon size={40} weight="fill" />
                ) : pollingTimedOut ? (
                  <ClockCountdownIcon size={40} weight="fill" color="#D97706" />
                ) : (
                  <ArrowsClockwiseIcon size={40} weight="bold" className="animate-spin" />
                )}
              </div>

              <div
                style={{
                  fontSize: 16,
                  fontWeight: 700,
                  color: 'rgba(0,0,0,0.90)',
                  marginBottom: 4,
                }}
              >
                {isSuccessOperation
                  ? 'Nạp tiền thành công!'
                  : isFailedOperation
                    ? 'Giao dịch nạp tiền thất bại'
                    : pollingTimedOut
                      ? 'Giao dịch đang chờ hệ thống đối soát'
                      : 'Đang chờ SePay Sandbox xác nhận...'}
              </div>

              <div style={{ fontSize: 13, color: 'rgba(0,0,0,0.65)', lineHeight: 1.5 }}>
                {isSuccessOperation
                  ? `Số dư ví đã được cộng +${formatVND(activeOperation.amount)}.`
                  : isFailedOperation
                    ? 'Lệnh nạp sandbox không thể hoàn tất. Vui lòng thử lại sau.'
                    : pollingTimedOut
                      ? 'Lệnh nạp đã được ghi nhận ở trạng thái Đang xử lý (PENDING). Bạn có thể đóng cửa sổ này và kiểm tra lại trong lịch sử giao dịch.'
                      : 'Hệ thống đang tự động kiểm tra trạng thái giao dịch từ SePay Bank Hub Sandbox.'}
              </div>
            </div>

            <div
              style={{
                background: '#F8FAFC',
                border: '1px solid rgba(0,0,0,0.08)',
                borderRadius: 8,
                padding: '14px 16px',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                fontSize: 13,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ color: 'rgba(0,0,0,0.55)' }}>Mã tham chiếu:</span>
                <strong style={{ fontFamily: 'monospace', color: '#0A66C2' }}>
                  {activeOperation.code}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ color: 'rgba(0,0,0,0.55)' }}>Số tiền nạp:</span>
                <strong style={{ color: '#057642' }}>+{formatVND(activeOperation.amount)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ color: 'rgba(0,0,0,0.55)' }}>Trạng thái:</span>
                <strong>
                  {isSuccessOperation
                    ? 'Thành công (SUCCESS)'
                    : isFailedOperation
                      ? 'Thất bại (FAILED)'
                      : 'Đang xử lý (PENDING)'}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ color: 'rgba(0,0,0,0.55)' }}>Thời gian tạo:</span>
                <span>{activeOperation.timestamp}</span>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Current balance reminder */}
            <div
              style={{
                background: '#F8FAFC',
                border: '1px solid rgba(0,0,0,0.06)',
                borderRadius: 8,
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span style={{ fontSize: 13, color: 'rgba(0,0,0,0.60)', fontWeight: 500 }}>
                Số dư khả dụng hiện tại:
              </span>
              <span style={{ fontSize: 15, fontWeight: 700, color: '#0A66C2' }}>
                {formatVND(balance)}
              </span>
            </div>

            {/* Amount input */}
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: 13,
                  fontWeight: 600,
                  color: 'rgba(0,0,0,0.80)',
                  marginBottom: 8,
                }}
              >
                Nhập số tiền muốn nạp <span style={{ color: '#C03A2B' }}>*</span>
              </label>
              <div
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <input
                  type="text"
                  inputMode="numeric"
                  value={
                    numericAmount > 0 ? new Intl.NumberFormat('vi-VN').format(numericAmount) : ''
                  }
                  placeholder="0"
                  onChange={handleInputChange}
                  disabled={isSubmitting}
                  autoFocus
                  style={{
                    width: '100%',
                    height: 48,
                    padding: '0 40px 0 16px',
                    borderRadius: 8,
                    border: customError ? '2px solid #C03A2B' : '1px solid rgba(0,0,0,0.20)',
                    fontSize: 18,
                    fontWeight: 700,
                    color: 'rgba(0,0,0,0.90)',
                    outline: 'none',
                  }}
                  onFocus={(e) => {
                    if (!customError) e.target.style.borderColor = '#0A66C2'
                  }}
                  onBlur={(e) => {
                    if (!customError) e.target.style.borderColor = 'rgba(0,0,0,0.20)'
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    right: 16,
                    fontSize: 16,
                    fontWeight: 700,
                    color: 'rgba(0,0,0,0.45)',
                    pointerEvents: 'none',
                  }}
                >
                  ₫
                </span>
              </div>
              {customError && (
                <div style={{ fontSize: 12, color: '#C03A2B', marginTop: 6, fontWeight: 500 }}>
                  {customError}
                </div>
              )}
            </div>

            {/* Quick choices */}
            <div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: 'rgba(0,0,0,0.60)',
                  marginBottom: 8,
                }}
              >
                Chọn nhanh số tiền:
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {quickAmounts.map((q) => {
                  const isSelected = numericAmount === q
                  return (
                    <button
                      key={q}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleQuickAdd(q)}
                      style={{
                        padding: '9px 8px',
                        borderRadius: 6,
                        border: isSelected ? '1.5px solid #0A66C2' : '1px solid rgba(0,0,0,0.12)',
                        background: isSelected ? '#EAF1FA' : '#fff',
                        color: isSelected ? '#0A66C2' : 'rgba(0,0,0,0.80)',
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: isSubmitting ? 'not-allowed' : 'pointer',
                        transition: 'all 120ms ease',
                      }}
                    >
                      +{new Intl.NumberFormat('vi-VN').format(q)}đ
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Sandbox info */}
            <div
              style={{
                background: '#EFF6FF',
                border: '1px solid #BFDBFE',
                borderRadius: 8,
                padding: '10px 12px',
                fontSize: 12.5,
                color: '#1E40AF',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                lineHeight: 1.45,
              }}
            >
              <InfoIcon size={16} weight="bold" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                Giao dịch sử dụng <strong>SePay Bank Hub Sandbox</strong> (mô phỏng, không trừ tiền
                thật). Số tiền tối thiểu 10.000 ₫ và là số nguyên VND.
              </span>
            </div>
          </div>
        )}

        {/* Footer */}
        <div
          style={{
            padding: '16px 24px',
            borderTop: '1px solid rgba(0,0,0,0.08)',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 12,
            background: '#FAFAF9',
          }}
        >
          {activeOperation ? (
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '10px 22px',
                borderRadius: 8,
                border: 'none',
                background: '#0A66C2',
                fontSize: 14,
                fontWeight: 600,
                color: '#fff',
                cursor: 'pointer',
              }}
            >
              {isPendingOperation && !pollingTimedOut ? 'Đóng & tiếp tục theo dõi sau' : 'Đóng'}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                style={{
                  padding: '10px 18px',
                  borderRadius: 8,
                  border: '1px solid rgba(0,0,0,0.15)',
                  background: '#fff',
                  fontSize: 14,
                  fontWeight: 600,
                  color: 'rgba(0,0,0,0.70)',
                  cursor: isSubmitting ? 'not-allowed' : 'pointer',
                }}
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleProceed()}
                disabled={numericAmount < 10000 || isSubmitting}
                style={{
                  padding: '10px 22px',
                  borderRadius: 8,
                  border: 'none',
                  background: numericAmount >= 10000 && !isSubmitting ? '#0A66C2' : '#94B4DE',
                  fontSize: 14,
                  fontWeight: 600,
                  color: '#fff',
                  cursor: numericAmount >= 10000 && !isSubmitting ? 'pointer' : 'not-allowed',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  boxShadow:
                    numericAmount >= 10000 && !isSubmitting
                      ? '0 2px 6px rgba(10,102,194,0.3)'
                      : 'none',
                }}
              >
                {isSubmitting ? (
                  <>
                    <ArrowsClockwiseIcon size={16} className="animate-spin" /> Đang tạo lệnh nạp...
                  </>
                ) : (
                  <>
                    Xác nhận nạp tiền <ArrowRightIcon size={16} weight="bold" />
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
