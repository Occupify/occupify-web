import { classifyNodeDomain } from '../api/domain-library.ts'
import type {
  CompanyNode,
  DomainId,
  FilteredGraphResult,
  GraphEdge,
  GraphFilterState,
  GraphHopLevel,
  GraphNode,
  GraphShowTypeFilter,
  IndexedMarketGraph,
  MarketGraphData,
  RoleNode,
  SkillNode,
} from '../types/index.ts'

export function indexMarketGraph(data: MarketGraphData): IndexedMarketGraph {
  const nodeById = new Map<string, GraphNode>()
  const roles: RoleNode[] = []
  const skills: SkillNode[] = []
  const companies: CompanyNode[] = []

  for (const node of data.nodes) {
    nodeById.set(node.id, node)
    if (node.type === 'role') roles.push(node)
    else if (node.type === 'skill') skills.push(node)
    else if (node.type === 'company') companies.push(node)
  }

  const edgesByNodeId = new Map<string, GraphEdge[]>()
  const addEdge = (nodeId: string, edge: GraphEdge) => {
    const list = edgesByNodeId.get(nodeId)
    if (list) list.push(edge)
    else edgesByNodeId.set(nodeId, [edge])
  }

  for (const edge of data.edges) {
    addEdge(edge.source, edge)
    addEdge(edge.target, edge)
  }

  const rolePositions = new Map<string, { x: number; y: number }>()
  for (const role of roles) {
    const matchingSkills = skills.filter((s) => s.dominant_role === role.name)
    if (matchingSkills.length === 0) {
      rolePositions.set(role.id, { x: 0, y: 0 })
      continue
    }
    let sumW = 0
    let sumX = 0
    let sumY = 0
    for (const sk of matchingSkills) {
      const w = Math.sqrt(Math.max(1, sk.job_count))
      sumW += w
      sumX += sk.x * w
      sumY += sk.y * w
    }
    const cx = sumX / sumW
    const cy = sumY / sumW
    rolePositions.set(role.id, { x: cx * 1.22, y: cy * 1.22 })
  }

  const topCrossRoleSkills = [...skills]
    .filter((s) => s.job_count >= 25 && s.role_entropy > 1.5)
    .sort((a, b) => b.role_entropy - a.role_entropy || b.job_count - a.job_count)
    .slice(0, 8)

  const oovSkills = [...skills]
    .filter((s) => s.source === 'bge_m3_inductive')
    .sort((a, b) => b.job_count - a.job_count)

  return {
    nodeById,
    roles,
    skills,
    companies,
    edgesByNodeId,
    rolePositions,
    topCrossRoleSkills,
    oovSkills,
  }
}

export function getSkillBridges(
  skillId: string,
  indexed: IndexedMarketGraph,
): Array<{ node: SkillNode; weight: number }> {
  const edges = indexed.edgesByNodeId.get(skillId) ?? []
  const results: Array<{ node: SkillNode; weight: number }> = []
  for (const e of edges) {
    if (e.type !== 'gnn_skill_bridge') continue
    const otherId = e.source === skillId ? e.target : e.source
    const other = indexed.nodeById.get(otherId)
    if (other && other.type === 'skill') {
      results.push({ node: other, weight: e.weight })
    }
  }
  results.sort((a, b) => b.weight - a.weight)
  return results
}

export function getCompaniesForSkill(
  skillId: string,
  indexed: IndexedMarketGraph,
): Array<{ node: CompanyNode; weight: number }> {
  const edges = indexed.edgesByNodeId.get(skillId) ?? []
  const results: Array<{ node: CompanyNode; weight: number }> = []
  for (const e of edges) {
    if (e.type !== 'hires_skill') continue
    const otherId = e.source === skillId ? e.target : e.source
    const other = indexed.nodeById.get(otherId)
    if (other && other.type === 'company') {
      results.push({ node: other, weight: e.weight })
    }
  }
  results.sort((a, b) => b.weight - a.weight)
  return results
}

export function getSkillsForCompany(
  companyId: string,
  indexed: IndexedMarketGraph,
): Array<{ node: SkillNode; weight: number }> {
  const edges = indexed.edgesByNodeId.get(companyId) ?? []
  const results: Array<{ node: SkillNode; weight: number }> = []
  for (const e of edges) {
    if (e.type !== 'hires_skill') continue
    const otherId = e.source === companyId ? e.target : e.source
    const other = indexed.nodeById.get(otherId)
    if (other && other.type === 'skill') {
      results.push({ node: other, weight: e.weight })
    }
  }
  results.sort((a, b) => b.weight - a.weight)
  return results
}

export function getSimilarCompanies(
  company: CompanyNode,
  indexed: IndexedMarketGraph,
  limit = 6,
): Array<{ node: CompanyNode; proximityScore: number }> {
  const sameCluster = indexed.companies.filter(
    (c) => c.id !== company.id && c.cluster === company.cluster,
  )
  const mySkills = new Set(company.top_skills.map((s) => s.toLowerCase()))

  const scored = sameCluster.map((other) => {
    const dx = other.x - company.x
    const dy = other.y - company.y
    const dist = Math.hypot(dx, dy)
    const spatialSim = 1 / (1 + dist * 6)
    const overlap = other.top_skills.filter((s) => mySkills.has(s.toLowerCase())).length
    const jaccard =
      mySkills.size + other.top_skills.length - overlap > 0
        ? overlap / (mySkills.size + other.top_skills.length - overlap)
        : 0
    const proximityScore = Math.min(0.995, spatialSim * 0.78 + jaccard * 0.22)
    return { node: other, proximityScore }
  })

  scored.sort((a, b) => b.proximityScore - a.proximityScore)
  return scored.slice(0, limit)
}

export function findBestNodeIdByName(
  query: string,
  preferredType: 'skill' | 'company' | 'role' | null,
  indexed: IndexedMarketGraph,
): string | null {
  const q = query.trim().toLowerCase()
  if (!q) return null

  const pool: GraphNode[] =
    preferredType === 'skill'
      ? [...indexed.skills, ...indexed.companies, ...indexed.roles]
      : preferredType === 'company'
        ? [...indexed.companies, ...indexed.skills, ...indexed.roles]
        : [...indexed.roles, ...indexed.skills, ...indexed.companies]

  const exact = pool.find((n) => n.name.toLowerCase() === q)
  if (exact) return exact.id

  const starts = pool.find((n) => n.name.toLowerCase().startsWith(q))
  if (starts) return starts.id

  const contains = pool.find(
    (n) => n.name.toLowerCase().includes(q) || q.includes(n.name.toLowerCase()),
  )
  return contains?.id ?? null
}

export function computeMultiHopNeighborhood(
  seedNodeIds: string[],
  edges: GraphEdge[],
  maxDepth: GraphHopLevel,
  showTypes: GraphShowTypeFilter,
): Map<string, number> {
  const depths = new Map<string, number>()
  if (seedNodeIds.length === 0) return depths

  const adj = new Map<string, string[]>()
  const addAdj = (a: string, b: string) => {
    const list = adj.get(a)
    if (list) list.push(b)
    else adj.set(a, [b])
  }

  for (const edge of edges) {
    const allowed =
      (edge.type === 'gnn_skill_bridge' && showTypes.skill) ||
      (edge.type === 'hires_skill' && showTypes.skill && showTypes.company)
    if (!allowed) continue
    addAdj(edge.source, edge.target)
    addAdj(edge.target, edge.source)
  }

  const queue: Array<{ id: string; depth: number }> = []
  for (const seed of seedNodeIds) {
    if (!depths.has(seed)) {
      depths.set(seed, 0)
      queue.push({ id: seed, depth: 0 })
    }
  }

  let head = 0
  while (head < queue.length) {
    const { id, depth } = queue[head++]
    if (depth >= maxDepth) continue
    const neighbors = adj.get(id)
    if (!neighbors) continue
    for (const nextId of neighbors) {
      if (!depths.has(nextId)) {
        depths.set(nextId, depth + 1)
        queue.push({ id: nextId, depth: depth + 1 })
      }
    }
  }

  return depths
}

export function applyGraphFilters(
  allNodes: GraphNode[],
  allEdges: GraphEdge[],
  filterState: GraphFilterState,
  selectedNodeId: string | null,
): FilteredGraphResult {
  const isTypeEnabled = (node: GraphNode): boolean => {
    if (node.type === 'skill') return filterState.showTypes.skill
    if (node.type === 'company') return filterState.showTypes.company
    return false
  }

  const nodeById = new Map<string, GraphNode>()
  const domainCounts: Record<DomainId, number> = {
    software: 0,
    devops_cloud: 0,
    ai: 0,
    management: 0,
  }
  const nodeDomainMap = new Map<string, DomainId>()
  for (const node of allNodes) {
    nodeById.set(node.id, node)
    const d = classifyNodeDomain(node)
    nodeDomainMap.set(node.id, d)
    if (isTypeEnabled(node)) {
      domainCounts[d] += 1
    }
  }

  const baseEdges = allEdges.filter((e) => {
    if (e.type === 'gnn_skill_bridge') {
      return filterState.showTypes.skill && e.weight >= 0.65
    }
    if (e.type === 'hires_skill') {
      return filterState.showTypes.skill && filterState.showTypes.company
    }
    return false
  })

  const seedIds: string[] = []
  if (selectedNodeId) {
    const selNode = nodeById.get(selectedNodeId)
    if (selNode && isTypeEnabled(selNode)) {
      seedIds.push(selectedNodeId)
    }
  }
  if (filterState.showTypes.skill) {
    for (const skId of filterState.skills) {
      if (!seedIds.includes(skId)) seedIds.push(skId)
    }
  }
  const seedSet = new Set(seedIds)

  const hopDepths =
    seedIds.length > 0
      ? computeMultiHopNeighborhood(seedIds, baseEdges, filterState.level, filterState.showTypes)
      : null

  const shouldIsolateToNeighborhood = seedIds.length > 0

  const candidates = allNodes.filter((node) => {
    if (!isTypeEnabled(node)) return false

    if (seedSet.has(node.id)) return true

    if (filterState.domain !== null) {
      const d = nodeDomainMap.get(node.id) ?? 'software'
      if (d !== filterState.domain) return false
    }

    if (shouldIsolateToNeighborhood && hopDepths && !hopDepths.has(node.id)) {
      return false
    }

    return true
  })

  const visibleIdSet = new Set(candidates.map((n) => n.id))
  const visibleEdges = baseEdges.filter(
    (e) => visibleIdSet.has(e.source) && visibleIdSet.has(e.target),
  )

  return {
    nodes: candidates,
    edges: visibleEdges,
    hopDepths,
    domainCounts,
  }
}
