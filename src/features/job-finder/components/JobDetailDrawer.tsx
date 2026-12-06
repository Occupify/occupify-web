import { useEffect, useRef } from 'react'
import {
  ArrowSquareOutIcon,
  BriefcaseIcon,
  BuildingsIcon,
  CurrencyCircleDollarIcon,
  GraphIcon,
  MapPinIcon,
  SparkleIcon,
  XIcon,
} from '@phosphor-icons/react'
import { formatRoleLabel } from '../api/constants.ts'
import type { JobMatchItem } from '../types/index.ts'

export interface JobDetailDrawerProps {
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
        className="fixed inset-0 bg-slate-900/50 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <div className="job-finder-drawer-panel relative z-10 flex h-full w-full flex-col bg-occupify-elevated shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-occupify-border px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-sm bg-occupify-primary-soft px-2 py-0.5 text-xs font-semibold text-occupify-primary">
                Hạng #{job.rank} · {formatRoleLabel(job.role_category)}
              </span>
              {job.job_level && (
                <span className="rounded-sm bg-occupify-surface-subtle px-2 py-0.5 text-xs font-semibold text-occupify-ink-muted">
                  {job.job_level}
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-sm bg-occupify-success-soft px-2 py-0.5 text-xs font-semibold text-occupify-success tabular-nums">
                <SparkleIcon size={12} weight="fill" aria-hidden="true" />
                Khớp AI {(job.similarity * 100).toFixed(1)}%
              </span>
            </div>
            <h2
              id="job-drawer-title"
              className="mt-2 text-lg font-semibold leading-snug text-occupify-ink"
            >
              {job.title}
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-occupify-ink-muted">
              <BuildingsIcon size={16} aria-hidden="true" />
              {job.company}
            </p>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết công việc"
            className="shrink-0 rounded-full p-2 text-occupify-ink-muted hover:bg-occupify-surface-subtle hover:text-occupify-ink cursor-pointer"
          >
            <XIcon size={20} weight="bold" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Quick Meta Grid */}
          <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-occupify-border bg-occupify-surface p-3.5 sm:grid-cols-3">
            <div>
              <span className="block text-xs font-semibold uppercase text-occupify-ink-subtle">
                Mức lương
              </span>
              <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-occupify-success tabular-nums">
                <CurrencyCircleDollarIcon size={16} weight="fill" aria-hidden="true" />
                {job.salary_raw || 'Thương lượng'}
              </span>
            </div>
            <div>
              <span className="block text-xs font-semibold uppercase text-occupify-ink-subtle">
                Kinh nghiệm
              </span>
              <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-occupify-ink">
                <BriefcaseIcon size={15} aria-hidden="true" />
                {job.experience || 'Không yêu cầu'}
              </span>
            </div>
            <div>
              <span className="block text-xs font-semibold uppercase text-occupify-ink-subtle">
                Địa điểm
              </span>
              <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-occupify-ink">
                <MapPinIcon size={15} aria-hidden="true" />
                {job.locations || 'Việt Nam'}
              </span>
            </div>
          </div>

          {/* Skills Section with GNN Bridge Jump */}
          {skills.length > 0 && (
            <section>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-occupify-ink">
                  Kỹ năng yêu cầu (nhấn để xem cầu nối GNN)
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
                    className="inline-flex items-center gap-1 rounded-full border border-occupify-primary/25 bg-occupify-primary-soft px-3 py-1 text-xs font-semibold text-occupify-primary hover:bg-occupify-primary-soft-hover cursor-pointer"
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
            <h3 className="text-sm font-semibold text-occupify-ink">Mô tả công việc</h3>
            {job.description_text ? (
              <div className="mt-2 whitespace-pre-line text-sm leading-relaxed text-occupify-ink-muted">
                {job.description_text}
              </div>
            ) : (
              <p className="mt-2 text-xs text-occupify-ink-muted">
                Tin tuyển dụng từ API chỉ trả về thông tin tóm tắt. Bạn có thể mở đường dẫn tin gốc
                bên dưới để đọc toàn bộ mô tả chi tiết.
              </p>
            )}
          </section>

          {/* Requirements */}
          {job.requirements_text && (
            <section>
              <h3 className="text-sm font-semibold text-occupify-ink">Yêu cầu ứng viên</h3>
              <div className="mt-2 whitespace-pre-line text-sm leading-relaxed text-occupify-ink-muted">
                {job.requirements_text}
              </div>
            </section>
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-occupify-border bg-occupify-surface px-5 py-3.5">
          <button
            type="button"
            onClick={() => {
              onClose()
              onInspectCompanyInGraph(job.company)
            }}
            className="pro-btn pro-btn-secondary text-xs"
          >
            <GraphIcon size={16} aria-hidden="true" />
            Xem doanh nghiệp trên Bản đồ GNN
          </button>

          {job.url ? (
            <a
              href={job.url}
              target="_blank"
              rel="noopener noreferrer"
              className="pro-btn pro-btn-primary text-xs no-underline"
            >
              <span>Mở trang ứng tuyển</span>
              <ArrowSquareOutIcon size={16} aria-hidden="true" />
            </a>
          ) : (
            <button type="button" onClick={onClose} className="pro-btn pro-btn-primary text-xs">
              Đóng
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
