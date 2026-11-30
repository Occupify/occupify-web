import type {
  CompanyNode,
  GraphEdge,
  GraphNode,
  MarketGraphData,
  RoleNode,
  SkillNode,
} from '../types/graph'

export interface IndexedMarketGraph {
  nodeById: Map<string, GraphNode>
  roles: RoleNode[]
  skills: SkillNode[]
  companies: CompanyNode[]
  edgesByNodeId: Map<string, GraphEdge[]>
  rolePositions: Map<string, { x: number; y: number }>
  topCrossRoleSkills: SkillNode[]
  oovSkills: SkillNode[]
}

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

  // Compute deterministic anchor coordinates for the 5 Role nodes based on weighted centroid of dominant skills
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
  const scored = sameCluster.map((c) => {
    const dx = c.x - company.x
    const dy = c.y - company.y
    const dist = Math.sqrt(dx * dx + dy * dy)
    const proximity = 1 / (1 + dist)
    return { node: c, proximityScore: proximity }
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
