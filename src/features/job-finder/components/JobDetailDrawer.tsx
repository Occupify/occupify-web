import { useEffect, useRef } from 'react'
import {
  XIcon,
  BuildingsIcon,
  MapPinIcon,
  BriefcaseIcon,
  CurrencyCircleDollarIcon,
  GraphIcon,
  ArrowSquareOutIcon,
  SparkleIcon,
} from '@phosphor-icons/react'
import { formatRoleLabel } from '../constants'
import type { JobMatchItem } from '../types/search'

interface JobDetailDrawerProps {
  job: JobMatchItem | null
  onClose: () => void
  onInspectSkillInGraph: (skill: string) => void
  onInspectCompanyInGraph: (company: string) => void
}

export function JobDetailDrawer({
  job,
  onClose,
  onInspectSkillInGraph,
  onInspectCompanyInGraph,
}: JobDetailDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!job) return
    const prevFocus = document.activeElement as HTMLElement | null
    closeBtnRef.current?.focus()

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      prevFocus?.focus?.()
    }
  }, [job, onClose])

  if (!job) return null

  const skills = job.required_skills
    ? job.required_skills
        .split(/[,;|]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : []

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-drawer-title"
    >
      {/* Scrim Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 transition-opacity backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <div className="relative z-10 flex h-full w-full max-w-[600px] flex-col bg-[var(--bg-elevated)] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-default)] px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-[var(--color-primary-50)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-primary-500)]">
                Hạng #{job.rank} · {formatRoleLabel(job.role_category)}
              </span>
              {job.job_level && (
                <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                  {job.job_level}
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded bg-[var(--color-success-bg, #e5f6e8)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-success-fg, #057642)] tabular-nums">
                <SparkleIcon size={12} weight="fill" aria-hidden="true" />
                Khớp AI {(job.similarity * 100).toFixed(1)}%
              </span>
            </div>
            <h2
              id="job-drawer-title"
              className="mt-2 text-[20px] font-semibold leading-snug text-[var(--text-primary)]"
            >
              {job.title}
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-[14px] font-medium text-[var(--text-secondary)]">
              <BuildingsIcon size={16} aria-hidden="true" className="text-[var(--text-tertiary)]" />
              {job.company}
            </p>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết công việc"
            className="rounded-full p-2 text-[var(--text-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer shrink-0 transition-colors"
          >
            <XIcon size={20} weight="bold" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Quick Meta Grid */}
          <div className="grid grid-cols-1 gap-2.5 rounded-lg bg-[var(--bg-subtle)] p-3.5 border border-[var(--border-default)] sm:grid-cols-3">
            <div>
              <span className="block text-[11px] font-semibold uppercase text-[var(--text-tertiary)]">
                Mức lương
              </span>
              <span className="mt-0.5 inline-flex items-center gap-1 text-[14px] font-semibold text-[var(--color-success-fg, #057642)] tabular-nums">
                <CurrencyCircleDollarIcon size={16} weight="fill" aria-hidden="true" />
                {job.salary_raw || 'Thương lượng'}
              </span>
            </div>
            <div>
              <span className="block text-[11px] font-semibold uppercase text-[var(--text-tertiary)]">
                Kinh nghiệm
              </span>
              <span className="mt-0.5 inline-flex items-center gap-1 text-[14px] font-semibold text-[var(--text-primary)]">
                <BriefcaseIcon
                  size={15}
                  aria-hidden="true"
                  className="text-[var(--text-tertiary)]"
                />
                {job.experience || 'Không yêu cầu'}
              </span>
            </div>
            <div>
              <span className="block text-[11px] font-semibold uppercase text-[var(--text-tertiary)]">
                Địa điểm
              </span>
              <span className="mt-0.5 inline-flex items-center gap-1 text-[14px] font-semibold text-[var(--text-primary)]">
                <MapPinIcon size={15} aria-hidden="true" className="text-[var(--text-tertiary)]" />
                {job.locations || 'Việt Nam'}
              </span>
            </div>
          </div>

          {/* Skills Section with GNN Bridge Jump */}
          {skills.length > 0 && (
            <section>
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                  Kỹ năng yêu cầu (nhấn để xem trên sơ đồ GNN)
                </h3>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {skills.map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => {
                      onClose()
                      onInspectSkillInGraph(skill)
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--color-primary-500)]/20 bg-[var(--color-primary-50)] px-3 py-1 text-[12px] font-semibold text-[var(--color-primary-500)] hover:bg-[var(--color-primary-100)] cursor-pointer transition-colors"
                  >
                    <GraphIcon size={13} aria-hidden="true" />
                    <span>{skill}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Description */}
          <section>
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
              Mô tả công việc
            </h3>
            {job.description_text ? (
              <div className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-[var(--text-secondary)]">
                {job.description_text}
              </div>
            ) : (
              <p className="mt-2 text-[13px] text-[var(--text-tertiary)]">
                Tin tuyển dụng lưu trữ thông tin tóm tắt. Bạn có thể mở đường dẫn tuyển dụng gốc để
                xem toàn bộ thông tin chi tiết.
              </p>
            )}
          </section>

          {/* Requirements */}
          {job.requirements_text && (
            <section>
              <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                Yêu cầu ứng viên
              </h3>
              <div className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-[var(--text-secondary)]">
                {job.requirements_text}
              </div>
            </section>
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-default)] bg-[var(--bg-subtle)] px-5 py-3.5">
          <button
            type="button"
            onClick={() => {
              onClose()
              onInspectCompanyInGraph(job.company)
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 py-2 text-[13px] font-semibold text-[var(--text-primary)] shadow-xs hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
          >
            <GraphIcon size={16} aria-hidden="true" />
            Xem trên Sơ đồ GNN
          </button>

          {job.url ? (
            <a
              href={job.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary-500)] px-4 py-2 text-[13px] font-semibold text-white shadow-xs hover:bg-[var(--color-primary-600)] cursor-pointer transition-colors"
            >
              <span>Mở trang ứng tuyển</span>
              <ArrowSquareOutIcon size={16} aria-hidden="true" />
            </a>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary-500)] px-4 py-2 text-[13px] font-semibold text-white shadow-xs hover:bg-[var(--color-primary-600)] cursor-pointer transition-colors"
            >
              Đóng
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
