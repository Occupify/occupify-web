import { BuildingsIcon, CheckIcon, MapPinIcon } from '@phosphor-icons/react'
import type { JobMatchItem } from '../types/index.ts'

export interface CompactJobCardProps {
  job: JobMatchItem
  matchedSkillsLower: Set<string>
  onSkillClick: (skillName: string) => void
}

function parseSkills(raw: string): string[] {
  if (!raw) return []
  return raw
    .split(/[,;|]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s.toLowerCase() !== 'none')
}

function getSafeJobUrl(url?: string | null): string | null {
  const trimmed = url?.trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return null
}

export function CompactJobCard({ job, matchedSkillsLower, onSkillClick }: CompactJobCardProps) {
  const skills = parseSkills(job.required_skills)
  const safeUrl = getSafeJobUrl(job.url)

  return (
    <article
      className={`pro-card group relative p-3.5 text-left transition-colors ${
        safeUrl
          ? 'cursor-pointer hover:border-occupify-primary/40 hover:bg-occupify-surface/60'
          : ''
      }`}
    >
      {safeUrl && (
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Mở tin tuyển dụng: ${job.title} tại ${job.company}`}
          className="absolute inset-0 z-0 rounded-lg"
        />
      )}

      {/* Row 1: Title */}
      <div className="flex items-start justify-between gap-2.5">
        <h3
          className={`min-w-0 flex-1 text-sm font-semibold leading-snug text-occupify-ink line-clamp-1 transition-colors ${
            safeUrl ? 'group-hover:text-occupify-primary' : ''
          }`}
        >
          {job.title}
        </h3>
      </div>

      {/* Row 2: Company · Location · Salary */}
      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-occupify-ink-muted">
        <span className="inline-flex max-w-48 items-center gap-1 font-semibold text-occupify-ink/85 truncate">
          <BuildingsIcon
            size={13}
            aria-hidden="true"
            className="shrink-0 text-occupify-ink-subtle"
          />
          <span className="truncate">{job.company}</span>
        </span>
        <span className="inline-flex max-w-36 items-center gap-1 truncate">
          <MapPinIcon size={13} aria-hidden="true" className="shrink-0 text-occupify-ink-subtle" />
          <span className="truncate">{job.locations || 'Việt Nam'}</span>
        </span>
        <span className="font-semibold text-occupify-success tabular-nums truncate">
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
                className={`relative z-10 inline-flex max-w-40 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold transition-colors cursor-pointer ${
                  isMatched
                    ? 'bg-occupify-primary-soft text-occupify-primary hover:bg-occupify-primary-soft-hover'
                    : 'bg-occupify-surface-subtle text-occupify-ink-muted hover:bg-occupify-border hover:text-occupify-ink'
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
            <span className="text-xs font-medium text-occupify-ink-subtle tabular-nums">
              +{skills.length - 4}
            </span>
          )}
        </div>
      )}
    </article>
  )
}
