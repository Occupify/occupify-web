import { useMemo, useState } from 'react'
import { GraphIcon, SortDescendingIcon } from '@phosphor-icons/react'
import { COMPANY_CLUSTER_META, formatRoleLabel } from '../constants'
import type { GraphNode } from '../types/graph'
import { getSkillBridges, type IndexedMarketGraph } from '../api/graph-utils'

interface AccessibleGraphTableProps {
  nodes: GraphNode[]
  indexed: IndexedMarketGraph
  selectedNodeId: string | null
  onSelectNode: (nodeId: string) => void
  onJumpToCanvas: (nodeId: string) => void
}

type TableSubTab = 'skills' | 'companies' | 'roles'

export function AccessibleGraphTable({
  nodes,
  indexed,
  selectedNodeId,
  onSelectNode,
  onJumpToCanvas,
}: AccessibleGraphTableProps) {
  const [subTab, setSubTab] = useState<TableSubTab>('skills')
  const [skillSort, setSkillSort] = useState<'job_count' | 'role_entropy'>('job_count')

  const skills = useMemo(() => {
    return nodes
      .filter((n) => n.type === 'skill')
      .sort((a, b) =>
        skillSort === 'role_entropy'
          ? b.role_entropy - a.role_entropy || b.job_count - a.job_count
          : b.job_count - a.job_count,
      )
  }, [nodes, skillSort])

  const companies = useMemo(() => {
    return nodes.filter((n) => n.type === 'company').sort((a, b) => b.job_count - a.job_count)
  }, [nodes])

  const roles = useMemo(() => {
    return nodes.filter((n) => n.type === 'role').sort((a, b) => b.job_count - a.job_count)
  }, [nodes])

  return (
    <div className="flex h-full flex-col bg-[var(--bg-elevated)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-2.5">
        <div
          className="flex items-center gap-1.5"
          role="tablist"
          aria-label="Bảng dữ liệu theo thực thể"
        >
          {(
            [
              { key: 'skills', label: `Kỹ năng (${skills.length})` },
              { key: 'companies', label: `Doanh nghiệp (${companies.length})` },
              { key: 'roles', label: `Vai trò (${roles.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={subTab === t.key}
              onClick={() => setSubTab(t.key)}
              className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
                subTab === t.key
                  ? 'bg-[var(--color-primary-500)] text-white'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-default)] hover:bg-[var(--color-primary-50)] hover:text-[var(--color-primary-500)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {subTab === 'skills' && (
          <div className="flex items-center gap-1.5 text-[12px]">
            <SortDescendingIcon
              size={14}
              className="text-[var(--text-tertiary)]"
              aria-hidden="true"
            />
            <label htmlFor="table-skill-sort" className="sr-only">
              Sắp xếp kỹ năng
            </label>
            <select
              id="table-skill-sort"
              value={skillSort}
              onChange={(e) => setSkillSort(e.target.value as 'job_count' | 'role_entropy')}
              className="rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1 text-[12px] font-semibold text-[var(--text-primary)]"
            >
              <option value="job_count">Số tin IT</option>
              <option value="role_entropy">Entropy chuyển vai trò</option>
            </select>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-auto">
        {subTab === 'skills' && (
          <table className="w-full border-collapse text-left text-[13px]">
            <thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] shadow-xs">
              <tr className="text-[12px] font-semibold text-[var(--text-tertiary)]">
                <th className="px-4 py-2.5">Kỹ năng</th>
                <th className="px-3 py-2.5 text-right">Tin IT</th>
                <th className="px-3 py-2.5 text-right">Entropy</th>
                <th className="px-3 py-2.5">Top Cầu nối GNN</th>
                <th className="px-3 py-2.5 text-right">Sơ đồ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {skills.map((sk) => {
                const bridges = getSkillBridges(sk.id, indexed).slice(0, 3)
                const isSelected = selectedNodeId === sk.id
                return (
                  <tr
                    key={sk.id}
                    onClick={() => onSelectNode(sk.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[var(--color-primary-50)]' : 'hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <td className="px-4 py-2 font-semibold text-[var(--text-primary)]">
                      <span>{sk.name}</span>
                      {sk.source === 'bge_m3_inductive' && (
                        <span className="ml-1.5 rounded bg-[var(--color-warning-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-warning-fg)]">
                          OOV
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums text-[var(--text-primary)]">
                      {sk.job_count}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-[var(--text-secondary)]">
                      {sk.role_entropy.toFixed(2)}
                    </td>
                    <td className="px-3 py-2 text-[12px] text-[var(--text-secondary)]">
                      {bridges.length > 0
                        ? bridges
                            .map((b) => `${b.node.name} (${Math.round(b.weight * 100)}%)`)
                            .join(', ')
                        : '—'}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onJumpToCanvas(sk.id)
                        }}
                        aria-label={`Xem ${sk.name} trên sơ đồ`}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--color-primary-500)]/30 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-primary-500)] hover:bg-[var(--color-primary-50)] cursor-pointer transition-colors"
                      >
                        <GraphIcon size={12} aria-hidden="true" />
                        Xem
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}

        {subTab === 'companies' && (
          <table className="w-full border-collapse text-left text-[13px]">
            <thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] shadow-xs">
              <tr className="text-[12px] font-semibold text-[var(--text-tertiary)]">
                <th className="px-4 py-2.5">Doanh nghiệp</th>
                <th className="px-3 py-2.5 text-right">Tin IT</th>
                <th className="px-3 py-2.5">Cụm hệ sinh thái</th>
                <th className="px-3 py-2.5">Kỹ năng chính</th>
                <th className="px-3 py-2.5 text-right">Sơ đồ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {companies.map((c) => {
                const meta = COMPANY_CLUSTER_META[c.cluster]
                return (
                  <tr
                    key={c.id}
                    onClick={() => onSelectNode(c.id)}
                    className={`cursor-pointer transition-colors ${
                      selectedNodeId === c.id
                        ? 'bg-[var(--color-primary-50)]'
                        : 'hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <td className="px-4 py-2 font-semibold text-[var(--text-primary)]">{c.name}</td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums text-[var(--text-primary)]">
                      {c.job_count}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap"
                        style={{
                          backgroundColor: meta?.bgTint ?? '#EAF1FA',
                          color: meta?.color ?? '#0A66C2',
                        }}
                      >
                        {meta?.shortName ?? `Cụm ${c.cluster}`}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-[12px] text-[var(--text-secondary)]">
                      {c.top_skills.slice(0, 3).join(', ')}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onJumpToCanvas(c.id)
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--color-primary-500)]/30 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-primary-500)] hover:bg-[var(--color-primary-50)] cursor-pointer transition-colors"
                      >
                        <GraphIcon size={12} aria-hidden="true" />
                        Xem
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}

        {subTab === 'roles' && (
          <table className="w-full border-collapse text-left text-[13px]">
            <thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] shadow-xs">
              <tr className="text-[12px] font-semibold text-[var(--text-tertiary)]">
                <th className="px-4 py-2.5">Nhóm vai trò IT</th>
                <th className="px-3 py-2.5 text-right">Tổng tin tuyển dụng</th>
                <th className="px-3 py-2.5 text-right">Sơ đồ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {roles.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => onSelectNode(r.id)}
                  className={`cursor-pointer transition-colors ${
                    selectedNodeId === r.id
                      ? 'bg-[var(--color-primary-50)]'
                      : 'hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <td className="px-4 py-2.5 font-semibold text-[var(--text-primary)]">
                    {formatRoleLabel(r.name)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold text-[var(--color-primary-500)] tabular-nums">
                    {r.job_count}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onJumpToCanvas(r.id)
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--color-primary-500)]/30 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-primary-500)] hover:bg-[var(--color-primary-50)] cursor-pointer transition-colors"
                    >
                      <GraphIcon size={12} aria-hidden="true" />
                      Xem
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
