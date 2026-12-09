import { useEffect, useRef, useState } from 'react'
import {
  ArrowCounterClockwiseIcon,
  BuildingsIcon,
  FileTextIcon,
  MagnifyingGlassIcon,
  SlidersHorizontalIcon,
  SpinnerGapIcon,
  UploadSimpleIcon,
  WarningCircleIcon,
  XIcon,
} from '@phosphor-icons/react'
import { formatRoleLabel, LEVEL_OPTIONS, LOCATION_OPTIONS, ROLE_OPTIONS } from '../api/constants.ts'
import type {
  ApiHealthStatus,
  DataSourceMode,
  JobMatchItem,
  MinimalFilters,
  ParsedCvProfile,
} from '../types/index.ts'
import { CompactJobCard } from './CompactJobCard.tsx'

export interface SelectedCompanyContext {
  name: string
  directMatchCount: number
  topSkills: string[]
}

export interface JobListPaneProps {
  query: string
  onQueryChange: (value: string) => void
  onSubmitSearch: () => void
  filters: MinimalFilters
  onFiltersChange: (next: MinimalFilters) => void
  uploadedCv: ParsedCvProfile | null
  cvUploading: boolean
  cvError: string | null
  onUploadCvFile: (file: File) => void
  onClearCv: () => void
  activeSkills: string[]
  onRemoveSkill: (skill: string) => void
  selectedCompany?: SelectedCompanyContext | null
  onClearSelectedCompany?: () => void
  jobs: JobMatchItem[]
  isLoading: boolean
  dataSource: DataSourceMode
  apiHealth: ApiHealthStatus
  onRecheckHealth: () => void
  onSkillClick: (skillName: string) => void
  onResetAll: () => void
}

export function JobListPane({
  query,
  onQueryChange,
  onSubmitSearch,
  filters,
  onFiltersChange,
  uploadedCv,
  cvUploading,
  cvError,
  onUploadCvFile,
  onClearCv,
  activeSkills,
  onRemoveSkill,
  selectedCompany = null,
  onClearSelectedCompany,
  jobs,
  isLoading,
  dataSource,
  apiHealth,
  onRecheckHealth,
  onSkillClick,
  onResetAll,
}: JobListPaneProps) {
  const [filterOpen, setFilterOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  const activeFilterCount =
    (filters.role ? 1 : 0) + (filters.level ? 1 : 0) + (filters.location ? 1 : 0)

  useEffect(() => {
    if (!filterOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFilterOpen(false)
    }
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setFilterOpen(false)
      }
    }
    window.addEventListener('keydown', handleKey)
    window.addEventListener('mousedown', handleClickOutside)
    return () => {
      window.removeEventListener('keydown', handleKey)
      window.removeEventListener('mousedown', handleClickOutside)
    }
  }, [filterOpen])

  const matchedSkillsLower = new Set(activeSkills.map((s) => s.toLowerCase()))
  const hasContextChips = uploadedCv !== null || activeFilterCount > 0 || activeSkills.length > 0

  return (
    <section
      className="job-finder-list-pane flex h-full shrink-0 flex-col border-r border-occupify-border bg-occupify-surface"
      aria-label="Tìm kiếm và danh sách việc làm IT"
    >
      {/* Compact Sticky Search + Upload CV Header */}
      <div className="relative z-20 border-b border-occupify-border bg-occupify-elevated px-3.5 py-3">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onSubmitSearch()
          }}
          className="flex items-center gap-2"
        >
          {/* Searchbar */}
          <div className="relative min-w-0 flex-1">
            <MagnifyingGlassIcon
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-occupify-ink-subtle"
              aria-hidden="true"
            />
            <label htmlFor="workspace-job-search" className="sr-only">
              Tìm kiếm việc làm, kỹ năng hoặc vị trí IT
            </label>
            <input
              id="workspace-job-search"
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Tìm việc làm, kỹ năng (VD: Python, AI...)"
              className="pro-input-search py-2! pl-9! pr-7! text-sm!"
              autoComplete="off"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-occupify-ink-subtle hover:bg-occupify-surface-subtle hover:text-occupify-ink cursor-pointer"
              >
                <XIcon size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Compact Filter Popover Trigger */}
          <div className="relative shrink-0" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setFilterOpen((prev) => !prev)}
              aria-expanded={filterOpen}
              aria-label="Mở bộ lọc Cấp bậc, Địa điểm, Vai trò"
              title="Lọc nâng cao"
              className={`relative grid h-9 w-9 place-items-center rounded-full border transition-colors cursor-pointer ${
                filterOpen || activeFilterCount > 0
                  ? 'border-occupify-primary bg-occupify-primary-soft text-occupify-primary'
                  : 'border-occupify-border-strong bg-occupify-elevated text-occupify-ink-muted hover:bg-occupify-surface-subtle hover:text-occupify-ink'
              }`}
            >
              <SlidersHorizontalIcon size={17} aria-hidden="true" />
              {activeFilterCount > 0 && (
                <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-occupify-primary text-xs font-bold text-white tabular-nums">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {filterOpen && (
              <div
                role="dialog"
                aria-label="Bộ lọc tìm kiếm"
                className="job-finder-popover absolute right-0 top-11 z-40 rounded-xl border border-occupify-border bg-occupify-elevated p-3.5 shadow-lg space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-occupify-ink">Lọc nhanh</span>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={() => onFiltersChange({ role: '', level: '', location: '' })}
                      className="text-xs font-semibold text-occupify-primary hover:underline cursor-pointer"
                    >
                      Xóa lọc
                    </button>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="pop-role"
                    className="mb-1 block text-xs font-semibold text-occupify-ink-muted"
                  >
                    Nhóm vai trò
                  </label>
                  <select
                    id="pop-role"
                    value={filters.role}
                    onChange={(e) => onFiltersChange({ ...filters, role: e.target.value })}
                    className="pro-select py-1.5 text-xs"
                  >
                    {ROLE_OPTIONS.map((o) => (
                      <option key={o.value || 'all'} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="pop-level"
                    className="mb-1 block text-xs font-semibold text-occupify-ink-muted"
                  >
                    Cấp bậc
                  </label>
                  <select
                    id="pop-level"
                    value={filters.level}
                    onChange={(e) => onFiltersChange({ ...filters, level: e.target.value })}
                    className="pro-select py-1.5 text-xs"
                  >
                    {LEVEL_OPTIONS.map((o) => (
                      <option key={o.value || 'all'} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="pop-loc"
                    className="mb-1 block text-xs font-semibold text-occupify-ink-muted"
                  >
                    Địa điểm
                  </label>
                  <select
                    id="pop-loc"
                    value={filters.location}
                    onChange={(e) => onFiltersChange({ ...filters, location: e.target.value })}
                    className="pro-select py-1.5 text-xs"
                  >
                    <option value="">Tất cả địa điểm</option>
                    {LOCATION_OPTIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setFilterOpen(false)}
                  className="pro-btn pro-btn-primary w-full py-2 text-xs"
                >
                  Xong
                </button>
              </div>
            )}
          </div>

          {/* Upload CV Button directly next to Searchbar */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) onUploadCvFile(file)
              e.target.value = ''
            }}
          />
          <button
            type="button"
            disabled={cvUploading}
            onClick={() => fileInputRef.current?.click()}
            title="Tải lên CV (.pdf, .docx, .txt) để tự động tìm việc và tô sáng kỹ năng trên sơ đồ"
            className="pro-btn pro-btn-primary shrink-0 px-3.5 py-2 text-xs"
          >
            {cvUploading ? (
              <SpinnerGapIcon size={15} className="animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <UploadSimpleIcon size={15} weight="bold" className="shrink-0" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">Upload CV</span>
            <span className="sm:hidden">CV</span>
          </button>
        </form>

        {/* CV Parse Error (only if failed) */}
        {cvError && (
          <div
            role="alert"
            className="mt-2 flex items-center gap-1.5 rounded-md bg-occupify-error-soft px-2.5 py-1.5 text-xs font-medium text-occupify-error"
          >
            <WarningCircleIcon size={15} weight="fill" className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">{cvError}</span>
          </div>
        )}

        {/* Active Context Chips (Hidden completely when empty for calm UI) */}
        {hasContextChips && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {uploadedCv && (
              <span className="inline-flex max-w-56 items-center gap-1 rounded-full border border-occupify-success/30 bg-occupify-success-soft px-2.5 py-0.5 text-xs font-semibold text-occupify-success">
                <FileTextIcon size={13} weight="fill" className="shrink-0" aria-hidden="true" />
                <span className="min-w-0 truncate whitespace-nowrap">{uploadedCv.filename}</span>
                <button
                  type="button"
                  onClick={onClearCv}
                  aria-label="Gỡ CV đã tải lên"
                  className="shrink-0 rounded-full p-0.5 hover:bg-occupify-success/15 cursor-pointer"
                >
                  <XIcon size={11} weight="bold" aria-hidden="true" />
                </button>
              </span>
            )}

            {filters.role && (
              <span className="inline-flex items-center gap-1 rounded-full bg-occupify-surface-subtle px-2.5 py-0.5 text-xs font-semibold text-occupify-ink">
                <span>{formatRoleLabel(filters.role)}</span>
                <button
                  type="button"
                  onClick={() => onFiltersChange({ ...filters, role: '' })}
                  aria-label="Xóa lọc vai trò"
                  className="shrink-0 rounded-full p-0.5 hover:bg-occupify-border cursor-pointer"
                >
                  <XIcon size={11} aria-hidden="true" />
                </button>
              </span>
            )}

            {filters.level && (
              <span className="inline-flex items-center gap-1 rounded-full bg-occupify-surface-subtle px-2.5 py-0.5 text-xs font-semibold text-occupify-ink">
                <span>{filters.level}</span>
                <button
                  type="button"
                  onClick={() => onFiltersChange({ ...filters, level: '' })}
                  aria-label="Xóa lọc cấp bậc"
                  className="shrink-0 rounded-full p-0.5 hover:bg-occupify-border cursor-pointer"
                >
                  <XIcon size={11} aria-hidden="true" />
                </button>
              </span>
            )}

            {filters.location && (
              <span className="inline-flex items-center gap-1 rounded-full bg-occupify-surface-subtle px-2.5 py-0.5 text-xs font-semibold text-occupify-ink">
                <span>{filters.location}</span>
                <button
                  type="button"
                  onClick={() => onFiltersChange({ ...filters, location: '' })}
                  aria-label="Xóa lọc địa điểm"
                  className="shrink-0 rounded-full p-0.5 hover:bg-occupify-border cursor-pointer"
                >
                  <XIcon size={11} aria-hidden="true" />
                </button>
              </span>
            )}

            {activeSkills.slice(0, 6).map((sk) => (
              <span
                key={sk}
                className="inline-flex max-w-36 items-center gap-1 rounded-full bg-occupify-primary-soft px-2.5 py-0.5 text-xs font-semibold text-occupify-primary"
              >
                <span className="min-w-0 truncate whitespace-nowrap">{sk}</span>
                <button
                  type="button"
                  onClick={() => onRemoveSkill(sk)}
                  aria-label={`Gỡ kỹ năng ${sk}`}
                  className="shrink-0 rounded-full p-0.5 hover:bg-occupify-primary/15 cursor-pointer"
                >
                  <XIcon size={11} aria-hidden="true" />
                </button>
              </span>
            ))}
            {activeSkills.length > 6 && (
              <span className="text-xs font-semibold text-occupify-ink-muted tabular-nums">
                +{activeSkills.length - 6} kỹ năng
              </span>
            )}
          </div>
        )}

        {/* Selected Company Context Banner (Right -> Left sync when clicking a Company node) */}
        {selectedCompany && (
          <div className="mt-2.5 flex items-start justify-between gap-2 rounded-lg border border-occupify-primary/25 bg-occupify-primary-soft/75 px-2.5 py-2 text-xs">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 font-semibold text-occupify-primary">
                <BuildingsIcon size={14} weight="fill" className="shrink-0" aria-hidden="true" />
                <span className="truncate">{selectedCompany.name}</span>
              </div>
              <p className="mt-0.5 text-[11.5px] leading-snug text-occupify-ink-muted">
                {selectedCompany.directMatchCount > 0 ? (
                  <>
                    Tìm thấy{' '}
                    <strong className="font-semibold text-occupify-ink">
                      {selectedCompany.directMatchCount}
                    </strong>{' '}
                    tin đang mở của công ty này.
                  </>
                ) : (
                  <>
                    Hiện chưa có tin đang mở của công ty này — đang gợi ý việc làm tương tự theo kỹ
                    năng:{' '}
                    <strong className="font-semibold text-occupify-ink">
                      {selectedCompany.topSkills.slice(0, 4).join(', ')}
                    </strong>
                    .
                  </>
                )}
              </p>
            </div>
            {onClearSelectedCompany && (
              <button
                type="button"
                onClick={onClearSelectedCompany}
                aria-label="Bỏ lọc theo công ty"
                title="Bỏ lọc công ty"
                className="shrink-0 rounded-full p-1 text-occupify-ink-subtle hover:bg-occupify-primary/15 hover:text-occupify-primary cursor-pointer"
              >
                <XIcon size={13} weight="bold" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Quiet Single-line Result Count + Clickable API Status Pill */}
        <div className="mt-2 flex items-center justify-between text-xs text-occupify-ink-muted">
          <span className="tabular-nums">
            {isLoading ? 'Đang tìm việc làm phù hợp...' : `${jobs.length} việc làm phù hợp`}
          </span>
          <button
            type="button"
            onClick={onRecheckHealth}
            title={
              apiHealth.online || dataSource === 'live'
                ? `Job Finder API trực tuyến (${apiHealth.indexedJobs ?? '—'} tin đang tuyển) — nhấn để kiểm tra lại`
                : 'Chế độ dữ liệu mẫu Offline — nhấn để kiểm tra kết nối Job Finder API'
            }
            aria-label="Kiểm tra trạng thái kết nối Job Finder API"
            className="inline-flex items-center gap-1.5 rounded-full border border-occupify-border bg-occupify-surface px-2.5 py-0.5 text-xs font-semibold text-occupify-ink-muted hover:border-occupify-primary/40 hover:text-occupify-primary transition-colors cursor-pointer"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                apiHealth.online || dataSource === 'live'
                  ? 'bg-occupify-success'
                  : 'bg-occupify-warning-dot'
              }`}
              aria-hidden="true"
            />
            <span>{dataSource === 'live' ? 'BAAI/bge-m3 Live' : 'Dữ liệu mẫu'}</span>
          </button>
        </div>
      </div>

      {/* Scrollable Minimal Job Feed */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2" aria-busy={isLoading}>
        {isLoading ? (
          [1, 2, 3, 4, 5].map((idx) => (
            <div key={idx} className="pro-card p-3.5 space-y-2" aria-hidden="true">
              <div className="job-finder-skeleton h-4 w-3/4" />
              <div className="job-finder-skeleton h-3.5 w-2/3" />
              <div className="flex gap-1.5 pt-1">
                <div className="job-finder-skeleton h-5 w-14 rounded-full" />
                <div className="job-finder-skeleton h-5 w-16 rounded-full" />
                <div className="job-finder-skeleton h-5 w-14 rounded-full" />
              </div>
            </div>
          ))
        ) : jobs.length === 0 ? (
          <div className="pro-card flex flex-col items-center justify-center px-5 py-12 text-center">
            <MagnifyingGlassIcon
              size={28}
              className="text-occupify-ink-subtle"
              aria-hidden="true"
            />
            <p className="mt-2.5 text-sm font-semibold text-occupify-ink">
              Chưa có việc làm khớp bộ lọc hiện tại
            </p>
            <button
              type="button"
              onClick={onResetAll}
              className="pro-btn pro-btn-secondary mt-3 px-4 py-1.5 text-xs"
            >
              <ArrowCounterClockwiseIcon size={14} aria-hidden="true" />
              Đặt lại tìm kiếm
            </button>
          </div>
        ) : (
          jobs.map((job) => (
            <CompactJobCard
              key={`${job.job_id}-${job.rank}`}
              job={job}
              matchedSkillsLower={matchedSkillsLower}
              onSkillClick={onSkillClick}
            />
          ))
        )}
      </div>
    </section>
  )
}
