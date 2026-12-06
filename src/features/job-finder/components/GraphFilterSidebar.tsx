import { useMemo, useState } from 'react'
import {
  ArrowCounterClockwiseIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CheckIcon,
  FunnelIcon,
  GitBranchIcon,
  MagnifyingGlassIcon,
  XIcon,
} from '@phosphor-icons/react'
import { DEFAULT_GRAPH_FILTER_STATE } from '../api/constants.ts'
import { JOB_DOMAINS } from '../api/domain-library.ts'
import type {
  DomainId,
  GraphFilterState,
  GraphHopLevel,
  GraphNode,
  IndexedMarketGraph,
} from '../types/index.ts'

export interface GraphFilterSidebarProps {
  indexed: IndexedMarketGraph
  filterState: GraphFilterState
  onChangeFilter: (next: GraphFilterState) => void
  onResetFilter: () => void
  domainCounts: Record<DomainId, number>
  visibleNodeCount: number
  totalNodeCount: number
  visibleEdgeCount: number
  isOpen: boolean
  onToggleOpen: () => void
}

const LEVEL_OPTIONS: Array<{ value: GraphHopLevel; label: string; desc: string }> = [
  { value: 1, label: 'Level 1', desc: 'Chỉ các nút nối trực tiếp' },
  { value: 2, label: 'Level 2', desc: 'Mở rộng thêm nút nối từ Level 1' },
  { value: 3, label: 'Level 3', desc: 'Mở rộng mạng lưới tới bậc 3' },
]

export function GraphFilterSidebar({
  indexed,
  filterState,
  onChangeFilter,
  onResetFilter,
  domainCounts,
  visibleNodeCount,
  totalNodeCount,
  visibleEdgeCount,
  isOpen,
  onToggleOpen,
}: GraphFilterSidebarProps) {
  const [skillQuery, setSkillQuery] = useState('')

  const sortedSkills = useMemo(() => {
    return [...indexed.skills].sort((a, b) => b.job_count - a.job_count)
  }, [indexed.skills])

  const filteredSkillOptions = useMemo(() => {
    const q = skillQuery.trim().toLowerCase()
    const list = q ? sortedSkills.filter((s) => s.name.toLowerCase().includes(q)) : sortedSkills
    return list.slice(0, 45)
  }, [sortedSkills, skillQuery])

  const selectedSkillNodes = useMemo(() => {
    return filterState.skills
      .map((id) => indexed.nodeById.get(id))
      .filter((n): n is GraphNode => Boolean(n))
  }, [filterState.skills, indexed.nodeById])

  const showTypeChanged =
    filterState.showTypes.skill !== DEFAULT_GRAPH_FILTER_STATE.showTypes.skill ||
    filterState.showTypes.company !== DEFAULT_GRAPH_FILTER_STATE.showTypes.company

  const activeFilterCount =
    (filterState.domain !== null ? 1 : 0) +
    filterState.skills.length +
    (showTypeChanged ? 1 : 0) +
    (filterState.level > 1 ? 1 : 0)

  const toggleDomain = (domainId: DomainId) => {
    onChangeFilter({
      ...filterState,
      domain: filterState.domain === domainId ? null : domainId,
    })
  }

  const toggleSkill = (skillId: string) => {
    const exists = filterState.skills.includes(skillId)
    const nextSkills = exists
      ? filterState.skills.filter((id) => id !== skillId)
      : [...filterState.skills, skillId]
    onChangeFilter({ ...filterState, skills: nextSkills })
  }

  const toggleShowType = (key: 'skill' | 'company') => {
    onChangeFilter({
      ...filterState,
      showTypes: {
        ...filterState.showTypes,
        [key]: !filterState.showTypes[key],
      },
    })
  }

  const setLevel = (level: GraphHopLevel) => {
    onChangeFilter({ ...filterState, level })
  }

  if (!isOpen) {
    return (
      <div className="pointer-events-auto absolute right-3 top-14 z-30">
        <button
          type="button"
          onClick={onToggleOpen}
          className="inline-flex items-center gap-1.5 rounded-full border border-occupify-border bg-occupify-elevated/95 px-3 py-1.5 text-xs font-semibold text-occupify-ink shadow-sm backdrop-blur-xs hover:border-occupify-primary hover:text-occupify-primary cursor-pointer"
          aria-label="Mở bảng bộ lọc đồ thị"
        >
          <CaretLeftIcon size={13} weight="bold" aria-hidden="true" />
          <FunnelIcon
            size={14}
            weight={activeFilterCount > 0 ? 'fill' : 'regular'}
            aria-hidden="true"
          />
          <span>Bộ lọc</span>
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-occupify-primary px-1.5 py-0.5 text-xs font-bold text-white tabular-nums">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>
    )
  }

  return (
    <aside
      aria-label="Bảng bộ lọc đồ thị GNN"
      className="job-finder-filter-sidebar z-30 flex h-full shrink-0 flex-col border-l border-occupify-border bg-occupify-elevated shadow-sm"
    >
      {/* Sidebar Header */}
      <div className="flex items-center justify-between gap-2 border-b border-occupify-border px-3 py-2.5">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-occupify-ink">
          <FunnelIcon
            size={14}
            weight="fill"
            className="text-occupify-primary"
            aria-hidden="true"
          />
          <span>Bộ lọc đồ thị</span>
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-occupify-primary px-1.5 text-xs font-bold text-white tabular-nums">
              {activeFilterCount}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleOpen}
          title="Thu gọn bảng bộ lọc"
          aria-label="Thu gọn bảng bộ lọc"
          className="rounded-full p-1 text-occupify-ink-muted hover:bg-occupify-surface-subtle hover:text-occupify-ink cursor-pointer"
        >
          <CaretRightIcon size={15} weight="bold" aria-hidden="true" />
        </button>
      </div>

      {/* Live Stats Bar */}
      <div className="flex items-center justify-between border-b border-occupify-border bg-occupify-surface px-3 py-2 text-xs">
        <span className="font-medium text-occupify-ink-muted tabular-nums">
          Đang hiện <strong className="text-occupify-ink">{visibleNodeCount}</strong>/
          {totalNodeCount} nút · <strong className="text-occupify-ink">{visibleEdgeCount}</strong>{' '}
          cạnh
        </span>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={onResetFilter}
            className="inline-flex items-center gap-1 font-semibold text-occupify-primary hover:underline cursor-pointer"
          >
            <ArrowCounterClockwiseIcon size={12} weight="bold" aria-hidden="true" />
            Đặt lại
          </button>
        )}
      </div>

      {/* Scrollable Filter Sections */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {/* 1. Job Domain Filter */}
        <section aria-label="Lọc theo lĩnh vực công việc">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-occupify-ink-muted">
              Domain việc làm
            </h3>
            {filterState.domain !== null && (
              <button
                type="button"
                onClick={() => onChangeFilter({ ...filterState, domain: null })}
                className="text-xs font-semibold text-occupify-primary hover:underline cursor-pointer"
              >
                Bỏ chọn
              </button>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {JOB_DOMAINS.map((domain) => {
              const active = filterState.domain === domain.id
              return (
                <button
                  key={domain.id}
                  type="button"
                  onClick={() => toggleDomain(domain.id)}
                  title={domain.description}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-transparent text-white shadow-2xs'
                      : 'border-occupify-border bg-occupify-elevated text-occupify-ink hover:border-occupify-border-strong hover:bg-occupify-surface'
                  }`}
                  style={active ? { backgroundColor: domain.color } : undefined}
                >
                  <span
                    className="inline-block h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: active ? '#FFFFFF' : domain.color }}
                    aria-hidden="true"
                  />
                  <span>{domain.shortLabel}</span>
                  <span
                    className={`text-xs tabular-nums ${
                      active ? 'text-white/85' : 'text-occupify-ink-subtle'
                    }`}
                  >
                    {domainCounts[domain.id]}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        {/* 2. Multi-Hop Level */}
        <section aria-label="Độ sâu Graph">
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-occupify-ink-muted">
            <GitBranchIcon size={13} className="text-occupify-primary" aria-hidden="true" />
            Độ sâu Graph (Level)
          </h3>

          <div className="grid grid-cols-3 gap-1">
            {LEVEL_OPTIONS.map((opt) => {
              const active = filterState.level === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setLevel(opt.value)}
                  title={opt.desc}
                  aria-pressed={active}
                  className={`rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-occupify-primary text-white shadow-2xs'
                      : 'border border-occupify-border bg-occupify-elevated text-occupify-ink-muted hover:bg-occupify-primary-soft hover:text-occupify-primary'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </section>

        {/* 3. Display Types */}
        <section aria-label="Loại hiển thị">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-occupify-ink-muted">
            Hiển thị trên đồ thị
          </h3>
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-occupify-ink cursor-pointer select-none">
              <input
                type="checkbox"
                checked={filterState.showTypes.skill}
                onChange={() => toggleShowType('skill')}
                className="h-3.5 w-3.5 rounded accent-occupify-primary cursor-pointer"
              />
              <span>Skill</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-occupify-ink cursor-pointer select-none">
              <input
                type="checkbox"
                checked={filterState.showTypes.company}
                onChange={() => toggleShowType('company')}
                className="h-3.5 w-3.5 rounded accent-occupify-primary cursor-pointer"
              />
              <span>Company</span>
            </label>
          </div>
        </section>

        {/* 4. Multi-Select Skill Filter */}
        <section aria-label="Lọc theo kỹ năng" className="pb-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-occupify-ink-muted">
              Kỹ năng ({filterState.skills.length})
            </h3>
            {filterState.skills.length > 0 && (
              <button
                type="button"
                onClick={() => onChangeFilter({ ...filterState, skills: [] })}
                className="text-xs font-semibold text-occupify-primary hover:underline cursor-pointer"
              >
                Xóa hết
              </button>
            )}
          </div>

          {selectedSkillNodes.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {selectedSkillNodes.map((sk) => (
                <span
                  key={sk.id}
                  className="inline-flex items-center gap-1 rounded-full bg-occupify-primary-soft px-2 py-0.5 text-xs font-semibold text-occupify-primary"
                >
                  <span className="max-w-36 truncate">{sk.name}</span>
                  <button
                    type="button"
                    onClick={() => toggleSkill(sk.id)}
                    aria-label={`Bỏ chọn ${sk.name}`}
                    className="rounded-full p-0.5 hover:bg-occupify-primary/15 cursor-pointer"
                  >
                    <XIcon size={10} weight="bold" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Skill Search Box */}
          <div className="relative mt-2">
            <MagnifyingGlassIcon
              size={13}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-occupify-ink-subtle"
              aria-hidden="true"
            />
            <input
              type="text"
              value={skillQuery}
              onChange={(e) => setSkillQuery(e.target.value)}
              placeholder="Tìm kỹ năng (VD: python, aws...)"
              className="w-full rounded-lg border border-occupify-border-strong bg-occupify-elevated py-1.5 pl-7 pr-7 text-xs text-occupify-ink placeholder:text-occupify-ink-subtle focus:border-occupify-primary focus:outline-none"
            />
            {skillQuery && (
              <button
                type="button"
                onClick={() => setSkillQuery('')}
                aria-label="Xóa từ khóa kỹ năng"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-occupify-ink-subtle hover:text-occupify-ink cursor-pointer"
              >
                <XIcon size={12} aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Scrollable Multi-Select Skill List */}
          <div className="mt-1.5 max-h-56 overflow-y-auto rounded-lg border border-occupify-border bg-occupify-surface p-1 space-y-0.5">
            {filteredSkillOptions.length === 0 ? (
              <p className="px-2 py-3 text-center text-xs text-occupify-ink-subtle">
                Không tìm thấy kỹ năng phù hợp.
              </p>
            ) : (
              filteredSkillOptions.map((sk) => {
                const checked = filterState.skills.includes(sk.id)
                return (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={() => toggleSkill(sk.id)}
                    aria-pressed={checked}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-xs transition-colors cursor-pointer ${
                      checked
                        ? 'bg-occupify-primary-soft font-semibold text-occupify-primary'
                        : 'text-occupify-ink hover:bg-occupify-elevated'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-xs border ${
                          checked
                            ? 'border-occupify-primary bg-occupify-primary text-white'
                            : 'border-occupify-border-strong bg-occupify-elevated'
                        }`}
                        aria-hidden="true"
                      >
                        {checked && <CheckIcon size={10} weight="bold" />}
                      </span>
                      <span className="truncate">{sk.name}</span>
                    </span>
                    <span className="shrink-0 text-xs text-occupify-ink-subtle tabular-nums">
                      {sk.job_count}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </section>
      </div>
    </aside>
  )
}
