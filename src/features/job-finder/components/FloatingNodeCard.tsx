import {
  XIcon,
  GitBranchIcon,
  BuildingsIcon,
  BriefcaseIcon,
  MagnifyingGlassIcon,
  ArrowRightIcon,
} from '@phosphor-icons/react'
import { COMPANY_CLUSTER_META, formatRoleLabel } from '../constants'
import type { GraphNode } from '../types/graph'
import {
  getCompaniesForSkill,
  getSimilarCompanies,
  getSkillBridges,
  type IndexedMarketGraph,
} from '../api/graph-utils'

interface FloatingNodeCardProps {
  node: GraphNode
  indexed: IndexedMarketGraph
  onSelectNode: (nodeId: string | null) => void
  onFilterJobs: (payload: { query?: string; skills?: string[]; role?: string }) => void
}

export function FloatingNodeCard({
  node,
  indexed,
  onSelectNode,
  onFilterJobs,
}: FloatingNodeCardProps) {
  if (node.type === 'skill') {
    const bridges = getSkillBridges(node.id, indexed).slice(0, 5)
    const topCompanies = getCompaniesForSkill(node.id, indexed).slice(0, 3)

    return (
      <aside
        aria-label={`Chi tiết kỹ năng ${node.name}`}
        className="absolute right-3 top-16 z-30 flex max-h-[calc(100%-124px)] w-[308px] flex-col rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)]/96 shadow-lg backdrop-blur-xs"
      >
        <div className="flex items-start justify-between gap-2 border-b border-[var(--border-default)] px-3.5 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="rounded bg-[var(--color-primary-50)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--color-primary-500)]">
                Kỹ năng
              </span>
              {node.source === 'bge_m3_inductive' && (
                <span className="rounded bg-[var(--color-warning-bg)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--color-warning-fg)]">
                  OOV 2026
                </span>
              )}
              <span className="text-[11px] font-semibold text-[var(--text-tertiary)] tabular-nums">
                {node.job_count} tin · H={node.role_entropy.toFixed(2)}
              </span>
            </div>
            <h2 className="mt-1 truncate text-[16px] font-semibold text-[var(--text-primary)]">
              {node.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onSelectNode(null)}
            aria-label="Đóng thẻ chi tiết"
            className="rounded-full p-1 text-[var(--text-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            <XIcon size={16} weight="bold" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3">
          {bridges.length > 0 && (
            <div>
              <h3 className="flex items-center gap-1 text-[12px] font-semibold text-[var(--text-secondary)]">
                <GitBranchIcon
                  size={13}
                  className="text-[var(--color-primary-500)]"
                  aria-hidden="true"
                />
                Cầu nối kỹ năng GNN
              </h3>
              <ul className="mt-1.5 space-y-1">
                {bridges.map(({ node: bNode, weight }) => (
                  <li key={bNode.id}>
                    <button
                      type="button"
                      onClick={() => onSelectNode(bNode.id)}
                      className="flex w-full items-center justify-between gap-2 rounded-md bg-[var(--bg-subtle)] px-2.5 py-1.5 text-left text-[12.5px] hover:bg-[var(--color-primary-50)] cursor-pointer transition-colors"
                    >
                      <span className="truncate font-semibold text-[var(--text-primary)]">
                        {bNode.name}
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0 text-[11px] font-bold text-[var(--color-success-fg, #057642)] tabular-nums">
                        {Math.round(weight * 100)}%
                        <ArrowRightIcon
                          size={11}
                          className="text-[var(--text-tertiary)]"
                          aria-hidden="true"
                        />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {topCompanies.length > 0 && (
            <div>
              <h3 className="text-[12px] font-semibold text-[var(--text-secondary)]">
                Tuyển nhiều nhất
              </h3>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {topCompanies.map(({ node: cNode, weight }) => (
                  <button
                    key={cNode.id}
                    type="button"
                    onClick={() => onSelectNode(cNode.id)}
                    className="rounded-full border border-[var(--border-default)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--text-primary)] hover:border-[var(--color-primary-500)] hover:text-[var(--color-primary-500)] cursor-pointer transition-colors"
                  >
                    {cNode.name} ({weight})
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-[var(--border-default)] p-3">
          <button
            type="button"
            onClick={() =>
              onFilterJobs({
                query: node.name,
                skills: [node.name, ...bridges.slice(0, 2).map((b) => b.node.name)],
              })
            }
            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[var(--color-primary-500)] px-4 py-2 text-[12.5px] font-semibold text-white shadow-xs hover:bg-[var(--color-primary-600)] transition-colors cursor-pointer"
          >
            <MagnifyingGlassIcon size={14} weight="bold" aria-hidden="true" />
            Lọc việc làm theo {node.name}
          </button>
        </div>
      </aside>
    )
  }

  if (node.type === 'company') {
    const meta = COMPANY_CLUSTER_META[node.cluster]
    const competitors = getSimilarCompanies(node, indexed, 4)

    return (
      <aside
        aria-label={`Chi tiết doanh nghiệp ${node.name}`}
        className="absolute right-3 top-16 z-30 flex max-h-[calc(100%-124px)] w-[308px] flex-col rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)]/96 shadow-lg backdrop-blur-xs"
      >
        <div className="flex items-start justify-between gap-2 border-b border-[var(--border-default)] px-3.5 py-3">
          <div className="min-w-0">
            <span
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-semibold"
              style={{
                backgroundColor: meta?.bgTint ?? '#EAF1FA',
                color: meta?.color ?? '#0A66C2',
              }}
            >
              <BuildingsIcon size={11} weight="fill" aria-hidden="true" />
              {meta?.shortName ?? `Cụm ${node.cluster}`}
            </span>
            <h2 className="mt-1 text-[16px] font-semibold leading-snug text-[var(--text-primary)] break-words">
              {node.name}
            </h2>
            <p className="text-[11.5px] text-[var(--text-secondary)] tabular-nums">
              {node.job_count} tin IT · {formatRoleLabel(node.dominant_role)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectNode(null)}
            aria-label="Đóng thẻ chi tiết"
            className="rounded-full p-1 text-[var(--text-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            <XIcon size={16} weight="bold" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3">
          <div>
            <h3 className="text-[12px] font-semibold text-[var(--text-secondary)]">
              Kỹ năng chủ đạo
            </h3>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {node.top_skills.slice(0, 6).map((sk) => (
                <button
                  key={sk}
                  type="button"
                  onClick={() => {
                    const id = `skill:${sk.toLowerCase()}`
                    if (indexed.nodeById.has(id)) onSelectNode(id)
                  }}
                  className="rounded-full bg-[var(--color-primary-50)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--color-primary-500)] hover:bg-[var(--color-primary-100)] cursor-pointer transition-colors"
                >
                  {sk}
                </button>
              ))}
            </div>
          </div>

          {competitors.length > 0 && (
            <div>
              <h3 className="text-[12px] font-semibold text-[var(--text-secondary)]">
                Cùng tệp nhân sự (GNN)
              </h3>
              <ul className="mt-1.5 space-y-1">
                {competitors.map(({ node: cNode, proximityScore }) => (
                  <li key={cNode.id}>
                    <button
                      type="button"
                      onClick={() => onSelectNode(cNode.id)}
                      className="flex w-full items-center justify-between gap-2 rounded-md bg-[var(--bg-subtle)] px-2.5 py-1.5 text-left text-[12.5px] hover:bg-[var(--color-primary-50)] cursor-pointer transition-colors"
                    >
                      <span className="truncate font-semibold text-[var(--text-primary)]">
                        {cNode.name}
                      </span>
                      <span className="shrink-0 text-[11px] font-bold text-[var(--color-primary-500)] tabular-nums">
                        {Math.round(proximityScore * 100)}%
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="border-t border-[var(--border-default)] p-3">
          <button
            type="button"
            onClick={() =>
              onFilterJobs({
                query: node.top_skills.slice(0, 4).join(', '),
                skills: node.top_skills.slice(0, 5),
                role: node.dominant_role,
              })
            }
            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[var(--color-primary-500)] px-4 py-2 text-[12.5px] font-semibold text-white shadow-xs hover:bg-[var(--color-primary-600)] transition-colors cursor-pointer"
          >
            <MagnifyingGlassIcon size={14} weight="bold" aria-hidden="true" />
            Lọc việc làm cùng tech stack
          </button>
        </div>
      </aside>
    )
  }

  // Role Node
  const roleSkills = indexed.skills
    .filter((s) => s.dominant_role === node.name)
    .sort((a, b) => b.job_count - a.job_count)
    .slice(0, 6)

  return (
    <aside
      aria-label={`Chi tiết vai trò ${formatRoleLabel(node.name)}`}
      className="absolute right-3 top-16 z-30 flex w-[300px] flex-col rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)]/96 shadow-lg backdrop-blur-xs"
    >
      <div className="flex items-start justify-between gap-2 border-b border-[var(--border-default)] px-3.5 py-3">
        <div>
          <span className="inline-flex items-center gap-1 rounded bg-[var(--color-primary-700)] px-1.5 py-0.5 text-[10.5px] font-semibold text-white">
            <BriefcaseIcon size={11} weight="fill" aria-hidden="true" />
            Vai trò IT
          </span>
          <h2 className="mt-1 text-[16px] font-semibold text-[var(--text-primary)]">
            {formatRoleLabel(node.name)}
          </h2>
          <p className="text-[11.5px] text-[var(--text-secondary)] tabular-nums">
            {node.job_count} tin tuyển dụng
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSelectNode(null)}
          aria-label="Đóng thẻ chi tiết"
          className="rounded-full p-1 text-[var(--text-tertiary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
        >
          <XIcon size={16} weight="bold" aria-hidden="true" />
        </button>
      </div>

      <div className="px-3.5 py-3">
        <h3 className="text-[12px] font-semibold text-[var(--text-secondary)]">
          Kỹ năng tiêu biểu
        </h3>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {roleSkills.map((sk) => (
            <button
              key={sk.id}
              type="button"
              onClick={() => onSelectNode(sk.id)}
              className="rounded-full bg-[var(--color-primary-50)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--color-primary-500)] hover:bg-[var(--color-primary-100)] cursor-pointer transition-colors"
            >
              {sk.name}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-[var(--border-default)] p-3">
        <button
          type="button"
          onClick={() =>
            onFilterJobs({
              role: node.name,
              skills: roleSkills.slice(0, 3).map((s) => s.name),
            })
          }
          className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[var(--color-primary-500)] px-4 py-2 text-[12.5px] font-semibold text-white shadow-xs hover:bg-[var(--color-primary-600)] transition-colors cursor-pointer"
        >
          <MagnifyingGlassIcon size={14} weight="bold" aria-hidden="true" />
          Lọc việc làm nhóm này
        </button>
      </div>
    </aside>
  )
}
