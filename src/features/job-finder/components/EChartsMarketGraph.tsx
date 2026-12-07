import { useEffect, useMemo, useRef, useState } from 'react'
import * as echarts from 'echarts'
import {
  ArrowsInSimpleIcon,
  CrosshairIcon,
  GitBranchIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
} from '@phosphor-icons/react'
import { COMPANY_CLUSTER_META, formatRoleLabel } from '../api/constants.ts'
import { classifyNodeDomain, DOMAIN_META } from '../api/domain-library.ts'
import type {
  DomainId,
  GraphEdge,
  GraphNode,
  GraphViewMode,
  IndexedMarketGraph,
} from '../types/index.ts'

export interface EChartsMarketGraphProps {
  nodes: GraphNode[]
  edges: GraphEdge[]
  indexed: IndexedMarketGraph
  viewMode: Exclude<GraphViewMode, 'table'>
  selectedNodeId: string | null
  highlightedNodeIds: Set<string>
  inactiveCompanyIds?: Set<string>
  activeJobCountByCompany?: Map<string, number>
  isCvFocusMode?: boolean
  hopDepths: Map<string, number> | null
  selectedSkillIds: Set<string>
  colorByDomain: boolean
  onSelectNode: (nodeId: string | null) => void
}

type Point2D = [number, number]

interface ClusterRegion {
  domainId: DomainId
  label: string
  color: string
  bgTint: string
  polygon: Point2D[]
  labelPos: Point2D
  count: number
}

function computeSymbolSize(node: GraphNode): number {
  if (node.type === 'role') {
    return Math.round(22 + Math.sqrt(node.job_count) * 0.5)
  }
  if (node.type === 'company') {
    return Math.round(9 + Math.sqrt(node.job_count) * 1.35)
  }
  return Math.round(9 + Math.sqrt(node.job_count) * 1.1)
}

function buildNormalizedWeightMap(edges: GraphEdge[]): Map<GraphEdge, number> {
  let maxHires = 2
  let minBridge = 0.65
  let maxBridge = 0.98

  for (const e of edges) {
    if (e.type === 'hires_skill' && e.weight > maxHires) {
      maxHires = e.weight
    } else if (e.type === 'gnn_skill_bridge') {
      if (e.weight < minBridge) minBridge = e.weight
      if (e.weight > maxBridge) maxBridge = e.weight
    }
  }

  const bridgeSpan = Math.max(0.05, maxBridge - minBridge)
  const logMaxHires = Math.log1p(maxHires)
  const map = new Map<GraphEdge, number>()

  for (const e of edges) {
    if (e.type === 'gnn_skill_bridge') {
      const linear = Math.max(0, Math.min(1, (e.weight - minBridge) / bridgeSpan))
      map.set(e, Math.pow(linear, 1.15))
    } else if (e.type === 'hires_skill') {
      const logNorm = Math.max(0, Math.min(1, Math.log1p(e.weight) / logMaxHires))
      map.set(e, Math.pow(logNorm, 1.15))
    } else {
      map.set(e, 0.3)
    }
  }
  return map
}

function thinOverviewEdgesForForce(edges: GraphEdge[], hasCompanies: boolean): GraphEdge[] {
  if (!hasCompanies) return edges

  const kept: GraphEdge[] = []
  const hiresByCompany = new Map<string, GraphEdge[]>()

  for (const e of edges) {
    if (e.type === 'hires_skill') {
      const list = hiresByCompany.get(e.source)
      if (list) list.push(e)
      else hiresByCompany.set(e.source, [e])
    } else {
      kept.push(e)
    }
  }

  for (const list of hiresByCompany.values()) {
    list.sort((a, b) => b.weight - a.weight)
    if (list.length > 0) kept.push(list[0])
    if (list.length > 1 && list[1].weight >= 2) kept.push(list[1])
  }

  return kept
}

function computeConvexHull(points: Point2D[]): Point2D[] {
  if (points.length <= 2) return points
  const pts = [...points].sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]))
  const cross = (o: Point2D, a: Point2D, b: Point2D) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

  const lower: Point2D[] = []
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop()
    }
    lower.push(p)
  }

  const upper: Point2D[] = []
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop()
    }
    upper.push(p)
  }

  lower.pop()
  upper.pop()
  return lower.concat(upper)
}

function buildPaddedRegion(
  points: Point2D[],
  pad: number,
): { polygon: Point2D[]; centroid: Point2D } {
  let cx = 0
  let cy = 0
  for (const [x, y] of points) {
    cx += x
    cy += y
  }
  cx /= points.length
  cy /= points.length

  if (points.length < 3) {
    const circle: Point2D[] = []
    const steps = 14
    const r =
      points.length === 2
        ? Math.max(
            pad,
            Math.hypot(points[1][0] - points[0][0], points[1][1] - points[0][1]) * 0.65 + pad * 0.6,
          )
        : pad
    for (let i = 0; i < steps; i++) {
      const ang = (Math.PI * 2 * i) / steps
      circle.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r])
    }
    return { polygon: circle, centroid: [cx, cy] }
  }

  const hull = computeConvexHull(points)
  const expanded: Point2D[] = hull.map(([x, y]) => {
    const dx = x - cx
    const dy = y - cy
    const dist = Math.hypot(dx, dy) || 1
    return [x + (dx / dist) * pad, y + (dy / dist) * pad]
  })

  return { polygon: expanded, centroid: [cx, cy] }
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return hex
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function getNode2DPos(node: GraphNode, indexed: IndexedMarketGraph): Point2D {
  if (node.type === 'role') {
    const pos = indexed.rolePositions.get(node.id) ?? { x: 0, y: 0 }
    return [pos.x, pos.y]
  }
  return [node.x, node.y]
}

export function EChartsMarketGraph({
  nodes,
  edges,
  indexed,
  viewMode,
  selectedNodeId,
  highlightedNodeIds,
  inactiveCompanyIds,
  activeJobCountByCompany,
  isCvFocusMode = false,
  hopDepths,
  selectedSkillIds,
  colorByDomain,
  onSelectNode,
}: EChartsMarketGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)
  const zoomRef = useRef<number>(1)
  const [show2DEdges, setShow2DEdges] = useState(false)

  const hasActiveExpansion = hopDepths !== null && hopDepths.size > 0
  const hasCompanies = useMemo(() => nodes.some((n) => n.type === 'company'), [nodes])

  const { renderNodes, renderEdges, isForceThinned } = useMemo(() => {
    if (viewMode === 'pca') {
      return { renderNodes: nodes, renderEdges: edges, isForceThinned: false }
    }
    if (hasActiveExpansion && hopDepths) {
      const subNodes = nodes.filter((n) => hopDepths.has(n.id))
      const subIdSet = new Set(subNodes.map((n) => n.id))
      const subEdges = edges.filter((e) => subIdSet.has(e.source) && subIdSet.has(e.target))
      return { renderNodes: subNodes, renderEdges: subEdges, isForceThinned: false }
    }
    const thinned = thinOverviewEdgesForForce(edges, hasCompanies)
    return {
      renderNodes: nodes,
      renderEdges: thinned,
      isForceThinned: thinned.length < edges.length,
    }
  }, [viewMode, nodes, edges, hasActiveExpansion, hopDepths, hasCompanies])

  const normWeightMap = useMemo(() => buildNormalizedWeightMap(renderEdges), [renderEdges])

  const { clusterRegions, axisBounds } = useMemo(() => {
    if (viewMode !== 'pca' || renderNodes.length === 0) {
      return {
        clusterRegions: [] as ClusterRegion[],
        axisBounds: { minX: -0.85, maxX: 0.85, minY: -0.85, maxY: 0.85 },
      }
    }

    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity

    const pointsByDomain = new Map<DomainId, Point2D[]>()
    for (const node of renderNodes) {
      const pt = getNode2DPos(node, indexed)
      if (pt[0] < minX) minX = pt[0]
      if (pt[0] > maxX) maxX = pt[0]
      if (pt[1] < minY) minY = pt[1]
      if (pt[1] > maxY) maxY = pt[1]

      const d = classifyNodeDomain(node)
      const list = pointsByDomain.get(d)
      if (list) list.push(pt)
      else pointsByDomain.set(d, [pt])
    }

    const regions: ClusterRegion[] = []
    for (const [domainId, pts] of pointsByDomain.entries()) {
      if (pts.length < 3) continue
      let hullPts = pts
      if (pts.length > 8) {
        let cx = 0
        let cy = 0
        for (const [x, y] of pts) {
          cx += x
          cy += y
        }
        cx /= pts.length
        cy /= pts.length
        const dists = pts.map(([x, y]) => Math.hypot(x - cx, y - cy))
        const sortedDists = [...dists].sort((a, b) => a - b)
        const medDist = sortedDists[Math.floor(sortedDists.length * 0.65)] || 0.2
        const corePts = pts.filter((_, i) => dists[i] <= Math.max(medDist * 1.9, 0.25))
        if (corePts.length >= 3) hullPts = corePts
      }

      const { polygon, centroid } = buildPaddedRegion(hullPts, 0.085)
      let topY = -Infinity
      for (const [, y] of polygon) {
        if (y > topY) topY = y
      }
      const meta = DOMAIN_META[domainId]
      regions.push({
        domainId,
        label: meta.label,
        color: meta.color,
        bgTint: meta.bgTint,
        polygon,
        labelPos: [centroid[0], topY + 0.018],
        count: pts.length,
      })
    }

    const padX = Math.max(0.18, (maxX - minX) * 0.16)
    const padY = Math.max(0.18, (maxY - minY) * 0.16)

    return {
      clusterRegions: regions,
      axisBounds: {
        minX: minX - padX,
        maxX: maxX + padX,
        minY: minY - padY,
        maxY: maxY + padY,
      },
    }
  }, [viewMode, renderNodes, indexed])

  const option = useMemo<echarts.EChartsOption>(() => {
    const forceInitScale = 520
    // In CV Focus Mode, all unrelated nodes are already hidden, so we keep edges hidden
    // by default (revealed on hover/click) instead of drawing a web of search-highlight lines.
    const hasSearchHighlight = !isCvFocusMode && highlightedNodeIds.size > 0 && !hasActiveExpansion
    const effectiveColorByDomain = viewMode === 'pca' || colorByDomain

    const echartsNodes = renderNodes.map((node) => {
      const isSelected = node.id === selectedNodeId || selectedSkillIds.has(node.id)
      const isHighlighted = highlightedNodeIds.has(node.id)
      const hop = hopDepths ? hopDepths.get(node.id) : undefined
      const inNeighborhood = hasActiveExpansion ? hop !== undefined : true
      const baseSize = computeSymbolSize(node)
      const domainMeta = DOMAIN_META[classifyNodeDomain(node)]
      const [px, py] = getNode2DPos(node, indexed)
      const isInactiveCompany = node.type === 'company' && Boolean(inactiveCompanyIds?.has(node.id))

      let symbol = 'circle'
      let color = '#0A66C2'
      let borderColor = '#FFFFFF'
      let borderWidth = 1.6
      let borderType: 'solid' | 'dashed' = 'solid'

      if (node.type === 'role') {
        symbol = 'diamond'
        color = effectiveColorByDomain ? domainMeta.color : '#06407F'
        borderWidth = 2
      } else if (node.type === 'skill') {
        symbol = 'circle'
        if (node.source === 'bge_m3_inductive') {
          color = effectiveColorByDomain ? domainMeta.bgTint : '#FFF4D6'
          borderColor = effectiveColorByDomain ? domainMeta.color : '#B07F00'
          borderWidth = 2.4
        } else {
          color = effectiveColorByDomain ? domainMeta.color : '#0A66C2'
        }
      } else {
        symbol = 'roundRect'
        color = effectiveColorByDomain
          ? domainMeta.color
          : (COMPANY_CLUSTER_META[node.cluster]?.color ?? '#2E7D32')
        borderColor = '#FFFFFF'
        borderWidth = 1.4
      }

      if (isHighlighted && !isSelected) {
        if (isInactiveCompany) {
          borderColor = '#64748B'
          borderWidth = 2.2
          borderType = 'dashed'
        } else {
          borderColor = '#0A66C2'
          borderWidth = 3
        }
      }
      if (isSelected) {
        borderColor = '#0F172A'
        borderWidth = 3
      } else if (hasActiveExpansion && hop === 1) {
        borderColor = '#0A66C2'
        borderWidth = 2.2
      } else if (hasActiveExpansion && hop === 2) {
        borderColor = '#64748B'
        borderWidth = 1.8
      }

      let opacity = isCvFocusMode
        ? isInactiveCompany && !isSelected
          ? 0.78
          : 0.98
        : node.type === 'company'
          ? 0.86
          : 0.94
      if (hasActiveExpansion) {
        if (hop === 0) opacity = 1.0
        else if (hop === 1) opacity = 0.96
        else if (hop === 2) opacity = 0.82
        else if (hop === 3) opacity = 0.65
        else opacity = 0.12
      } else if (hasSearchHighlight) {
        opacity =
          isInactiveCompany && !isSelected
            ? 0.78
            : isHighlighted || node.type === 'role'
              ? 0.98
              : 0.25
      }

      const showLabel =
        isSelected ||
        isHighlighted ||
        isCvFocusMode ||
        node.type === 'role' ||
        (hasActiveExpansion && hop === 1) ||
        (hasActiveExpansion && hop === 2 && renderNodes.length <= 65) ||
        (!hasActiveExpansion &&
          !hasSearchHighlight &&
          (node.type === 'skill' ||
            renderNodes.length <= 50 ||
            (node.type === 'company' && node.job_count >= 18)))

      const itemBase = {
        id: node.id,
        name: node.type === 'role' ? formatRoleLabel(node.name) : node.name,
        symbol,
        symbolSize: isSelected
          ? Math.round(baseSize * 1.32)
          : hasActiveExpansion && hop === 1
            ? Math.round(baseSize * 1.12)
            : isHighlighted
              ? Math.round(baseSize * 1.24)
              : baseSize,
        itemStyle: {
          color,
          borderColor,
          borderWidth,
          borderType,
          opacity,
          shadowBlur: isSelected ? 14 : isHighlighted ? (isInactiveCompany ? 6 : 14) : 0,
          shadowColor: isSelected
            ? 'rgba(15, 23, 42, 0.35)'
            : isHighlighted
              ? isInactiveCompany
                ? 'rgba(100, 116, 139, 0.28)'
                : 'rgba(10, 102, 194, 0.55)'
              : 'transparent',
        },
        label: {
          show: showLabel,
          position: 'right' as const,
          distance: 5,
          fontSize:
            node.type === 'role' || isSelected || isHighlighted
              ? 12
              : node.type === 'skill'
                ? 11.5
                : 10.5,
          fontWeight:
            node.type === 'role' || isSelected || (isHighlighted && !isInactiveCompany)
              ? 700
              : node.type === 'skill' || isInactiveCompany
                ? 600
                : 500,
          fontFamily: 'Plus Jakarta Sans, Inter, sans-serif',
          color:
            isHighlighted && !isSelected
              ? isInactiveCompany
                ? '#475569'
                : '#0A66C2'
              : !inNeighborhood || opacity < 0.4
                ? 'rgba(15,23,42,0.22)'
                : node.type === 'company'
                  ? 'rgba(15,23,42,0.72)'
                  : 'rgba(15,23,42,0.88)',
          backgroundColor:
            isSelected || isHighlighted ? 'rgba(255,255,255,0.94)' : 'rgba(248,250,252,0.78)',
          padding: isSelected || isHighlighted ? [2, 5] : [1, 3],
          borderRadius: 4,
        },
        rawNode: node,
        hopDepth: hop,
      }

      if (viewMode === 'pca') {
        return {
          ...itemBase,
          value: [px, py, node.job_count],
        }
      }

      return {
        ...itemBase,
        value: node.job_count,
        x: px * forceInitScale,
        y: -py * forceInitScale,
      }
    })

    const echartsLinks = renderEdges.map((edge) => {
      const isBridge = edge.type === 'gnn_skill_bridge'
      const normW = normWeightMap.get(edge) ?? 0.35
      const sHop = hopDepths?.get(edge.source)
      const tHop = hopDepths?.get(edge.target)
      const bothInHop = sHop !== undefined && tHop !== undefined
      const edgeHopLevel = bothInHop ? Math.max(sHop, tHop) : undefined

      const touchesHighlighted =
        hasSearchHighlight &&
        (highlightedNodeIds.has(edge.source) || highlightedNodeIds.has(edge.target))

      let width = 0.55 + normW * 2.65
      let opacity = isBridge ? 0.12 + normW * 0.62 : 0.08 + normW * 0.58
      let lineColor = isBridge
        ? normW >= 0.72
          ? '#074B91'
          : normW >= 0.42
            ? '#0A66C2'
            : '#94A3B8'
        : normW >= 0.7
          ? '#B45309'
          : normW >= 0.4
            ? '#D97706'
            : '#CBD5E1'

      if (viewMode === 'pca') {
        if (hasActiveExpansion) {
          if (edgeHopLevel === 1) {
            opacity = 0.42 + normW * 0.52
            width = 1.2 + normW * 2.4
          } else if (edgeHopLevel === 2) {
            opacity = 0.24 + normW * 0.42
            width = 0.9 + normW * 1.4
          } else if (edgeHopLevel === 3) {
            opacity = 0.16 + normW * 0.28
            width = 0.75 + normW * 0.9
          } else {
            opacity = 0
            width = 0.5
          }
        } else if (hasSearchHighlight) {
          opacity = touchesHighlighted ? 0.28 + normW * 0.5 : 0
          width = touchesHighlighted ? 1.0 + normW * 1.8 : 0.5
          if (touchesHighlighted) lineColor = '#0A66C2'
        } else if (!show2DEdges) {
          opacity = 0
          width = 0.9 + normW * 1.9
        } else {
          opacity = isBridge ? 0.08 + normW * 0.46 : 0.05 + normW * 0.38
          width = 0.5 + normW * 2.1
        }
      } else {
        if (hasActiveExpansion) {
          if (edgeHopLevel === 1) {
            opacity = 0.46 + normW * 0.48
            width = 1.3 + normW * 2.5
            lineColor = isBridge ? '#0A66C2' : '#B45309'
          } else if (edgeHopLevel === 2) {
            opacity = 0.26 + normW * 0.42
            width = 0.95 + normW * 1.45
            lineColor = isBridge ? '#3B82F6' : '#D97706'
          } else if (edgeHopLevel === 3) {
            opacity = 0.18 + normW * 0.28
            width = 0.75 + normW * 0.95
          } else {
            opacity = 0.03
            width = 0.5
          }
        } else if (hasSearchHighlight) {
          opacity = touchesHighlighted ? 0.35 + normW * 0.5 : 0.04
          width = touchesHighlighted ? 1.1 + normW * 2.0 : 0.55
          if (touchesHighlighted) lineColor = '#0A66C2'
        }
      }

      return {
        source: edge.source,
        target: edge.target,
        value: Number((0.08 + normW * 0.92).toFixed(4)),
        lineStyle: {
          color: lineColor,
          opacity: Number(opacity.toFixed(3)),
          width: Number(width.toFixed(2)),
          type: isBridge ? ('solid' as const) : ('dashed' as const),
          curveness: isBridge ? 0.1 : 0.07,
        },
        emphasis: {
          lineStyle: {
            color: isBridge ? '#0A66C2' : '#B45309',
            width: Number((1.4 + normW * 2.4).toFixed(2)),
            opacity: Number((0.55 + normW * 0.42).toFixed(3)),
          },
        },
        rawEdge: edge,
      }
    })

    const tooltipOption: echarts.TooltipComponentOption = {
      trigger: 'item',
      backgroundColor: '#FFFFFF',
      borderColor: '#E2E8F0',
      borderWidth: 1,
      padding: [8, 11],
      textStyle: {
        color: '#0F172A',
        fontFamily: 'Plus Jakarta Sans, Inter, sans-serif',
        fontSize: 12.5,
      },
      formatter: (params: unknown) => {
        const p = params as {
          dataType?: string
          data?: { rawNode?: GraphNode; rawEdge?: GraphEdge; hopDepth?: number }
        }
        if (p.dataType === 'node' && p.data?.rawNode) {
          const n = p.data.rawNode
          const dMeta = DOMAIN_META[classifyNodeDomain(n)]
          const hopBadge =
            p.data.hopDepth !== undefined
              ? ` · <span style="color:#0A66C2;font-weight:700">${p.data.hopDepth === 0 ? 'Nút gốc' : `Level ${p.data.hopDepth}`}</span>`
              : ''
          const domainLine = `<div style="margin-top:2px;font-size:11.5px;color:${dMeta.color};font-weight:600">Domain: ${dMeta.label}${hopBadge}</div>`
          if (n.type === 'role') {
            return `<div style="font-weight:700;color:#06407F">Vai trò: ${formatRoleLabel(n.name)}</div>
              <div style="margin-top:2px;color:#475569">${n.job_count} tin IT</div>${domainLine}`
          }
          if (n.type === 'skill') {
            const badge =
              n.source === 'bge_m3_inductive'
                ? '<span style="color:#915907;font-weight:600">OOV 2026</span>'
                : '<span style="color:#0A66C2;font-weight:600">Kỹ năng IT</span>'
            return `<div style="font-weight:700">${n.name}</div>
              <div style="margin-top:2px;font-size:12px">${badge} · <strong>${n.job_count}</strong> tin</div>${domainLine}`
          }
          const cMeta = COMPANY_CLUSTER_META[n.cluster]
          const isInactive = Boolean(inactiveCompanyIds?.has(n.id))
          const activeCount = activeJobCountByCompany?.get(n.id) ?? 0
          const cvStatusLine = isInactive
            ? '<div style="margin-top:3px;font-size:11.5px;color:#64748B;font-weight:600">Phù hợp CV · Hiện chưa có tin đang mở (bấm xem việc tương đồng)</div>'
            : activeCount > 0
              ? `<div style="margin-top:3px;font-size:11.5px;color:#15803D;font-weight:600">Đang có ${activeCount} tin tuyển khớp CV</div>`
              : ''
          return `<div style="font-weight:700">${n.name}</div>
            <div style="margin-top:2px;font-size:12px;color:${cMeta?.color ?? '#0A66C2'};font-weight:600">${cMeta?.shortName ?? `Cụm ${n.cluster}`}</div>
            <div style="font-size:12px;color:#475569">${n.job_count} tin IT</div>${domainLine}${cvStatusLine}`
        }
        if (p.dataType === 'edge' && p.data?.rawEdge) {
          const e = p.data.rawEdge
          const sName = indexed.nodeById.get(e.source)?.name ?? e.source
          const tName = indexed.nodeById.get(e.target)?.name ?? e.target
          if (e.type === 'gnn_skill_bridge') {
            return `<div style="font-weight:600;color:#0A66C2">${sName} ↔ ${tName}</div>
              <div style="font-size:12px;color:#475569">GNN Cosine: <strong>${(e.weight * 100).toFixed(1)}%</strong></div>`
          }
          return `<div style="font-weight:600">${sName} → ${tName}</div>
            <div style="font-size:12px;color:#475569"><strong>${e.weight}</strong> tin tuyển dụng</div>`
        }
        return ''
      },
    }

    if (viewMode === 'pca') {
      const regionSeries: echarts.CustomSeriesOption = {
        type: 'custom',
        coordinateSystem: 'cartesian2d',
        silent: true,
        z: 1,
        animation: false,
        data: clusterRegions.map((_, idx) => idx),
        renderItem: (_params, api) => {
          const region = clusterRegions[_params.dataIndex]
          if (!region || region.polygon.length < 3) return null
          const screenPts = region.polygon.map((pt) => api.coord(pt))
          const [lx, ly] = api.coord(region.labelPos)
          return {
            type: 'group',
            children: [
              {
                type: 'polygon',
                shape: {
                  points: screenPts,
                  smooth: 0.45,
                },
                style: {
                  fill: hexToRgba(region.color, hasActiveExpansion ? 0.035 : 0.075),
                  stroke: hexToRgba(region.color, hasActiveExpansion ? 0.14 : 0.34),
                  lineWidth: 1.3,
                  lineDash: [5, 5],
                },
              },
              {
                type: 'text',
                style: {
                  text: region.label.toUpperCase(),
                  x: lx,
                  y: ly,
                  textAlign: 'center',
                  textVerticalAlign: 'middle',
                  fill: region.color,
                  opacity: hasActiveExpansion ? 0.25 : 0.62,
                  font: '700 11px "Plus Jakarta Sans", "Inter", sans-serif',
                },
              },
            ],
          }
        },
      }

      return {
        backgroundColor: '#F8FAFC',
        animationDuration: 320,
        animationEasingUpdate: 'cubicOut',
        tooltip: tooltipOption,
        grid: { left: 16, right: 16, top: 52, bottom: 48 },
        xAxis: {
          type: 'value',
          min: axisBounds.minX,
          max: axisBounds.maxX,
          show: false,
          splitLine: { show: false },
        },
        yAxis: {
          type: 'value',
          min: axisBounds.minY,
          max: axisBounds.maxY,
          show: false,
          splitLine: { show: false },
        },
        dataZoom: [
          {
            type: 'inside',
            xAxisIndex: 0,
            filterMode: 'none',
            zoomOnMouseWheel: true,
            moveOnMouseMove: true,
            moveOnMouseWheel: false,
          },
          {
            type: 'inside',
            yAxisIndex: 0,
            filterMode: 'none',
            zoomOnMouseWheel: true,
            moveOnMouseMove: true,
            moveOnMouseWheel: false,
          },
        ],
        series: [
          regionSeries,
          {
            type: 'graph',
            coordinateSystem: 'cartesian2d',
            layout: 'none',
            z: 3,
            data: echartsNodes,
            links: echartsLinks,
            labelLayout: {
              hideOverlap: true,
            },
            emphasis: {
              focus: 'adjacency',
              scale: 1.16,
            },
            blur: {
              itemStyle: { opacity: 0.14 },
              lineStyle: { opacity: 0.02 },
            },
          },
        ],
      }
    }

    return {
      backgroundColor: '#F8FAFC',
      animationDuration: 320,
      animationEasingUpdate: 'cubicOut',
      tooltip: tooltipOption,
      series: [
        {
          type: 'graph',
          layout: 'force',
          roam: true,
          draggable: true,
          force: {
            initLayout: 'none',
            repulsion: hasActiveExpansion ? [220, 440] : hasCompanies ? [240, 540] : [170, 360],
            edgeLength: hasActiveExpansion ? [42, 145] : hasCompanies ? [32, 190] : [36, 165],
            gravity: hasCompanies ? 0.08 : 0.11,
            friction: 0.25,
            layoutAnimation: true,
          },
          data: echartsNodes,
          links: echartsLinks,
          labelLayout: {
            hideOverlap: true,
          },
          emphasis: {
            focus: 'adjacency',
            scale: 1.15,
          },
          blur: {
            itemStyle: { opacity: 0.14 },
            lineStyle: { opacity: 0.03 },
          },
        },
      ],
    }
  }, [
    renderNodes,
    renderEdges,
    normWeightMap,
    clusterRegions,
    axisBounds,
    viewMode,
    selectedNodeId,
    hopDepths,
    hasActiveExpansion,
    hasCompanies,
    selectedSkillIds,
    colorByDomain,
    highlightedNodeIds,
    inactiveCompanyIds,
    activeJobCountByCompany,
    isCvFocusMode,
    show2DEdges,
    indexed,
  ])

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
    zoomRef.current = 1
    chartRef.current.setOption(option, { notMerge: true })
  }, [option])

  const handleZoom = (factor: number) => {
    const chart = chartRef.current
    if (!chart) return
    const nextZoom = Math.max(0.5, Math.min(5.0, zoomRef.current * factor))
    zoomRef.current = nextZoom

    if (viewMode === 'pca') {
      const span = 100 / nextZoom
      const start = Math.max(0, 50 - span / 2)
      const end = Math.min(100, 50 + span / 2)
      chart.dispatchAction({ type: 'dataZoom', dataZoomIndex: 0, start, end })
      chart.dispatchAction({ type: 'dataZoom', dataZoomIndex: 1, start, end })
      return
    }

    chart.setOption({ series: [{ zoom: nextZoom }] })
  }

  const handleResetView = () => {
    const chart = chartRef.current
    if (!chart) return
    zoomRef.current = 1
    if (viewMode === 'pca') {
      chart.dispatchAction({ type: 'dataZoom', dataZoomIndex: 0, start: 0, end: 100 })
      chart.dispatchAction({ type: 'dataZoom', dataZoomIndex: 1, start: 0, end: 100 })
      return
    }
    chart.setOption(option, { notMerge: true })
  }

  return (
    <div className="relative h-full w-full">
      <div
        ref={containerRef}
        className="h-full w-full"
        role="img"
        aria-label={`Sơ đồ thị trường việc làm IT gồm ${renderNodes.length} nút và ${renderEdges.length} cạnh.`}
      />

      {/* Minimal Bottom-Left Legend + 2D Edge Toggle / Force Hint */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-2">
        <div className="hidden flex-wrap items-center gap-3 rounded-full border border-occupify-border bg-occupify-elevated/95 px-3.5 py-1.5 text-xs font-semibold text-occupify-ink-muted shadow-xs backdrop-blur-xs sm:flex">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2 w-2 rounded-full bg-occupify-primary"
              aria-hidden="true"
            />
            Kỹ năng
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2 w-2 rounded-full border-2 border-occupify-gold bg-occupify-warning-soft"
              aria-hidden="true"
            />
            OOV 2026
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2 w-2 rounded-xs bg-occupify-cluster-1"
              aria-hidden="true"
            />
            Doanh nghiệp
          </span>
          {inactiveCompanyIds && inactiveCompanyIds.size > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2.5 w-2.5 rounded-xs border border-dashed border-slate-500 bg-slate-300/70"
                aria-hidden="true"
              />
              Chưa có tin mới
            </span>
          )}
          {viewMode === 'force' && (
            <span className="inline-flex items-center gap-1.5 border-l border-occupify-border pl-2.5 text-occupify-ink-subtle">
              <span
                className="inline-block h-0.5 w-3.5 rounded-full bg-occupify-primary"
                aria-hidden="true"
              />
              Cạnh đậm = liên kết mạnh & gần hơn
              {isForceThinned && ' · Top 2 kỹ năng/CTy'}
            </span>
          )}
        </div>

        {viewMode === 'pca' && !hasActiveExpansion && (
          <button
            type="button"
            onClick={() => setShow2DEdges((prev) => !prev)}
            aria-pressed={show2DEdges}
            className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-xs backdrop-blur-xs transition-colors cursor-pointer ${
              show2DEdges
                ? 'border-occupify-primary bg-occupify-primary-soft text-occupify-primary'
                : 'border-occupify-border bg-occupify-elevated/95 text-occupify-ink-muted hover:border-occupify-primary hover:text-occupify-primary'
            }`}
            title="Bật hoặc tắt các đường nối nền trên không gian 2D (di chuột vào nút vẫn hiện liên kết)"
          >
            <GitBranchIcon size={13} weight={show2DEdges ? 'fill' : 'regular'} aria-hidden="true" />
            <span>{show2DEdges ? 'Đang hiện đường nối' : 'Hiện đường nối'}</span>
          </button>
        )}
      </div>

      {/* Keyboard-Accessible Zoom & Reset Controls */}
      <div
        className="absolute bottom-3 right-3 flex items-center gap-0.5 rounded-full border border-occupify-border bg-occupify-elevated/95 p-1 shadow-sm"
        role="group"
        aria-label="Điều khiển phóng to, thu nhỏ và căn giữa sơ đồ"
      >
        <button
          type="button"
          onClick={() => handleZoom(1.25)}
          aria-label="Phóng to sơ đồ"
          title="Phóng to"
          className="rounded-full p-1.5 text-occupify-ink-muted hover:bg-occupify-primary-soft hover:text-occupify-primary cursor-pointer"
        >
          <MagnifyingGlassPlusIcon size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(0.8)}
          aria-label="Thu nhỏ sơ đồ"
          title="Thu nhỏ"
          className="rounded-full p-1.5 text-occupify-ink-muted hover:bg-occupify-primary-soft hover:text-occupify-primary cursor-pointer"
        >
          <MagnifyingGlassMinusIcon size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={handleResetView}
          aria-label="Căn giữa sơ đồ"
          title="Căn giữa"
          className="rounded-full p-1.5 text-occupify-ink-muted hover:bg-occupify-primary-soft hover:text-occupify-primary cursor-pointer"
        >
          <ArrowsInSimpleIcon size={16} aria-hidden="true" />
        </button>
        {selectedNodeId && (
          <button
            type="button"
            onClick={() => onSelectNode(null)}
            aria-label="Bỏ chọn nút"
            title="Bỏ chọn nút"
            className="rounded-full p-1.5 text-occupify-primary hover:bg-occupify-primary-soft cursor-pointer"
          >
            <CrosshairIcon size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}
