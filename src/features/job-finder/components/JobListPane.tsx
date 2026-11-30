import { useEffect, useRef, useState } from 'react'
import {
  MagnifyingGlassIcon,
  SlidersHorizontalIcon,
  UploadSimpleIcon,
  XIcon,
  FileTextIcon,
  SpinnerGapIcon,
  ArrowCounterClockwiseIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import { LEVEL_OPTIONS, LOCATION_OPTIONS, ROLE_OPTIONS, formatRoleLabel } from '../constants'
import type { ApiHealthStatus, DataSourceMode, JobMatchItem } from '../types/search'
import type { ParsedCvProfile } from '../api/cv-parser'
import { CompactJobCard } from './CompactJobCard'

export interface MinimalFilters {
  role: string
  level: string
  location: string
}

interface JobListPaneProps {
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
  jobs: JobMatchItem[]
  isLoading: boolean
  dataSource: DataSourceMode
  apiHealth: ApiHealthStatus
  onRecheckHealth: () => void
  selectedJobId: string | null
  onSelectJob: (job: JobMatchItem) => void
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
  jobs,
  isLoading,
  dataSource,
  apiHealth,
  onRecheckHealth,
  selectedJobId,
  onSelectJob,
  onSkillClick,
  onResetAll,
}: JobListPaneProps) {
  const [filterOpen, setFilterOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  const activeFilterCount =
    (filters.role ? 1 : 0) + (filters.level ? 1 : 0) + (filters.location ? 1 : 0)

  // Close filter popover on Escape or outside click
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
      className="flex h-full w-full flex-col border-r border-[var(--border-default)] bg-[var(--bg-base)] lg:w-[440px] xl:w-[480px] shrink-0"
      aria-label="Tìm kiếm và danh sách việc làm IT"
    >
      {/* Compact Sticky Search + Upload CV Header */}
      <div className="relative z-20 border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-3.5 py-3">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onSubmitSearch()
          }}
          className="flex items-center gap-2"
        >
          {/* Brand Mark + status dot */}
          <button
            type="button"
            onClick={onRecheckHealth}
            title={
              apiHealth.online
                ? 'Occupify · Dữ liệu tìm kiếm AI sẵn sàng'
                : 'Occupify · Chế độ dữ liệu Offline sẵn sàng'
            }
            aria-label="Kiểm tra trạng thái kết nối"
            className="relative grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[16px] font-bold text-white bg-[var(--color-primary-500)] cursor-pointer"
          >
            O
            <span
              className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[var(--color-success-fg, #057642)]"
              aria-hidden="true"
            />
          </button>

          {/* Searchbar */}
          <div className="relative min-w-0 flex-1">
            <MagnifyingGlassIcon
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]"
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
              placeholder="Tìm việc, kỹ năng (Python, React, AI...)"
              className="w-full rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)] py-2 pl-9 pr-7 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--color-primary-500)] focus:bg-[var(--bg-elevated)] focus:outline-none transition-colors"
              autoComplete="off"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--text-tertiary)] hover:bg-[var(--border-default)] cursor-pointer"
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
                  ? 'border-[var(--color-primary-500)] bg-[var(--color-primary-50)] text-[var(--color-primary-500)]'
                  : 'border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <SlidersHorizontalIcon size={17} aria-hidden="true" />
              {activeFilterCount > 0 && (
                <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-[var(--color-primary-500)] text-[10px] font-bold text-white tabular-nums">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {filterOpen && (
              <div
                role="dialog"
                aria-label="Bộ lọc tìm kiếm"
                className="absolute right-0 top-11 z-40 w-[272px] rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3.5 shadow-xl space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                    Lọc nhanh
                  </span>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={() => onFiltersChange({ role: '', level: '', location: '' })}
                      className="text-[12px] font-semibold text-[var(--color-primary-500)] hover:underline cursor-pointer"
                    >
                      Xóa lọc
                    </button>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="pop-role"
                    className="mb-1 block text-[12px] font-semibold text-[var(--text-secondary)]"
                  >
                    Nhóm vai trò
                  </label>
                  <select
                    id="pop-role"
                    value={filters.role}
                    onChange={(e) => onFiltersChange({ ...filters, role: e.target.value })}
                    className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-base)] px-2.5 py-1.5 text-[13px] text-[var(--text-primary)] focus:border-[var(--color-primary-500)] focus:outline-none"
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
                    className="mb-1 block text-[12px] font-semibold text-[var(--text-secondary)]"
                  >
                    Cấp bậc
                  </label>
                  <select
                    id="pop-level"
                    value={filters.level}
                    onChange={(e) => onFiltersChange({ ...filters, level: e.target.value })}
                    className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-base)] px-2.5 py-1.5 text-[13px] text-[var(--text-primary)] focus:border-[var(--color-primary-500)] focus:outline-none"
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
                    className="mb-1 block text-[12px] font-semibold text-[var(--text-secondary)]"
                  >
                    Địa điểm
                  </label>
                  <select
                    id="pop-loc"
                    value={filters.location}
                    onChange={(e) => onFiltersChange({ ...filters, location: e.target.value })}
                    className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-base)] px-2.5 py-1.5 text-[13px] text-[var(--text-primary)] focus:border-[var(--color-primary-500)] focus:outline-none"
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
                  className="w-full rounded-full bg-[var(--color-primary-500)] py-1.5 text-[13px] font-semibold text-white hover:bg-[var(--color-primary-600)] transition-colors cursor-pointer"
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
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary-500)] px-3.5 py-2 text-[13px] font-semibold text-white shadow-xs hover:bg-[var(--color-primary-600)] shrink-0 transition-colors cursor-pointer disabled:opacity-60"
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

        {/* CV Parse Error */}
        {cvError && (
          <div
            role="alert"
            className="mt-2 flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12px] font-medium bg-[var(--color-error-bg, #fbe2e2)] text-[var(--color-error-fg, #b91c1c)]"
          >
            <WarningCircleIcon size={15} weight="fill" className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">{cvError}</span>
          </div>
        )}

        {/* Active Context Chips */}
        {hasContextChips && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {uploadedCv && (
              <span className="inline-flex max-w-[230px] items-center gap-1 rounded-full border border-[var(--color-success-border, #bbf7d0)] bg-[var(--color-success-bg, #e5f6e8)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--color-success-fg, #057642)]">
                <FileTextIcon size={13} weight="fill" className="shrink-0" aria-hidden="true" />
                <span className="min-w-0 truncate whitespace-nowrap">{uploadedCv.filename}</span>
                <button
                  type="button"
                  onClick={onClearCv}
                  aria-label="Gỡ CV đã tải lên"
                  className="shrink-0 rounded-full p-0.5 hover:bg-black/10 cursor-pointer"
                >
                  <XIcon size={11} weight="bold" aria-hidden="true" />
                </button>
              </span>
            )}

            {filters.role && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-default)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--text-secondary)]">
                <span>{formatRoleLabel(filters.role)}</span>
                <button
                  type="button"
                  onClick={() => onFiltersChange({ ...filters, role: '' })}
                  aria-label="Xóa lọc vai trò"
                  className="shrink-0 rounded-full p-0.5 hover:bg-black/10 cursor-pointer"
                >
                  <XIcon size={11} aria-hidden="true" />
                </button>
              </span>
            )}

            {filters.level && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-default)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--text-secondary)]">
                <span>{filters.level}</span>
                <button
                  type="button"
                  onClick={() => onFiltersChange({ ...filters, level: '' })}
                  aria-label="Xóa lọc cấp bậc"
                  className="shrink-0 rounded-full p-0.5 hover:bg-black/10 cursor-pointer"
                >
                  <XIcon size={11} aria-hidden="true" />
                </button>
              </span>
            )}

            {filters.location && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-default)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--text-secondary)]">
                <span>{filters.location}</span>
                <button
                  type="button"
                  onClick={() => onFiltersChange({ ...filters, location: '' })}
                  aria-label="Xóa lọc địa điểm"
                  className="shrink-0 rounded-full p-0.5 hover:bg-black/10 cursor-pointer"
                >
                  <XIcon size={11} aria-hidden="true" />
                </button>
              </span>
            )}

            {activeSkills.slice(0, 6).map((sk) => (
              <span
                key={sk}
                className="inline-flex max-w-[150px] items-center gap-1 rounded-full bg-[var(--color-primary-50)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--color-primary-500)]"
              >
                <span className="min-w-0 truncate whitespace-nowrap">{sk}</span>
                <button
                  type="button"
                  onClick={() => onRemoveSkill(sk)}
                  aria-label={`Gỡ kỹ năng ${sk}`}
                  className="shrink-0 rounded-full p-0.5 hover:bg-[var(--color-primary-500)]/15 cursor-pointer"
                >
                  <XIcon size={11} aria-hidden="true" />
                </button>
              </span>
            ))}
            {activeSkills.length > 6 && (
              <span className="text-[11px] font-semibold text-[var(--text-tertiary)] tabular-nums">
                +{activeSkills.length - 6} kỹ năng
              </span>
            )}
          </div>
        )}

        {/* Quiet Single-line Result Count */}
        <div className="mt-2 flex items-center justify-between text-[12px] text-[var(--text-secondary)]">
          <span className="tabular-nums">
            {isLoading ? 'Đang tìm việc làm phù hợp...' : `${jobs.length} việc làm phù hợp`}
          </span>
          <span className="font-medium">
            {dataSource === 'offline' ? 'Dữ liệu mẫu Offline' : 'Live'}
          </span>
        </div>
      </div>

      {/* Scrollable Minimal Job Feed */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2" aria-busy={isLoading}>
        {isLoading ? (
          [1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3.5 space-y-2 animate-pulse"
              aria-hidden="true"
            >
              <div className="flex justify-between gap-3">
                <div className="h-4 w-3/4 rounded bg-[var(--border-default)]" />
                <div className="h-5 w-12 rounded-full bg-[var(--border-default)]" />
              </div>
              <div className="h-3.5 w-2/3 rounded bg-[var(--border-subtle)]" />
              <div className="flex gap-1.5 pt-1">
                <div className="h-5 w-14 rounded-full bg-[var(--border-subtle)]" />
                <div className="h-5 w-16 rounded-full bg-[var(--border-subtle)]" />
                <div className="h-5 w-14 rounded-full bg-[var(--border-subtle)]" />
              </div>
            </div>
          ))
        ) : jobs.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] px-5 py-12 text-center">
            <MagnifyingGlassIcon
              size={28}
              className="text-[var(--text-tertiary)]"
              aria-hidden="true"
            />
            <p className="mt-2.5 text-[14px] font-semibold text-[var(--text-primary)]">
              Chưa có việc làm khớp bộ lọc hiện tại
            </p>
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-elevated)] mt-3 px-4 py-1.5 text-[12.5px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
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
              isSelected={selectedJobId === job.job_id}
              onSelect={onSelectJob}
              onSkillClick={onSkillClick}
            />
          ))
        )}
      </div>
    </section>
  )
}
