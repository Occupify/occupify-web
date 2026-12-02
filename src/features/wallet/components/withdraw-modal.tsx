import { useEffect, useState } from 'react'
import {
  ArrowsClockwiseIcon,
  BankIcon,
  CheckCircleIcon,
  ClockCountdownIcon,
  XCircleIcon,
  XIcon,
} from '@phosphor-icons/react'
import { VIETNAM_BANKS } from '../api'
import type { WalletTransaction, WithdrawPayload } from '../types'
import { formatVND } from '@/utils'

export interface WithdrawModalProps {
  balance: number
  defaultAccountName?: string
  isSubmitting?: boolean
  activeOperation?: WalletTransaction | null
  pollingTimedOut?: boolean
  onClose: () => void
  onSubmitWithdraw: (payload: WithdrawPayload) => Promise<void>
}

const CUSTOM_BANK_VALUE = '__CUSTOM__'

export function WithdrawModal({
  balance,
  defaultAccountName = '',
  isSubmitting = false,
  activeOperation = null,
  pollingTimedOut = false,
  onClose,
  onSubmitWithdraw,
}: WithdrawModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, isSubmitting])

  const [selectedBankCode, setSelectedBankCode] = useState<string>(VIETNAM_BANKS[0].code)
  const [customBankCode, setCustomBankCode] = useState<string>('')
  const [accountNumber, setAccountNumber] = useState<string>('')
  const [accountName, setAccountName] = useState<string>(defaultAccountName.toUpperCase())
  const [withdrawAmount, setWithdrawAmount] = useState<string>('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const numericAmount = parseInt(withdrawAmount.replace(/\D/g, ''), 10) || 0
  const effectiveBankCode =
    selectedBankCode === CUSTOM_BANK_VALUE
      ? customBankCode.trim().toUpperCase()
      : selectedBankCode.trim().toUpperCase()

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value.replace(/\D/g, '')
    setWithdrawAmount(rawVal)
    if (errorMsg) setErrorMsg(null)
  }

  const handleWithdrawAll = () => {
    setWithdrawAmount(Math.floor(balance).toString())
    if (errorMsg) setErrorMsg(null)
  }

  const handleSubmit = async () => {
    if (!effectiveBankCode || effectiveBankCode.length > 30) {
      setErrorMsg('Vui lòng chọn hoặc nhập mã ngân hàng hợp lệ (tối đa 30 ký tự)')
      return
    }
    const cleanAccountNumber = accountNumber.trim()
    if (!/^\d{6,40}$/.test(cleanAccountNumber)) {
      setErrorMsg('Số tài khoản ngân hàng phải gồm từ 6 đến 40 chữ số')
      return
    }
    const cleanAccountName = accountName.trim()
    if (!cleanAccountName || cleanAccountName.length > 150) {
      setErrorMsg('Vui lòng nhập tên chủ tài khoản (tối đa 150 ký tự)')
      return
    }
    if (numericAmount < 50000) {
      setErrorMsg('Số tiền rút tối thiểu là 50.000 ₫')
      return
    }
    if (numericAmount > balance) {
      setErrorMsg(`Số tiền rút vượt quá số dư khả dụng (${formatVND(balance)})`)
      return
    }
    setErrorMsg(null)
    await onSubmitWithdraw({
      bankCode: effectiveBankCode,
      accountNumber: cleanAccountNumber,
      accountName: cleanAccountName,
      amount: numericAmount,
    })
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
          maxWidth: 500,
          width: '100%',
          maxHeight: '92vh',
          overflowY: 'auto',
          boxShadow: '0 20px 40px rgba(0,0,0,0.25)',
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
                background: '#FEE2E2',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#C03A2B',
              }}
            >
              <BankIcon size={22} weight="bold" />
            </div>
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: 'rgba(0,0,0,0.90)' }}>
                Rút tiền về tài khoản ngân hàng
              </h3>
              <p style={{ fontSize: 13, color: 'rgba(0,0,0,0.55)' }}>
                Mô phỏng rút tiền qua SePay Bank Hub Sandbox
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
                  ? 'Rút tiền thành công!'
                  : isFailedOperation
                    ? 'Lệnh rút tiền thất bại'
                    : pollingTimedOut
                      ? 'Lệnh rút đang chờ đối soát'
                      : 'Đang xử lý lệnh rút tiền...'}
              </div>

              <div style={{ fontSize: 13, color: 'rgba(0,0,0,0.65)', lineHeight: 1.5 }}>
                {isSuccessOperation
                  ? `Đã hoàn tất lệnh rút ${formatVND(activeOperation.amount)}.`
                  : isFailedOperation
                    ? 'Số tiền tạm giữ đã được hoàn lại vào số dư khả dụng của bạn.'
                    : pollingTimedOut
                      ? 'Số tiền đã được tạm giữ trong mục Đang chờ rút. Bạn có thể đóng cửa sổ này và theo dõi trong lịch sử giao dịch.'
                      : 'Số tiền đã được chuyển vào mục Đang chờ rút trong khi chờ SePay Sandbox xác nhận.'}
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
                <span style={{ color: 'rgba(0,0,0,0.55)' }}>Số tiền rút:</span>
                <strong style={{ color: '#C03A2B' }}>-{formatVND(activeOperation.amount)}</strong>
              </div>
              {activeOperation.bankDisplayName && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <span style={{ color: 'rgba(0,0,0,0.55)' }}>Ngân hàng:</span>
                  <strong>{activeOperation.bankDisplayName}</strong>
                </div>
              )}
              {activeOperation.maskedAccountNumber && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <span style={{ color: 'rgba(0,0,0,0.55)' }}>Số tài khoản:</span>
                  <strong>{activeOperation.maskedAccountNumber}</strong>
                </div>
              )}
              {activeOperation.accountName && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <span style={{ color: 'rgba(0,0,0,0.55)' }}>Chủ tài khoản:</span>
                  <strong>{activeOperation.accountName}</strong>
                </div>
              )}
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
            </div>
          </div>
        ) : (
          <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Balance card */}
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
                Số dư khả dụng để rút:
              </span>
              <span style={{ fontSize: 16, fontWeight: 700, color: '#137333' }}>
                {formatVND(balance)}
              </span>
            </div>

            {/* Bank selector */}
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: 13,
                  fontWeight: 600,
                  color: 'rgba(0,0,0,0.80)',
                  marginBottom: 6,
                }}
              >
                Chọn ngân hàng nhận tiền <span style={{ color: '#C03A2B' }}>*</span>
              </label>
              <select
                value={selectedBankCode}
                disabled={isSubmitting}
                onChange={(e) => {
                  setSelectedBankCode(e.target.value)
                  if (errorMsg) setErrorMsg(null)
                }}
                style={{
                  width: '100%',
                  height: 44,
                  padding: '0 14px',
                  borderRadius: 8,
                  border: '1px solid rgba(0,0,0,0.20)',
                  fontSize: 14,
                  fontWeight: 600,
                  color: 'rgba(0,0,0,0.90)',
                  background: '#fff',
                  outline: 'none',
                  cursor: 'pointer',
                }}
              >
                {VIETNAM_BANKS.map((b) => (
                  <option key={b.code} value={b.code}>
                    [{b.code}] {b.shortName} - {b.fullName}
                  </option>
                ))}
                <option value={CUSTOM_BANK_VALUE}>Khác (nhập mã ngân hàng thủ công)</option>
              </select>

              {selectedBankCode === CUSTOM_BANK_VALUE && (
                <input
                  type="text"
                  maxLength={30}
                  value={customBankCode}
                  disabled={isSubmitting}
                  onChange={(e) => {
                    setCustomBankCode(e.target.value.toUpperCase())
                    if (errorMsg) setErrorMsg(null)
                  }}
                  placeholder="Nhập mã ngân hàng (VD: OCB, SHB, MSB...)"
                  style={{
                    width: '100%',
                    height: 42,
                    marginTop: 8,
                    padding: '0 14px',
                    borderRadius: 8,
                    border: '1px solid rgba(0,0,0,0.20)',
                    fontSize: 14,
                    fontWeight: 600,
                    color: 'rgba(0,0,0,0.90)',
                    outline: 'none',
                  }}
                />
              )}
            </div>

            {/* Account number */}
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: 13,
                  fontWeight: 600,
                  color: 'rgba(0,0,0,0.80)',
                  marginBottom: 6,
                }}
              >
                Số tài khoản thụ hưởng <span style={{ color: '#C03A2B' }}>*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={40}
                value={accountNumber}
                disabled={isSubmitting}
                onChange={(e) => {
                  setAccountNumber(e.target.value.replace(/\D/g, ''))
                  if (errorMsg) setErrorMsg(null)
                }}
                placeholder="Nhập 6–40 chữ số tài khoản ngân hàng"
                style={{
                  width: '100%',
                  height: 44,
                  padding: '0 14px',
                  borderRadius: 8,
                  border: '1px solid rgba(0,0,0,0.20)',
                  fontSize: 15,
                  fontWeight: 600,
                  color: 'rgba(0,0,0,0.90)',
                  outline: 'none',
                }}
              />
            </div>

            {/* Account holder name */}
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: 13,
                  fontWeight: 600,
                  color: 'rgba(0,0,0,0.80)',
                  marginBottom: 6,
                }}
              >
                Tên chủ tài khoản <span style={{ color: '#C03A2B' }}>*</span>
              </label>
              <input
                type="text"
                maxLength={150}
                value={accountName}
                disabled={isSubmitting}
                onChange={(e) => {
                  setAccountName(e.target.value)
                  if (errorMsg) setErrorMsg(null)
                }}
                placeholder="VD: NGUYEN VAN A"
                style={{
                  width: '100%',
                  height: 44,
                  padding: '0 14px',
                  borderRadius: 8,
                  border: '1px solid rgba(0,0,0,0.20)',
                  fontSize: 15,
                  fontWeight: 600,
                  color: 'rgba(0,0,0,0.90)',
                  outline: 'none',
                }}
              />
            </div>

            {/* Amount input */}
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 6,
                }}
              >
                <label
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: 'rgba(0,0,0,0.80)',
                  }}
                >
                  Số tiền muốn rút <span style={{ color: '#C03A2B' }}>*</span>
                </label>
                <button
                  type="button"
                  disabled={isSubmitting || balance <= 0}
                  onClick={handleWithdrawAll}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: balance > 0 ? '#0A66C2' : 'rgba(0,0,0,0.35)',
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: balance > 0 && !isSubmitting ? 'pointer' : 'not-allowed',
                    padding: 0,
                  }}
                >
                  Rút toàn bộ
                </button>
              </div>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  type="text"
                  inputMode="numeric"
                  disabled={isSubmitting}
                  value={
                    numericAmount > 0 ? new Intl.NumberFormat('vi-VN').format(numericAmount) : ''
                  }
                  placeholder="Tối thiểu 50.000"
                  onChange={handleAmountChange}
                  style={{
                    width: '100%',
                    height: 46,
                    padding: '0 40px 0 14px',
                    borderRadius: 8,
                    border: errorMsg ? '2px solid #C03A2B' : '1px solid rgba(0,0,0,0.20)',
                    fontSize: 17,
                    fontWeight: 700,
                    color: 'rgba(0,0,0,0.90)',
                    outline: 'none',
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    right: 14,
                    fontSize: 15,
                    fontWeight: 700,
                    color: 'rgba(0,0,0,0.45)',
                    pointerEvents: 'none',
                  }}
                >
                  ₫
                </span>
              </div>
              {errorMsg && (
                <div
                  style={{
                    fontSize: 12,
                    color: '#C03A2B',
                    marginTop: 6,
                    fontWeight: 500,
                  }}
                >
                  {errorMsg}
                </div>
              )}
            </div>

            {/* Summary */}
            <div
              style={{
                background: '#FAFAF9',
                border: '1px dashed rgba(0,0,0,0.12)',
                borderRadius: 8,
                padding: '12px 16px',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                fontSize: 12.5,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  color: 'rgba(0,0,0,0.60)',
                }}
              >
                <span>Môi trường thanh toán:</span>
                <span style={{ color: '#0A66C2', fontWeight: 700 }}>
                  SePay Sandbox (giả lập, không chuyển tiền thật)
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  color: 'rgba(0,0,0,0.60)',
                }}
              >
                <span>Tạm giữ khi chờ xử lý:</span>
                <span>Chuyển sang số dư chờ rút; tự hoàn nếu lỗi</span>
              </div>
              <div
                style={{
                  borderTop: '1px solid rgba(0,0,0,0.06)',
                  paddingTop: 6,
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontWeight: 700,
                  color: 'rgba(0,0,0,0.90)',
                  fontSize: 13.5,
                }}
              >
                <span>Số tiền rút:</span>
                <span style={{ color: '#C03A2B' }}>{formatVND(numericAmount)}</span>
              </div>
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
                onClick={() => void handleSubmit()}
                disabled={numericAmount < 50000 || numericAmount > balance || isSubmitting}
                style={{
                  padding: '10px 22px',
                  borderRadius: 8,
                  border: 'none',
                  background:
                    numericAmount >= 50000 && numericAmount <= balance && !isSubmitting
                      ? '#0A66C2'
                      : '#94B4DE',
                  fontSize: 14,
                  fontWeight: 600,
                  color: '#fff',
                  cursor:
                    numericAmount >= 50000 && numericAmount <= balance && !isSubmitting
                      ? 'pointer'
                      : 'not-allowed',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  boxShadow:
                    numericAmount >= 50000 && numericAmount <= balance && !isSubmitting
                      ? '0 2px 6px rgba(10,102,194,0.3)'
                      : 'none',
                }}
              >
                {isSubmitting ? (
                  <>
                    <ArrowsClockwiseIcon size={16} className="animate-spin" /> Đang gửi lệnh rút...
                  </>
                ) : (
                  'Xác nhận Rút tiền'
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
