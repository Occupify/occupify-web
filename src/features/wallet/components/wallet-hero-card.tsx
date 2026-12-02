import { useState } from 'react'
import {
  ArrowUpRightIcon,
  ClockCountdownIcon,
  EyeIcon,
  EyeSlashIcon,
  LockSimpleIcon,
  PlusIcon,
} from '@phosphor-icons/react'
import { formatVND } from '@/utils'

export interface WalletHeroCardProps {
  balance: number
  lockedBalance?: number
  withdrawalReservedBalance?: number
  isLoading?: boolean
  disabled?: boolean
  onOpenDeposit: () => void
  onOpenWithdraw: () => void
}

export function WalletHeroCard({
  balance,
  lockedBalance = 0,
  withdrawalReservedBalance = 0,
  isLoading = false,
  disabled = false,
  onOpenDeposit,
  onOpenWithdraw,
}: WalletHeroCardProps) {
  const [showBalance, setShowBalance] = useState(true)
  const actionsDisabled = disabled || isLoading

  return (
    <div
      style={{
        background: 'linear-gradient(135deg, #0A66C2 0%, #06407F 100%)',
        borderRadius: 12,
        padding: '28px 32px',
        marginBottom: 20,
        color: '#fff',
        boxShadow: '0 8px 24px rgba(10,102,194,0.22)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div style={{ position: 'relative', zIndex: 2 }}>
        {/* Top balance info */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginBottom: 8,
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: '0.06em',
              color: 'rgba(255,255,255,0.80)',
              textTransform: 'uppercase',
            }}
          >
            Số dư khả dụng
          </span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: 9999,
              background: 'rgba(251, 191, 36, 0.20)',
              color: '#FDE68A',
              border: '1px solid rgba(251, 191, 36, 0.35)',
            }}
          >
            SePay Sandbox
          </span>
          <button
            type="button"
            onClick={() => setShowBalance((v) => !v)}
            style={{
              background: 'rgba(255,255,255,0.15)',
              border: 'none',
              borderRadius: 9999,
              color: '#fff',
              padding: '3px 8px',
              fontSize: 12,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              cursor: 'pointer',
            }}
          >
            {showBalance ? (
              <EyeSlashIcon size={14} weight="bold" />
            ) : (
              <EyeIcon size={14} weight="bold" />
            )}
            <span>{showBalance ? 'Ẩn số dư' : 'Hiện số dư'}</span>
          </button>
        </div>

        {/* Main Balance Display */}
        <div
          style={{
            fontSize: 36,
            fontWeight: 800,
            letterSpacing: '-0.02em',
            color: '#fff',
            marginBottom: 16,
          }}
        >
          {isLoading ? 'Đang tải...' : showBalance ? formatVND(balance) : '•••••••• ₫'}
        </div>

        {/* Sub-balances: Locked Escrow & Pending Withdrawal Reserve */}
        <div
          style={{
            display: 'flex',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 24,
          }}
        >
          <div
            style={{
              background: 'rgba(255,255,255,0.12)',
              border: '1px solid rgba(255,255,255,0.18)',
              borderRadius: 8,
              padding: '8px 14px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
            }}
          >
            <LockSimpleIcon size={15} weight="bold" color="rgba(255,255,255,0.85)" />
            <span style={{ color: 'rgba(255,255,255,0.80)' }}>Đang ký quỹ:</span>
            <strong style={{ color: '#fff' }}>
              {isLoading ? '...' : showBalance ? formatVND(lockedBalance) : '•••• ₫'}
            </strong>
          </div>

          <div
            style={{
              background: 'rgba(255,255,255,0.12)',
              border: '1px solid rgba(255,255,255,0.18)',
              borderRadius: 8,
              padding: '8px 14px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
            }}
          >
            <ClockCountdownIcon size={15} weight="bold" color="#FDE68A" />
            <span style={{ color: 'rgba(255,255,255,0.80)' }}>Đang chờ rút:</span>
            <strong style={{ color: '#fff' }}>
              {isLoading ? '...' : showBalance ? formatVND(withdrawalReservedBalance) : '•••• ₫'}
            </strong>
          </div>
        </div>

        {/* Action Buttons: Nạp tiền vào ví & Rút tiền */}
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={onOpenDeposit}
            disabled={actionsDisabled}
            style={{
              padding: '12px 24px',
              borderRadius: 8,
              border: 'none',
              background: actionsDisabled ? 'rgba(255,255,255,0.55)' : '#fff',
              color: '#0A66C2',
              fontSize: 15,
              fontWeight: 700,
              cursor: actionsDisabled ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              boxShadow: actionsDisabled ? 'none' : '0 4px 12px rgba(0,0,0,0.15)',
              transition: 'transform 150ms ease',
            }}
            onMouseEnter={(e) => {
              if (!actionsDisabled) {
                ;(e.currentTarget as HTMLElement).style.transform = 'translateY(-1px)'
              }
            }}
            onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.transform = 'none')}
          >
            <PlusIcon size={18} weight="bold" color="#0A66C2" /> Nạp tiền vào ví
          </button>

          <button
            type="button"
            onClick={onOpenWithdraw}
            disabled={actionsDisabled}
            style={{
              padding: '12px 24px',
              borderRadius: 8,
              border: '1.5px solid rgba(255,255,255,0.40)',
              background: 'rgba(255,255,255,0.12)',
              color: '#fff',
              fontSize: 15,
              fontWeight: 700,
              opacity: actionsDisabled ? 0.55 : 1,
              cursor: actionsDisabled ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              backdropFilter: 'blur(6px)',
              transition: 'all 150ms ease',
            }}
            onMouseEnter={(e) => {
              if (!actionsDisabled) {
                const el = e.currentTarget as HTMLElement
                el.style.background = 'rgba(255,255,255,0.20)'
                el.style.transform = 'translateY(-1px)'
              }
            }}
            onMouseLeave={(e) => {
              const el = e.currentTarget as HTMLElement
              el.style.background = 'rgba(255,255,255,0.12)'
              el.style.transform = 'none'
            }}
          >
            <ArrowUpRightIcon size={18} weight="bold" /> Rút tiền
          </button>
        </div>
      </div>

      {/* Decorative background shape */}
      <div
        style={{
          position: 'absolute',
          top: -60,
          right: -60,
          width: 260,
          height: 260,
          borderRadius: '50%',
          background: 'rgba(255,255,255,0.06)',
          pointerEvents: 'none',
        }}
      />
    </div>
  )
}
