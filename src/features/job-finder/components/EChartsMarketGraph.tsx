import { useEffect, useMemo, useRef } from 'react'
import * as echarts from 'echarts'
import {
  MagnifyingGlassPlusIcon,
  MagnifyingGlassMinusIcon,
  ArrowsInSimpleIcon,
  CrosshairIcon,
} from '@phosphor-icons/react'
import { COMPANY_CLUSTER_META, formatRoleLabel } from '../constants'
import type { GraphEdge, GraphNode, GraphViewMode } from '../types/graph'
import type { IndexedMarketGraph } from '../api/graph-utils'

interface EChartsMarketGraphProps {
  nodes: GraphNode[]
  edges: GraphEdge[]
  indexed: IndexedMarketGraph
  viewMode: Exclude<GraphViewMode, 'table'>
  selectedNodeId: string | null
  highlightedNodeIds: Set<string>
  onSelectNode: (nodeId: string | null) => void
}

function computeSymbolSize(node: GraphNode): number {
  if (node.type === 'role') {
    return Math.round(22 + Math.sqrt(node.job_count) * 0.5)
  }
  if (node.type === 'company') {
    return Math.round(10 + Math.sqrt(node.job_count) * 1.5)
  }
  return Math.round(8 + Math.sqrt(node.job_count) * 1.05)
}

export function EChartsMarketGraph({
  nodes,
  edges,
  indexed,
  viewMode,
  selectedNodeId,
  highlightedNodeIds,
  onSelectNode,
}: EChartsMarketGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)
  const zoomRef = useRef<number>(1)

  const neighborIds = useMemo(() => {
    if (!selectedNodeId) return null
    const set = new Set<string>([selectedNodeId])
    for (const edge of edges) {
      if (edge.source === selectedNodeId) set.add(edge.target)
      else if (edge.target === selectedNodeId) set.add(edge.source)
    }
    return set
  }, [selectedNodeId, edges])

  const { renderNodes, renderEdges } = useMemo(() => {
    if (viewMode === 'pca') {
      return { renderNodes: nodes, renderEdges: edges }
    }
    if (selectedNodeId && neighborIds) {
      const subNodes = nodes.filter((n) => neighborIds.has(n.id))
      const subIdSet = new Set(subNodes.map((n) => n.id))
      const subEdges = edges.filter((e) => subIdSet.has(e.source) && subIdSet.has(e.target))
      return { renderNodes: subNodes, renderEdges: subEdges }
    }
    const roles = nodes.filter((n) => n.type === 'role')
    const highlighted = nodes.filter((n) => highlightedNodeIds.has(n.id))
    const topSkills = nodes
      .filter((n) => n.type === 'skill')
      .sort((a, b) => b.job_count - a.job_count)
      .slice(0, 70)
    const topCompanies = nodes
      .filter((n) => n.type === 'company')
      .sort((a, b) => b.job_count - a.job_count)
      .slice(0, 40)

    const uniqueMap = new Map<string, GraphNode>()
    for (const n of [...roles, ...highlighted, ...topSkills, ...topCompanies]) {
      uniqueMap.set(n.id, n)
    }
    const subNodes = Array.from(uniqueMap.values())
    const subIdSet = new Set(subNodes.map((n) => n.id))
    const subEdges = edges.filter((e) => subIdSet.has(e.source) && subIdSet.has(e.target))
    return { renderNodes: subNodes, renderEdges: subEdges }
  }, [viewMode, nodes, edges, selectedNodeId, neighborIds, highlightedNodeIds])

  const option = useMemo<echarts.EChartsOption>(() => {
    const scaleFactor = 1000
    const hasSearchHighlight = highlightedNodeIds.size > 0 && selectedNodeId === null

    const echartsNodes = renderNodes.map((node) => {
      const isSelected = node.id === selectedNodeId
      const isHighlighted = highlightedNodeIds.has(node.id)
      const isNeighbor = neighborIds ? neighborIds.has(node.id) : true
      const baseSize = computeSymbolSize(node)

      let symbol: string = 'circle'
      let color = '#0A66C2'
      let borderColor = '#FFFFFF'
      let borderWidth = 1.5

      if (node.type === 'role') {
        symbol = 'diamond'
        color = '#06407F'
        borderWidth = 2
      } else if (node.type === 'skill') {
        symbol = 'circle'
        if (node.source === 'bge_m3_inductive') {
          color = '#FFF4D6'
          borderColor = '#B07F00'
          borderWidth = 2.2
        } else {
          color = '#0A66C2'
        }
      } else {
        symbol = 'roundRect'
        color = COMPANY_CLUSTER_META[node.cluster]?.color ?? '#0A66C2'
      }

      if (isHighlighted && !isSelected) {
        borderColor = '#0A66C2'
        borderWidth = 3
      }
      if (isSelected) {
        borderColor = '#111827'
        borderWidth = 3
      }

      let x: number | undefined
      let y: number | undefined
      if (viewMode === 'pca') {
        if (node.type === 'role') {
          const pos = indexed.rolePositions.get(node.id) ?? { x: 0, y: 0 }
          x = pos.x * scaleFactor
          y = -pos.y * scaleFactor
        } else {
          x = node.x * scaleFactor
          y = -node.y * scaleFactor
        }
      }

      const opacity = selectedNodeId
        ? isNeighbor
          ? 0.96
          : 0.14
        : hasSearchHighlight
          ? isHighlighted || node.type === 'role'
            ? 0.98
            : 0.32
          : 0.92

      const showLabel =
        isSelected ||
        isHighlighted ||
        node.type === 'role' ||
        (neighborIds !== null && isNeighbor) ||
        (!hasSearchHighlight &&
          ((node.type === 'company' && node.job_count >= 35) ||
            (node.type === 'skill' && node.job_count >= 95)))

      return {
        id: node.id,
        name: node.type === 'role' ? formatRoleLabel(node.name) : node.name,
        value: node.job_count,
        x,
        y,
        symbol,
        symbolSize: isSelected
          ? Math.round(baseSize * 1.32)
          : isHighlighted
            ? Math.round(baseSize * 1.24)
            : baseSize,
        itemStyle: {
          color,
          borderColor,
          borderWidth,
          opacity,
          shadowBlur: isSelected || isHighlighted ? 14 : 0,
          shadowColor: isSelected
            ? 'rgba(17, 24, 39, 0.35)'
            : isHighlighted
              ? 'rgba(10, 102, 194, 0.55)'
              : 'transparent',
        },
        label: {
          show: showLabel,
          position: 'right' as const,
          distance: 5,
          fontSize: node.type === 'role' || isSelected || isHighlighted ? 12 : 11,
          fontWeight: node.type === 'role' || isSelected || isHighlighted ? 700 : 500,
          fontFamily: 'Inter, system-ui, sans-serif',
          color:
            isHighlighted && !isSelected
              ? '#0A66C2'
              : opacity < 0.4
                ? 'rgba(0,0,0,0.22)'
                : 'rgba(0,0,0,0.86)',
          backgroundColor: isSelected || isHighlighted ? 'rgba(255,255,255,0.92)' : 'transparent',
          padding: isSelected || isHighlighted ? [2, 5] : 0,
          borderRadius: 4,
        },
        rawNode: node,
      }
    })

    const echartsLinks = renderEdges.map((edge) => {
      const touchesSelected =
        selectedNodeId !== null &&
        (edge.source === selectedNodeId || edge.target === selectedNodeId)
      const touchesHighlighted =
        hasSearchHighlight &&
        (highlightedNodeIds.has(edge.source) || highlightedNodeIds.has(edge.target))
      const isBridge = edge.type === 'gnn_skill_bridge'

      const defaultOpacity =
        selectedNodeId !== null
          ? touchesSelected
            ? 0.86
            : 0.03
          : hasSearchHighlight
            ? touchesHighlighted
              ? 0.55
              : 0.06
            : isBridge
              ? 0.2
              : 0.11

      const lineColor = touchesSelected
        ? isBridge
          ? '#0A66C2'
          : '#B07F00'
        : touchesHighlighted
          ? '#0A66C2'
          : isBridge
            ? '#64748B'
            : '#94A3B8'

      return {
        source: edge.source,
        target: edge.target,
        value: edge.weight,
        lineStyle: {
          color: lineColor,
          opacity: defaultOpacity,
          width: touchesSelected ? 2.1 : touchesHighlighted ? 1.5 : isBridge ? 1.0 : 0.7,
          type: isBridge ? ('solid' as const) : ('dashed' as const),
          curveness: isBridge ? 0.12 : 0.08,
        },
        rawEdge: edge,
      }
    })

    return {
      backgroundColor: 'transparent',
      animationDuration: 320,
      animationEasingUpdate: 'cubicOut',
      tooltip: {
        trigger: 'item',
        backgroundColor: '#FFFFFF',
        borderColor: 'rgba(0,0,0,0.12)',
        borderWidth: 1,
        padding: [8, 11],
        textStyle: {
          color: 'rgba(0,0,0,0.88)',
          fontFamily: 'Inter, system-ui, sans-serif',
          fontSize: 12.5,
        },
        formatter: (params: unknown) => {
          const p = params as {
            dataType?: string
            data?: { rawNode?: GraphNode; rawEdge?: GraphEdge }
          }
          if (p.dataType === 'node' && p.data?.rawNode) {
            const n = p.data.rawNode
            if (n.type === 'role') {
              return `<div style="font-weight:700;color:#06407F">Vai trò: ${formatRoleLabel(n.name)}</div>
                <div style="margin-top:2px;color:rgba(0,0,0,0.65)">${n.job_count} tin IT</div>`
            }
            if (n.type === 'skill') {
              const badge =
                n.source === 'bge_m3_inductive'
                  ? '<span style="color:#915907;font-weight:600">OOV 2026</span>'
                  : '<span style="color:#0A66C2;font-weight:600">Kỹ năng IT</span>'
              return `<div style="font-weight:700">${n.name}</div>
                <div style="margin-top:2px;font-size:12px">${badge} · <strong>${n.job_count}</strong> tin · Entropy ${n.role_entropy.toFixed(2)}</div>`
            }
            const cMeta = COMPANY_CLUSTER_META[n.cluster]
            return `<div style="font-weight:700">${n.name}</div>
              <div style="margin-top:2px;font-size:12px;color:${cMeta?.color ?? '#0A66C2'};font-weight:600">${cMeta?.shortName ?? `Cụm ${n.cluster}`}</div>
              <div style="font-size:12px;color:rgba(0,0,0,0.65)">${n.job_count} tin IT</div>`
          }
          if (p.dataType === 'edge' && p.data?.rawEdge) {
            const e = p.data.rawEdge
            const sName = indexed.nodeById.get(e.source)?.name ?? e.source
            const tName = indexed.nodeById.get(e.target)?.name ?? e.target
            if (e.type === 'gnn_skill_bridge') {
              return `<div style="font-weight:600;color:#0A66C2">${sName} ↔ ${tName}</div>
                <div style="font-size:12px;color:rgba(0,0,0,0.65)">GNN Cosine: <strong>${(e.weight * 100).toFixed(1)}%</strong></div>`
            }
            return `<div style="font-weight:600">${sName} → ${tName}</div>
              <div style="font-size:12px;color:rgba(0,0,0,0.65)">${e.weight} tin tuyển dụng</div>`
          }
          return ''
        },
      },
      series: [
        {
          type: 'graph',
          layout: viewMode === 'pca' ? 'none' : 'force',
          roam: true,
          draggable: viewMode === 'force',
          force:
            viewMode === 'force'
              ? {
                  repulsion: selectedNodeId ? 300 : 170,
                  edgeLength: selectedNodeId ? [65, 130] : [45, 105],
                  gravity: 0.12,
                  layoutAnimation: true,
                }
              : undefined,
          data: echartsNodes,
          links: echartsLinks,
          emphasis: {
            focus: 'adjacency',
            scale: 1.15,
            lineStyle: { width: 2.4, opacity: 0.92 },
          },
          blur: {
            itemStyle: { opacity: 0.14 },
            lineStyle: { opacity: 0.03 },
          },
        },
      ],
    }
  }, [renderNodes, renderEdges, viewMode, selectedNodeId, neighborIds, highlightedNodeIds, indexed])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const instance = echarts.init(el, undefined, { renderer: 'canvas' })
    chartRef.current = instance

    instance.on('click', (params: echarts.ECElementEvent) => {
      if (params.dataType === 'node' && params.data && typeof params.data === 'object') {
        const raw = (params.data as { rawNode?: GraphNode }).rawNode
        if (raw) onSelectNode(raw.id)
      }
    })

    const zr = instance.getZr()
    zr.on('click', (event: { target?: unknown }) => {
      if (!event.target) {
        onSelectNode(null)
      }
    })

    const resizeObserver = new ResizeObserver(() => {
      instance.resize()
    })
    resizeObserver.observe(el)

    return () => {
      resizeObserver.disconnect()
      instance.dispose()
      chartRef.current = null
    }
  }, [onSelectNode])

  useEffect(() => {
    if (!chartRef.current) return
    chartRef.current.setOption(option, { notMerge: true })
  }, [option])

  const handleZoom = (factor: number) => {
    const chart = chartRef.current
    if (!chart) return
    const nextZoom = Math.max(0.45, Math.min(4.5, zoomRef.current * factor))
    zoomRef.current = nextZoom
    chart.setOption({ series: [{ zoom: nextZoom }] })
  }

  const handleResetView = () => {
    const chart = chartRef.current
    if (!chart) return
    zoomRef.current = 1
    chart.setOption(option, { notMerge: true })
  }

  return (
    <div className="relative h-full w-full bg-[var(--bg-base)]">
      <div
        ref={containerRef}
        className="h-full w-full"
        role="img"
        aria-label={`Sơ đồ thị trường việc làm IT gồm ${renderNodes.length} nút và ${renderEdges.length} cạnh.`}
      />

      {/* Minimal Bottom-Left Shape Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 hidden flex-wrap items-center gap-3 rounded-full border border-[var(--border-default)] bg-[var(--bg-elevated)]/90 px-3.5 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] shadow-xs backdrop-blur-xs sm:flex">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rotate-45 bg-[#06407F]" aria-hidden="true" />
          Vai trò
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-[#0A66C2]" aria-hidden="true" />
          Kỹ năng
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-2 w-2 rounded-full border-2 border-[#B07F00] bg-[#FFF4D6]"
            aria-hidden="true"
          />
          OOV 2026
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-[2px] bg-[#2E7D32]" aria-hidden="true" />
          Doanh nghiệp
        </span>
      </div>

      {/* Keyboard-Accessible Zoom & Reset Controls */}
      <div
        className="absolute bottom-3 right-3 flex items-center gap-0.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-elevated)]/95 p-1 shadow-sm"
        role="group"
        aria-label="Điều khiển phóng to, thu nhỏ và căn giữa sơ đồ"
      >
        <button
          type="button"
          onClick={() => handleZoom(1.25)}
          aria-label="Phóng to sơ đồ"
          title="Phóng to"
          className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--color-primary-50)] hover:text-[var(--color-primary-500)] cursor-pointer transition-colors"
        >
          <MagnifyingGlassPlusIcon size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(0.8)}
          aria-label="Thu nhỏ sơ đồ"
          title="Thu nhỏ"
          className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--color-primary-50)] hover:text-[var(--color-primary-500)] cursor-pointer transition-colors"
        >
          <MagnifyingGlassMinusIcon size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={handleResetView}
          aria-label="Căn giữa sơ đồ"
          title="Căn giữa"
          className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--color-primary-50)] hover:text-[var(--color-primary-500)] cursor-pointer transition-colors"
        >
          <ArrowsInSimpleIcon size={16} aria-hidden="true" />
        </button>
        {selectedNodeId && (
          <button
            type="button"
            onClick={() => onSelectNode(null)}
            aria-label="Bỏ chọn nút"
            title="Bỏ chọn nút"
            className="rounded-full p-1.5 text-[var(--color-primary-500)] hover:bg-[var(--color-primary-50)] cursor-pointer transition-colors"
          >
            <CrosshairIcon size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}
