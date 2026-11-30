import { useMemo, useState } from 'react'
import {
  ChartScatterIcon,
  GraphIcon,
  TableIcon,
  MagnifyingGlassIcon,
  XIcon,
  SparkleIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import { COMPANY_CLUSTER_META, formatRoleLabel } from '../constants'
import type { GraphViewMode, MarketGraphData } from '../types/graph'
import { EChartsMarketGraph } from './EChartsMarketGraph'
import { AccessibleGraphTable } from './AccessibleGraphTable'
import type { IndexedMarketGraph } from '../api/graph-utils'
import { FloatingNodeCard } from './FloatingNodeCard'

interface MarketGraphPaneProps {
  graphData: MarketGraphData | null
  indexed: IndexedMarketGraph | null
  loading: boolean
  error: string | null
  selectedNodeId: string | null
  onSelectNode: (nodeId: string | null) => void
  highlightedNodeIds: Set<string>
  onFilterJobsFromNode: (payload: { query?: string; skills?: string[]; role?: string }) => void
}

export function MarketGraphPane({
  graphData,
  indexed,
  loading,
  error,
  selectedNodeId,
  onSelectNode,
  highlightedNodeIds,
  onFilterJobsFromNode,
}: MarketGraphPaneProps) {
  const [viewMode, setViewMode] = useState<GraphViewMode>('pca')
  const [searchText, setSearchText] = useState('')
  const [dropdownOpen, setDropdownOpen] = useState(false)

  // Keep clean default edge subset to prevent hairball clutter
  const cleanEdges = useMemo(() => {
    if (!graphData) return []
    return graphData.edges.filter(
      (e) => (e.type === 'gnn_skill_bridge' && e.weight >= 0.65) || e.type === 'hires_skill',
    )
  }, [graphData])

  const searchResults = useMemo(() => {
    if (!graphData) return []
    const q = searchText.trim().toLowerCase()
    if (!q) return []
    return graphData.nodes
      .filter((n) => n.name.toLowerCase().includes(q))
      .sort((a, b) => b.job_count - a.job_count)
      .slice(0, 8)
  }, [graphData, searchText])

  const selectedNode = useMemo(() => {
    if (!selectedNodeId || !indexed) return null
    return indexed.nodeById.get(selectedNodeId) ?? null
  }, [selectedNodeId, indexed])

  if (loading) {
    return (
      <section
        className="flex flex-1 h-full items-center justify-center bg-[var(--bg-base)] p-6"
        aria-busy="true"
      >
        <div className="h-[70%] w-[85%] rounded-xl bg-[var(--border-default)] animate-pulse" />
      </section>
    )
  }

  if (error || !graphData || !indexed) {
    return (
      <section className="flex flex-1 h-full items-center justify-center bg-[var(--bg-base)] p-6">
        <div
          role="alert"
          className="flex max-w-md items-start gap-2.5 rounded-xl border border-[var(--color-error-border, #fecaca)] bg-[var(--color-error-bg, #fbe2e2)] p-4 text-[var(--color-error-fg, #b91c1c)]"
        >
          <WarningCircleIcon
            size={20}
            weight="fill"
            className="shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">Không thể tải Sơ đồ Thị trường IT</p>
            <p className="mt-0.5 text-[12.5px]">{error ?? 'Thiếu dữ liệu đồ thị GNN.'}</p>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      className="relative flex flex-1 h-full flex-col overflow-hidden bg-[var(--bg-base)]"
      aria-label="Sơ đồ thị trường việc làm IT (GNN)"
    >
      {/* Minimal Single-Row Top Bar */}
      <div
        className={`z-30 flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 ${
          viewMode === 'table'
            ? 'border-b border-[var(--border-default)] bg-[var(--bg-elevated)]'
            : 'pointer-events-none absolute inset-x-0 top-0'
        }`}
      >
        {/* 3 View Modes Segmented Switcher */}
        <div
          className="pointer-events-auto inline-flex items-center gap-0.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-elevated)]/95 p-1 shadow-sm backdrop-blur-xs"
          role="tablist"
          aria-label="Chế độ xem sơ đồ"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'pca'}
            onClick={() => setViewMode('pca')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
              viewMode === 'pca'
                ? 'bg-[var(--color-primary-500)] text-white'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ChartScatterIcon size={14} aria-hidden="true" />
            <span>Không gian GNN 2D</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'force'}
            onClick={() => setViewMode('force')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
              viewMode === 'force'
                ? 'bg-[var(--color-primary-500)] text-white'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
            }`}
          >
            <GraphIcon size={14} aria-hidden="true" />
            <span>Mạng lưới kết nối</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'table'}
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
              viewMode === 'table'
                ? 'bg-[var(--color-primary-500)] text-white'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
            }`}
          >
            <TableIcon size={14} aria-hidden="true" />
            <span>Bảng dữ liệu</span>
          </button>
        </div>

        {/* Compact Node Search Input */}
        <div className="pointer-events-auto relative w-[195px] sm:w-[230px]">
          <MagnifyingGlassIcon
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]"
            aria-hidden="true"
          />
          <label htmlFor="graph-quick-search" className="sr-only">
            Tìm nút trên sơ đồ
          </label>
          <input
            id="graph-quick-search"
            type="text"
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value)
              setDropdownOpen(true)
            }}
            onFocus={() => setDropdownOpen(true)}
            onBlur={() => window.setTimeout(() => setDropdownOpen(false), 160)}
            placeholder="Tìm kỹ năng, công ty..."
            className="w-full rounded-full border border-[var(--border-default)] bg-[var(--bg-elevated)]/95 py-1.5 pl-8 pr-7 text-[12.5px] text-[var(--text-primary)] shadow-sm backdrop-blur-xs placeholder:text-[var(--text-tertiary)] focus:border-[var(--color-primary-500)] focus:outline-none"
            autoComplete="off"
          />
          {searchText && (
            <button
              type="button"
              onClick={() => setSearchText('')}
              aria-label="Xóa tìm nút"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[var(--text-tertiary)] hover:bg-[var(--border-default)] cursor-pointer"
            >
              <XIcon size={12} aria-hidden="true" />
            </button>
          )}

          {dropdownOpen && searchResults.length > 0 && (
            <ul
              role="listbox"
              aria-label="Gợi ý nút trên sơ đồ"
              className="absolute right-0 top-9 z-40 max-h-60 w-[260px] overflow-y-auto rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)] py-1 shadow-xl"
            >
              {searchResults.map((node) => (
                <li key={node.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      onSelectNode(node.id)
                      setSearchText(node.name)
                      setDropdownOpen(false)
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-[12.5px] hover:bg-[var(--color-primary-50)] cursor-pointer transition-colors"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="inline-block h-2 w-2 shrink-0"
                        style={{
                          borderRadius:
                            node.type === 'skill'
                              ? '9999px'
                              : node.type === 'company'
                                ? '2px'
                                : '0px',
                          transform: node.type === 'role' ? 'rotate(45deg)' : undefined,
                          backgroundColor:
                            node.type === 'role'
                              ? '#06407F'
                              : node.type === 'skill'
                                ? node.source === 'bge_m3_inductive'
                                  ? '#B07F00'
                                  : '#0A66C2'
                                : (COMPANY_CLUSTER_META[node.cluster]?.color ?? '#0A66C2'),
                        }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-semibold text-[var(--text-primary)]">
                        {node.type === 'role' ? formatRoleLabel(node.name) : node.name}
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] text-[var(--text-tertiary)] tabular-nums">
                      {node.job_count}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Subtle Highlight Pill when Left Search/CV matches skills on Graph */}
      {viewMode !== 'table' && highlightedNodeIds.size > 0 && !selectedNode && (
        <div className="pointer-events-none absolute left-3 top-14 z-20">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-primary-500)]/20 bg-[var(--color-primary-50)]/95 px-3 py-1 text-[11.5px] font-semibold text-[var(--color-primary-500)] shadow-xs backdrop-blur-xs tabular-nums">
            <SparkleIcon size={12} weight="fill" aria-hidden="true" />
            Đang tô sáng {highlightedNodeIds.size} kỹ năng khớp hồ sơ
          </span>
        </div>
      )}

      {/* Main Content Area */}
      <div className="min-h-0 flex-1">
        {viewMode === 'table' ? (
          <AccessibleGraphTable
            nodes={graphData.nodes}
            indexed={indexed}
            selectedNodeId={selectedNodeId}
            onSelectNode={onSelectNode}
            onJumpToCanvas={(nodeId) => {
              onSelectNode(nodeId)
              setViewMode('pca')
            }}
          />
        ) : (
          <EChartsMarketGraph
            nodes={graphData.nodes}
            edges={cleanEdges}
            indexed={indexed}
            viewMode={viewMode}
            selectedNodeId={selectedNodeId}
            highlightedNodeIds={highlightedNodeIds}
            onSelectNode={onSelectNode}
          />
        )}
      </div>

      {/* Floating Node Inspector */}
      {selectedNode && (
        <FloatingNodeCard
          node={selectedNode}
          indexed={indexed}
          onSelectNode={onSelectNode}
          onFilterJobs={onFilterJobsFromNode}
        />
      )}
    </section>
  )
}
