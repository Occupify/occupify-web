import { useEffect, useState } from 'react'
import {
  SparkleIcon,
  TrendDownIcon,
  TrendUpIcon,
  ArrowLeftIcon,
  ArrowsClockwiseIcon,
  ShieldCheckIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import {
  CashflowLineChart,
  FinancialFilterToolbar,
  FinancialSummaryCards,
  FinancialTransactionsTable,
  formatSignedVND,
  getWalletErrorMessage,
  useFinancialHistory,
  type FinancialFilterState,
} from '@/features/wallet'

export interface FinancialHistoryPageProps {
  onBack?: () => void
}

const DEFAULT_FILTERS: FinancialFilterState = {
  filterType: 'all',
  status: 'ALL',
  startDate: '',
  endDate: '',
}

const FINANCIAL_PAGE_SIZE = 10

export function FinancialHistoryPage({ onBack }: FinancialHistoryPageProps = {}) {
  const [appliedFilters, setAppliedFilters] = useState<FinancialFilterState>(DEFAULT_FILTERS)
  const [page, setPage] = useState(0)

  const {
    transactions,
    pagination,
    cashflowMonths,
    totalIn,
    totalOut,
    walletNotFound,
    isLoadingSummary,
    isLoadingTransactions,
    isFetchingTransactions,
    error,
    refetchAll,
  } = useFinancialHistory(appliedFilters, page, FINANCIAL_PAGE_SIZE)

  useEffect(() => {
    document.title = 'Quản lý dòng tiền | Occupify'
  }, [])

  const handleApplyFilter = (filters: FinancialFilterState) => {
    setAppliedFilters(filters)
    setPage(0)
  }

  const handleResetFilter = () => {
    setAppliedFilters(DEFAULT_FILTERS)
    setPage(0)
  }

  const hasDateFilter = Boolean(appliedFilters.startDate || appliedFilters.endDate)
  const latestMonth =
    cashflowMonths.length > 0 ? cashflowMonths[cashflowMonths.length - 1] : undefined
  const latestNetAmount = latestMonth?.netAmount ?? 0
  const latestMonthLabel = latestMonth
    ? `Chênh lệch ròng ${latestMonth.month.toLowerCase()}`
    : 'Chênh lệch ròng tháng gần nhất'

  return (
    <div className="min-h-full bg-slate-50/70 py-6 px-4 sm:px-6 lg:px-8 pb-16">
      <div className="max-w-7xl mx-auto">
        {/* Breadcrumb / Navigation back (if provided) & Page Title Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#0A66C2] transition-colors mb-2 cursor-pointer"
              >
                <ArrowLeftIcon size={14} weight="bold" />
                <span>Quay lại</span>
              </button>
            )}
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 leading-tight">
              Quản lý dòng tiền ví
            </h1>
            <p className="text-sm text-slate-600 font-normal mt-1 leading-relaxed">
              Theo dõi thống kê nạp tiền, rút tiền và lịch sử giao dịch ví qua SePay Bank Hub
              Sandbox
            </p>
          </div>
          <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-white text-emerald-700 border border-emerald-200/80 shadow-xs self-start sm:self-center">
            <ShieldCheckIcon size={16} weight="fill" className="text-emerald-600" />
            <span>SePay Sandbox • Dữ liệu đồng bộ</span>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div
            className={`mb-6 rounded-xl px-4 py-3.5 border flex flex-wrap items-center justify-between gap-3 text-sm ${
              walletNotFound
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex items-center gap-2.5 font-medium">
              <WarningCircleIcon size={20} weight="fill" className="shrink-0" />
              <span>{getWalletErrorMessage(error)}</span>
            </div>
            <button
              type="button"
              onClick={() => void refetchAll()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-current bg-white text-xs font-bold cursor-pointer hover:opacity-90"
            >
              <ArrowsClockwiseIcon size={14} weight="bold" />
              <span>Thử lại</span>
            </button>
          </div>
        )}

        {/* Page Banner */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#EAF2FA] via-[#F0F6FC] to-[#DDECF9] border border-[#BFDBFE] shadow-sm mb-6 p-6 sm:p-8 lg:p-9 transition-all">
          {/* Subtle geometric pattern */}
          <div
            className="absolute inset-0 opacity-[0.035] pointer-events-none"
            style={{
              backgroundImage: 'radial-gradient(circle at 1px 1px, #0A66C2 1px, transparent 0)',
              backgroundSize: '24px 24px',
            }}
          />

          {/* Atmospheric luminous glows */}
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-96 h-96 rounded-full bg-sky-200/50 blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-1/4 -mb-20 w-80 h-80 rounded-full bg-blue-100/60 blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-2xl">
              {/* Live Badge */}
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-white text-[#0A66C2] border border-sky-200 shadow-xs mb-3.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <SparkleIcon size={14} weight="fill" className="text-amber-500" />
                <span className="tracking-wide">Occupify Wallet Cashflow</span>
              </div>

              {/* Headline */}
              <h2 className="font-heading text-xl sm:text-2xl lg:text-[28px] font-extrabold tracking-tight text-slate-900 mb-2.5 leading-tight">
                Theo dõi dòng tiền nạp & rút ví minh bạch theo thời gian thực
              </h2>

              {/* Subtitle */}
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-normal">
                Tổng hợp toàn bộ giao dịch nạp tiền và rút tiền qua SePay Sandbox, giúp bạn kiểm
                soát biến động ví trong 6 tháng gần nhất và tra cứu chi tiết từng lệnh.
              </p>
            </div>

            {/* Elevated Metric Island */}
            <div className="flex sm:justify-start lg:justify-end shrink-0">
              <div className="bg-white/95 backdrop-blur-md rounded-2xl p-5 sm:px-6 border border-sky-200/80 shadow-md flex flex-col justify-center min-w-[230px]">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    {latestMonthLabel}
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      latestNetAmount < 0 ? 'bg-rose-500' : 'bg-emerald-500'
                    }`}
                  />
                </div>
                <div
                  className={`font-heading text-2xl sm:text-[28px] font-extrabold tracking-tight ${
                    latestNetAmount > 0
                      ? 'text-emerald-600'
                      : latestNetAmount < 0
                        ? 'text-rose-600'
                        : 'text-slate-700'
                  }`}
                >
                  {isLoadingSummary ? '...' : formatSignedVND(latestNetAmount)}
                </div>
                <div
                  className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-md border mt-2 self-start ${
                    latestNetAmount > 0
                      ? 'text-emerald-700 bg-emerald-50 border-emerald-200/60'
                      : latestNetAmount < 0
                        ? 'text-rose-700 bg-rose-50 border-rose-200/60'
                        : 'text-slate-600 bg-slate-50 border-slate-200/80'
                  }`}
                >
                  {latestNetAmount < 0 ? (
                    <TrendDownIcon size={14} weight="bold" />
                  ) : (
                    <TrendUpIcon size={14} weight="bold" />
                  )}
                  <span>
                    {latestNetAmount > 0
                      ? 'Dòng tiền nạp ròng dương'
                      : latestNetAmount < 0
                        ? 'Tiền rút cao hơn tiền nạp'
                        : 'Chưa có biến động ròng'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Summary Metric Cards */}
        <FinancialSummaryCards
          totalIn={totalIn}
          totalOut={totalOut}
          cashflowMonths={cashflowMonths}
          hasDateFilter={hasDateFilter}
          isLoading={isLoadingSummary}
        />

        {/* 3. Interactive Line Chart Section */}
        <CashflowLineChart data={cashflowMonths} isLoading={isLoadingSummary} />

        {/* 4. Filter & Search Toolbar */}
        <FinancialFilterToolbar
          appliedFilters={appliedFilters}
          onApplyFilter={handleApplyFilter}
          onResetFilter={handleResetFilter}
        />

        {/* 5. Transactions Data Table */}
        <FinancialTransactionsTable
          transactions={transactions}
          page={pagination.page}
          size={pagination.size}
          totalElements={pagination.totalElements}
          totalPages={pagination.totalPages}
          onPageChange={setPage}
          isLoading={isLoadingTransactions}
          isFetching={isFetchingTransactions}
        />
      </div>
    </div>
  )
}

export default FinancialHistoryPage
