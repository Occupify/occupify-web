import { useMemo, useState } from 'react'
import {
  BuildingsIcon,
  ChartScatterIcon,
  MagnifyingGlassIcon,
  SparkleIcon,
  WarningCircleIcon,
  XIcon,
} from '@phosphor-icons/react'
import {
  COMPANY_CLUSTER_META,
  DEFAULT_GRAPH_FILTER_STATE,
  formatRoleLabel,
} from '../api/constants.ts'
import type { GraphFilterState, IndexedMarketGraph, MarketGraphData } from '../types/index.ts'
import { applyGraphFilters } from '../utils/graph-utils.ts'
import { EChartsMarketGraph } from './EChartsMarketGraph.tsx'
import { GraphFilterSidebar } from './GraphFilterSidebar.tsx'

export interface MarketGraphPaneProps {
  graphData: MarketGraphData | null
  indexed: IndexedMarketGraph | null
  loading: boolean
  error: string | null
  selectedNodeId: string | null
  onSelectNode: (nodeId: string | null) => void
  highlightedNodeIds: Set<string>
  filterState?: GraphFilterState
  onChangeFilterState?: (next: GraphFilterState) => void
  cvFocusNodeIds?: Set<string> | null
  cvMatchedSkillCount?: number
  cvMatchedCompanyCount?: number
  cvActiveCompanyCount?: number
  cvInactiveCompanyIds?: Set<string>
  cvActiveJobCountByCompany?: Map<string, number>
  isCvFocusActive?: boolean
  onToggleCvFocus?: () => void
}

export function MarketGraphPane({
  graphData,
  indexed,
  loading,
  error,
  selectedNodeId,
  onSelectNode,
  highlightedNodeIds,
  filterState: controlledFilterState,
  onChangeFilterState,
  cvFocusNodeIds = null,
  cvMatchedSkillCount = 0,
  cvMatchedCompanyCount = 0,
  cvActiveCompanyCount = 0,
  cvInactiveCompanyIds,
  cvActiveJobCountByCompany,
  isCvFocusActive = false,
  onToggleCvFocus,
}: MarketGraphPaneProps) {
  const [searchText, setSearchText] = useState('')
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [localFilterState, setLocalFilterState] = useState<GraphFilterState>(
    DEFAULT_GRAPH_FILTER_STATE,
  )
  const [sidebarOpen, setSidebarOpen] = useState(true)

  const filterState = controlledFilterState ?? localFilterState
  const setFilterState = onChangeFilterState ?? setLocalFilterState

  const hasCvMatches = Boolean(cvFocusNodeIds && cvFocusNodeIds.size > 0)
  const effectiveCvFocusIds = isCvFocusActive && hasCvMatches ? cvFocusNodeIds : null
  const cvInactiveCompanyCount = cvInactiveCompanyIds?.size ?? 0

  const filtered = useMemo(() => {
    if (!graphData) {
      return {
        nodes: [],
        edges: [],
        hopDepths: null,
        domainCounts: { software: 0, devops_cloud: 0, ai: 0, management: 0 },
      }
    }
    return applyGraphFilters(
      graphData.nodes,
      graphData.edges,
      filterState,
      selectedNodeId,
      effectiveCvFocusIds,
    )
  }, [graphData, filterState, selectedNodeId, effectiveCvFocusIds])

  const selectedSkillIdSet = useMemo(() => new Set(filterState.skills), [filterState.skills])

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
        className="flex h-full flex-1 items-center justify-center bg-occupify-surface p-6"
        aria-busy="true"
      >
        <div className="job-finder-skeleton h-3/4 w-5/6 rounded-xl" />
      </section>
    )
  }

  if (error || !graphData || !indexed) {
    return (
      <section className="flex h-full flex-1 items-center justify-center bg-occupify-surface p-6">
        <div
          role="alert"
          className="pro-card flex max-w-md items-start gap-2.5 border-occupify-error/30 bg-occupify-error-soft p-4 text-occupify-error"
        >
          <WarningCircleIcon
            size={20}
            weight="fill"
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">Không thể tải Sơ đồ Thị trường IT</p>
            <p className="mt-0.5 text-xs">{error ?? 'Thiếu dữ liệu đồ thị GNN.'}</p>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      className="relative flex h-full flex-1 overflow-hidden bg-occupify-surface"
      aria-label="Sơ đồ thị trường việc làm IT (GNN)"
    >
      {/* Left/Main Canvas Column */}
      <div className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        {/* Minimal Single-Row Top Bar (Floating on Canvas) */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
          {/* View Title Pill */}
          <div className="pointer-events-auto inline-flex items-center rounded-full border border-occupify-border bg-occupify-elevated/95 p-1 shadow-sm backdrop-blur-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-occupify-primary px-3 py-1 text-xs font-semibold text-white">
              <ChartScatterIcon size={14} aria-hidden="true" />
              <span>Không gian GNN 2D</span>
            </span>
          </div>

          {/* Compact Node Search Input */}
          <div className="job-finder-node-search pointer-events-auto relative">
            <MagnifyingGlassIcon
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-occupify-ink-subtle"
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
              className="w-full rounded-full border border-occupify-border-strong bg-occupify-elevated/95 py-1.5 pl-8 pr-7 text-xs text-occupify-ink shadow-sm backdrop-blur-xs placeholder:text-occupify-ink-subtle focus:border-occupify-primary focus:outline-none"
              autoComplete="off"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                aria-label="Xóa tìm nút"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-occupify-ink-subtle hover:bg-occupify-surface-subtle hover:text-occupify-ink cursor-pointer"
              >
                <XIcon size={12} aria-hidden="true" />
              </button>
            )}

            {dropdownOpen && searchResults.length > 0 && (
              <ul
                role="listbox"
                aria-label="Gợi ý nút trên sơ đồ"
                className="job-finder-search-dropdown absolute right-0 top-9 z-40 max-h-60 overflow-y-auto rounded-xl border border-occupify-border bg-occupify-elevated py-1 shadow-lg"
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
                      className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs hover:bg-occupify-primary-soft cursor-pointer"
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
                        <span className="truncate font-semibold text-occupify-ink">
                          {node.type === 'role' ? formatRoleLabel(node.name) : node.name}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs text-occupify-ink-subtle tabular-nums">
                        {node.job_count}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Floating Context Status Pill: CV Focus Mode / Selected Company / Search Highlight */}
        {(hasCvMatches || selectedNode || highlightedNodeIds.size > 0) && (
          <div className="pointer-events-none absolute left-3 top-14 z-20 flex flex-wrap items-center gap-2">
            {hasCvMatches && (
              <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-occupify-primary/25 bg-occupify-primary-soft/95 px-3 py-1 text-xs font-semibold text-occupify-primary shadow-xs backdrop-blur-xs tabular-nums">
                <SparkleIcon size={12} weight="fill" aria-hidden="true" />
                <span>
                  {isCvFocusActive ? 'Khớp CV: ' : 'Hồ sơ CV: '}
                  {cvMatchedSkillCount} kỹ năng ·{' '}
                  {cvInactiveCompanyCount > 0
                    ? `${cvActiveCompanyCount} đang tuyển · ${cvInactiveCompanyCount} chưa có tin mới`
                    : `${cvMatchedCompanyCount} công ty`}
                </span>
                {onToggleCvFocus && (
                  <button
                    type="button"
                    onClick={onToggleCvFocus}
                    className="ml-0.5 rounded-full border border-occupify-primary/30 bg-occupify-elevated px-2 py-0.5 text-[11px] font-semibold text-occupify-primary hover:bg-occupify-primary hover:text-white transition-colors cursor-pointer"
                  >
                    {isCvFocusActive ? 'Hiện toàn bộ' : 'Chỉ hiện khớp CV'}
                  </button>
                )}
              </div>
            )}

            {!hasCvMatches && highlightedNodeIds.size > 0 && !selectedNode && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-occupify-primary/25 bg-occupify-primary-soft/95 px-3 py-1 text-xs font-semibold text-occupify-primary shadow-xs backdrop-blur-xs tabular-nums">
                <SparkleIcon size={12} weight="fill" aria-hidden="true" />
                Đang tô sáng {highlightedNodeIds.size} kỹ năng khớp hồ sơ
              </span>
            )}

            {selectedNode && selectedNode.type === 'company' && (
              <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-occupify-border-strong bg-occupify-elevated/95 px-3 py-1 text-xs font-semibold text-occupify-ink shadow-xs backdrop-blur-xs">
                <BuildingsIcon
                  size={13}
                  weight="fill"
                  className="text-occupify-primary shrink-0"
                  aria-hidden="true"
                />
                <span className="max-w-52 truncate">{selectedNode.name}</span>
                <button
                  type="button"
                  onClick={() => onSelectNode(null)}
                  aria-label="Bỏ chọn công ty"
                  className="rounded-full p-0.5 text-occupify-ink-subtle hover:bg-occupify-surface-subtle hover:text-occupify-ink cursor-pointer"
                >
                  <XIcon size={12} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Main Content Area: Full-Bleed 2D Canvas */}
        <div className="min-h-0 flex-1">
          <EChartsMarketGraph
            nodes={filtered.nodes}
            edges={filtered.edges}
            indexed={indexed}
            viewMode="pca"
            selectedNodeId={selectedNodeId}
            highlightedNodeIds={highlightedNodeIds}
            inactiveCompanyIds={cvInactiveCompanyIds}
            activeJobCountByCompany={cvActiveJobCountByCompany}
            isCvFocusMode={Boolean(effectiveCvFocusIds)}
            hopDepths={filtered.hopDepths}
            selectedSkillIds={selectedSkillIdSet}
            colorByDomain={filterState.domain !== null}
            onSelectNode={onSelectNode}
          />
        </div>
      </div>

      {/* Right-Side Filter Sidebar */}
      <GraphFilterSidebar
        indexed={indexed}
        filterState={filterState}
        onChangeFilter={setFilterState}
        onResetFilter={() => {
          setFilterState(DEFAULT_GRAPH_FILTER_STATE)
          onSelectNode(null)
        }}
        domainCounts={filtered.domainCounts}
        visibleNodeCount={filtered.nodes.length}
        totalNodeCount={graphData.nodes.length}
        visibleEdgeCount={filtered.edges.length}
        isOpen={sidebarOpen}
        onToggleOpen={() => setSidebarOpen((prev) => !prev)}
      />
    </section>
  )
}
