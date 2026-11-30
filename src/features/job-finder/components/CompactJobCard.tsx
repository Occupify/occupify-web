import { SparkleIcon, MapPinIcon, BuildingsIcon, CheckIcon } from '@phosphor-icons/react'
import type { JobMatchItem } from '../types/search'

interface CompactJobCardProps {
  job: JobMatchItem
  matchedSkillsLower: Set<string>
  isSelected: boolean
  onSelect: (job: JobMatchItem) => void
  onSkillClick: (skillName: string) => void
}

function parseSkills(raw: string): string[] {
  if (!raw) return []
  return raw
    .split(/[,;|]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s.toLowerCase() !== 'none')
}

function getScoreColors(score: number): { bg: string; fg: string } {
  if (score >= 0.72)
    return { bg: 'var(--color-success-bg, #e5f6e8)', fg: 'var(--color-success-fg, #057642)' }
  if (score >= 0.52)
    return { bg: 'var(--color-primary-50, #eaf1fa)', fg: 'var(--color-primary-500, #0a66c2)' }
  return { bg: 'var(--color-warning-bg, #fff4d6)', fg: 'var(--color-warning-fg, #915907)' }
}

export function CompactJobCard({
  job,
  matchedSkillsLower,
  isSelected,
  onSelect,
  onSkillClick,
}: CompactJobCardProps) {
  const skills = parseSkills(job.required_skills)
  const simPct = Math.round(job.similarity * 100)
  const badge = getScoreColors(job.similarity)

  return (
    <article
      onClick={() => onSelect(job)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect(job)
        }
      }}
      tabIndex={0}
      role="button"
      aria-pressed={isSelected}
      className={`rounded-lg border p-3.5 text-left transition-all cursor-pointer ${
        isSelected
          ? 'border-[var(--color-primary-500)] bg-[var(--color-primary-50)]/40 ring-2 ring-[var(--color-primary-500)]/20 shadow-xs'
          : 'border-[var(--border-default)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] hover:shadow-xs'
      }`}
    >
      {/* Row 1: Title + Similarity Pill */}
      <div className="flex items-start justify-between gap-2.5">
        <h3 className="min-w-0 flex-1 text-[14.5px] font-semibold leading-snug text-[var(--text-primary)] line-clamp-1">
          {job.title}
        </h3>
        <span
          className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-bold tabular-nums"
          style={{ backgroundColor: badge.bg, color: badge.fg }}
          title="Độ tương đồng ngữ nghĩa AI"
        >
          <SparkleIcon size={11} weight="fill" aria-hidden="true" />
          {simPct}%
        </span>
      </div>

      {/* Row 2: Company · Location · Salary */}
      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)] truncate max-w-[180px]">
          <BuildingsIcon
            size={13}
            aria-hidden="true"
            className="shrink-0 text-[var(--text-tertiary)]"
          />
          <span className="truncate">{job.company}</span>
        </span>
        <span className="inline-flex items-center gap-1 truncate max-w-[130px]">
          <MapPinIcon
            size={13}
            aria-hidden="true"
            className="shrink-0 text-[var(--text-tertiary)]"
          />
          <span className="truncate">{job.locations || 'Việt Nam'}</span>
        </span>
        <span className="font-semibold text-[var(--color-success-fg, #057642)] tabular-nums truncate">
          {job.salary_raw || 'Thương lượng'}
        </span>
      </div>

      {/* Row 3: Up to 4 clean skill chips */}
      {skills.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {skills.slice(0, 4).map((skill) => {
            const low = skill.toLowerCase()
            const isMatched =
              matchedSkillsLower.has(low) ||
              Array.from(matchedSkillsLower).some((m) => low.includes(m) || m.includes(low))
            return (
              <button
                key={skill}
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onSkillClick(skill)
                }}
                title={`Định vị "${skill}" trên sơ đồ GNN`}
                className={`inline-flex max-w-[160px] items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  isMatched
                    ? 'bg-[var(--color-primary-50)] text-[var(--color-primary-500)] hover:bg-[var(--color-primary-100)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--border-default)] hover:text-[var(--text-primary)]'
                }`}
              >
                {isMatched && (
                  <CheckIcon size={10} weight="bold" className="shrink-0" aria-hidden="true" />
                )}
                <span className="min-w-0 truncate whitespace-nowrap">{skill}</span>
              </button>
            )
          })}
          {skills.length > 4 && (
            <span className="text-[11px] font-medium text-[var(--text-tertiary)] tabular-nums">
              +{skills.length - 4}
            </span>
          )}
        </div>
      )}
    </article>
  )
}
