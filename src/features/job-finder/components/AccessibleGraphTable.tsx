import { useMemo, useState } from 'react'
import { GraphIcon, SortDescendingIcon } from '@phosphor-icons/react'
import { COMPANY_CLUSTER_META, formatRoleLabel } from '../api/constants.ts'
import type { GraphNode, IndexedMarketGraph } from '../types/index.ts'
import { getSkillBridges } from '../utils/graph-utils.ts'

export interface AccessibleGraphTableProps {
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
    <div className="flex h-full flex-col bg-occupify-elevated">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-occupify-border bg-occupify-surface px-4 py-2.5">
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
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                subTab === t.key
                  ? 'bg-occupify-primary text-white'
                  : 'border border-occupify-border bg-occupify-elevated text-occupify-ink-muted hover:bg-occupify-primary-soft hover:text-occupify-primary'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {subTab === 'skills' && (
          <div className="flex items-center gap-1.5 text-xs">
            <SortDescendingIcon size={14} className="text-occupify-ink-subtle" aria-hidden="true" />
            <label htmlFor="table-skill-sort" className="sr-only">
              Sắp xếp kỹ năng
            </label>
            <select
              id="table-skill-sort"
              value={skillSort}
              onChange={(e) => setSkillSort(e.target.value as 'job_count' | 'role_entropy')}
              className="rounded-sm border border-occupify-border-strong bg-occupify-elevated px-2 py-1 text-xs font-semibold text-occupify-ink"
            >
              <option value="job_count">Số tin IT</option>
              <option value="role_entropy">Entropy chuyển vai trò</option>
            </select>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-auto">
        {subTab === 'skills' && (
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-occupify-border bg-occupify-elevated">
              <tr className="text-xs font-semibold text-occupify-ink-muted">
                <th className="px-4 py-2.5">Kỹ năng</th>
                <th className="px-3 py-2.5 text-right">Tin IT</th>
                <th className="px-3 py-2.5 text-right">Entropy</th>
                <th className="px-3 py-2.5">Top Cầu nối GNN</th>
                <th className="px-3 py-2.5 text-right">Sơ đồ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-occupify-border">
              {skills.map((sk) => {
                const bridges = getSkillBridges(sk.id, indexed).slice(0, 3)
                const isSelected = selectedNodeId === sk.id
                return (
                  <tr
                    key={sk.id}
                    onClick={() => onSelectNode(sk.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-occupify-primary-soft' : 'hover:bg-occupify-surface'
                    }`}
                  >
                    <td className="px-4 py-2 font-semibold text-occupify-ink">
                      <span>{sk.name}</span>
                      {sk.source === 'bge_m3_inductive' && (
                        <span className="ml-1.5 rounded-sm bg-occupify-warning-soft px-1.5 py-0.5 text-xs font-semibold text-occupify-warning">
                          OOV
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">
                      {sk.job_count}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-occupify-ink-muted">
                      {sk.role_entropy.toFixed(2)}
                    </td>
                    <td className="px-3 py-2 text-xs text-occupify-ink-muted">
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
                        className="inline-flex items-center gap-1 rounded-full border border-occupify-primary/30 px-2.5 py-0.5 text-xs font-semibold text-occupify-primary hover:bg-occupify-primary-soft cursor-pointer"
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
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-occupify-border bg-occupify-elevated">
              <tr className="text-xs font-semibold text-occupify-ink-muted">
                <th className="px-4 py-2.5">Doanh nghiệp</th>
                <th className="px-3 py-2.5 text-right">Tin IT</th>
                <th className="px-3 py-2.5">Cụm hệ sinh thái</th>
                <th className="px-3 py-2.5">Kỹ năng chính</th>
                <th className="px-3 py-2.5 text-right">Sơ đồ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-occupify-border">
              {companies.map((c) => {
                const meta = COMPANY_CLUSTER_META[c.cluster]
                return (
                  <tr
                    key={c.id}
                    onClick={() => onSelectNode(c.id)}
                    className={`cursor-pointer transition-colors ${
                      selectedNodeId === c.id
                        ? 'bg-occupify-primary-soft'
                        : 'hover:bg-occupify-surface'
                    }`}
                  >
                    <td className="px-4 py-2 font-semibold text-occupify-ink">{c.name}</td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">
                      {c.job_count}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className="inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-semibold whitespace-nowrap"
                        style={{
                          backgroundColor: meta?.bgTint ?? '#EAF1FA',
                          color: meta?.color ?? '#0A66C2',
                        }}
                      >
                        {meta?.shortName ?? `Cụm ${c.cluster}`}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-xs text-occupify-ink-muted">
                      {c.top_skills.slice(0, 3).join(', ')}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onJumpToCanvas(c.id)
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-occupify-primary/30 px-2.5 py-0.5 text-xs font-semibold text-occupify-primary hover:bg-occupify-primary-soft cursor-pointer"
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
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-occupify-border bg-occupify-elevated">
              <tr className="text-xs font-semibold text-occupify-ink-muted">
                <th className="px-4 py-2.5">Nhóm vai trò IT</th>
                <th className="px-3 py-2.5 text-right">Tổng tin tuyển dụng</th>
                <th className="px-3 py-2.5 text-right">Sơ đồ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-occupify-border">
              {roles.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => onSelectNode(r.id)}
                  className={`cursor-pointer transition-colors ${
                    selectedNodeId === r.id
                      ? 'bg-occupify-primary-soft'
                      : 'hover:bg-occupify-surface'
                  }`}
                >
                  <td className="px-4 py-2.5 font-semibold text-occupify-ink">
                    {formatRoleLabel(r.name)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold text-occupify-primary tabular-nums">
                    {r.job_count}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onJumpToCanvas(r.id)
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-occupify-primary/30 px-2.5 py-0.5 text-xs font-semibold text-occupify-primary hover:bg-occupify-primary-soft cursor-pointer"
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
