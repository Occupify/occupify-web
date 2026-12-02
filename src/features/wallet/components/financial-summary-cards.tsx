import {
  TrendDownIcon,
  TrendUpIcon,
  ArrowUpRightIcon,
  ArrowDownRightIcon,
} from '@phosphor-icons/react'
import type { CashflowMonthData } from '../types'
import { formatVND } from '@/utils'

export interface FinancialSummaryCardsProps {
  totalIn: number
  totalOut: number
  cashflowMonths?: CashflowMonthData[]
  hasDateFilter?: boolean
  isLoading?: boolean
}

function computeMonthChangePercent(current: number, previous: number): number | null {
  if (previous <= 0) return null
  return Number((((current - previous) / previous) * 100).toFixed(1))
}

export function FinancialSummaryCards({
  totalIn,
  totalOut,
  cashflowMonths = [],
  hasDateFilter = false,
  isLoading = false,
}: FinancialSummaryCardsProps) {
  const latestMonth =
    cashflowMonths.length >= 1 ? cashflowMonths[cashflowMonths.length - 1] : undefined
  const previousMonth =
    cashflowMonths.length >= 2 ? cashflowMonths[cashflowMonths.length - 2] : undefined

  const depositDeltaPct =
    !hasDateFilter && latestMonth && previousMonth
      ? computeMonthChangePercent(latestMonth.inAmount, previousMonth.inAmount)
      : null
  const withdrawalDeltaPct =
    !hasDateFilter && latestMonth && previousMonth
      ? computeMonthChangePercent(latestMonth.outAmount, previousMonth.outAmount)
      : null

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
      {/* Card 1: Tổng tiền nạp thành công */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs hover:border-emerald-200 hover:shadow-md transition-all relative overflow-hidden group">
        <div className="flex items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
              Tổng tiền nạp vào ví
            </span>
            <div className="font-heading text-2xl sm:text-3xl font-extrabold text-emerald-600 tracking-tight">
              {isLoading ? '...' : totalIn > 0 ? `+${formatVND(totalIn)}` : formatVND(0)}
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/60 mt-3">
              {depositDeltaPct !== null ? (
                <>
                  {depositDeltaPct >= 0 ? (
                    <TrendUpIcon size={14} weight="bold" />
                  ) : (
                    <TrendDownIcon size={14} weight="bold" />
                  )}
                  <span>
                    {depositDeltaPct >= 0 ? `+${depositDeltaPct}%` : `${depositDeltaPct}%`} so với
                    tháng trước
                  </span>
                </>
              ) : (
                <>
                  <TrendUpIcon size={14} weight="bold" />
                  <span>
                    {hasDateFilter
                      ? 'Tổng nạp thành công trong khoảng đã lọc'
                      : 'Tổng giao dịch nạp thành công'}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
            <ArrowUpRightIcon size={28} weight="bold" />
          </div>
        </div>
      </div>

      {/* Card 2: Tổng tiền rút thành công */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs hover:border-rose-200 hover:shadow-md transition-all relative overflow-hidden group">
        <div className="flex items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
              Tổng tiền rút khỏi ví
            </span>
            <div className="font-heading text-2xl sm:text-3xl font-extrabold text-rose-600 tracking-tight">
              {isLoading ? '...' : totalOut > 0 ? `-${formatVND(totalOut)}` : formatVND(0)}
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200/60 mt-3">
              {withdrawalDeltaPct !== null ? (
                <>
                  {withdrawalDeltaPct <= 0 ? (
                    <TrendDownIcon size={14} weight="bold" />
                  ) : (
                    <TrendUpIcon size={14} weight="bold" />
                  )}
                  <span>
                    {withdrawalDeltaPct >= 0 ? `+${withdrawalDeltaPct}%` : `${withdrawalDeltaPct}%`}{' '}
                    so với tháng trước
                  </span>
                </>
              ) : (
                <>
                  <TrendDownIcon size={14} weight="bold" />
                  <span>
                    {hasDateFilter
                      ? 'Tổng rút thành công trong khoảng đã lọc'
                      : 'Tổng giao dịch rút thành công'}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 border border-rose-100 flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
            <ArrowDownRightIcon size={28} weight="bold" />
          </div>
        </div>
      </div>
    </div>
  )
}
