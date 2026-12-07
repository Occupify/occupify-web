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

const COMPANY_CANONICAL_PATTERNS: Array<[RegExp, string]> = [
  [/mb\s*bank|ngân hàng tmcp quân đội/i, 'mb bank'],
  [/bosch global software|robert bosch/i, 'bosch global software technologies'],
  [/fpt software/i, 'fpt software'],
  [/fpt telecom/i, 'fpt telecom'],
  [/fpt is|fpt information system/i, 'fpt is'],
  [/vnpt|bưu chính viễn thông việt nam/i, 'vnpt'],
  [/mobifone/i, 'mobifone'],
  [/viettel/i, 'viettel group'],
  [/vpbank|việt nam thịnh vượng/i, 'vpbank'],
  [/techcombank|kỹ thương việt nam/i, 'techcombank'],
  [/pvcombank|ngân hàng tmcp đại chúng việt nam/i, 'pvcombank'],
  [/abbank|an bình/i, 'abbank'],
  [/hdbank|phát triển tp\.?\s*hcm/i, 'hdbank'],
  [/tpbank|tiên phong/i, 'tpbank'],
  [/sacombank|sài gòn thương tín/i, 'sacombank'],
  [/\bvib\b|quốc tế việt nam/i, 'vib'],
  [/\bmsb\b|hàng hải việt nam/i, 'msb'],
  [/\bacb\b|á châu/i, 'acb'],
  [/\bbidv\b|đầu tư và phát triển việt nam/i, 'bidv'],
  [/vietinbank|công thương việt nam/i, 'vietinbank'],
  [/vietcombank|ngoại thương việt nam/i, 'vietcombank'],
  [/seabank|đông nam á/i, 'seabank'],
  [/\bshb\b|sài gòn - hà nội/i, 'shb'],
  [/huawei/i, 'huawei vietnam'],
  [/nab innovation|national australia bank/i, 'nab innovation centre vietnam'],
  [/samsung/i, 'samsung vietnam'],
  [/\bvng\b/i, 'vng corporation'],
  [/tma solutions/i, 'tma solutions'],
  [/kms technology/i, 'kms technology'],
  [/nashtech/i, 'nashtech vietnam'],
  [/cmc global|cmc corporation|cmc telecom/i, 'cmc corporation'],
  [/\bmomo\b|dịch vụ di động trực tuyến/i, 'momo'],
  [/zalopay|\bzion\b/i, 'zalopay'],
  [/shopee/i, 'shopee vietnam'],
  [/\bgrab\b/i, 'grab vietnam'],
  [/lg electronics|lg cns|lg vehicle|\blg vietnam\b/i, 'lg vietnam'],
  [/panasonic/i, 'panasonic vietnam'],
  [/renesas/i, 'renesas design vietnam'],
  [/marvell/i, 'marvell vietnam'],
  [/\baxon\b/i, 'axon enterprise vietnam'],
  [/home credit/i, 'home credit vietnam'],
  [/fe credit/i, 'fe credit'],
  [/manulife/i, 'manulife vietnam'],
  [/prudential/i, 'prudential vietnam'],
  [/one mount/i, 'one mount group'],
  [/vingroup|vinbigdata|vinai|vinhomes|vinfast|vinsmart/i, 'vingroup / vintech'],
  [/sotatek/i, 'sotatek'],
  [/rikkeisoft/i, 'rikkeisoft'],
  [/ntq solution/i, 'ntq solution'],
  [/vmo holdings/i, 'vmo holdings'],
  [/amela/i, 'amela technology'],
]

export function normalizeCompanyNameForMatch(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').toLowerCase()
  if (!cleaned) return ''
  for (const [pattern, canonical] of COMPANY_CANONICAL_PATTERNS) {
    if (pattern.test(cleaned)) {
      return canonical
    }
  }
  return cleaned
    .replace(
      /\b(công ty tnhh|công ty cổ phần|công ty cp|cty tnhh|ctcp|tập đoàn|chi nhánh|co\.?,?\s*ltd\.?|company limited|limited|jsc|inc\.?|corp\.?|corporation|vietnam|việt nam)\b/gi,
      ' ',
    )
    .replace(/[()[\],.-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function matchesCompanyName(jobCompany: string, targetCompany: string): boolean {
  const rawA = jobCompany.trim().toLowerCase()
  const rawB = targetCompany.trim().toLowerCase()
  if (!rawA || !rawB) return false
  if (rawA === rawB) return true

  const normA = normalizeCompanyNameForMatch(rawA)
  const normB = normalizeCompanyNameForMatch(rawB)
  if (!normA || !normB) return false
  if (normA === normB) return true
  if (normA.length >= 4 && normB.length >= 4) {
    return normA.includes(normB) || normB.includes(normA)
  }
  return false
}

export function findCompanyNodeIdByName(
  rawCompany: string,
  indexed: IndexedMarketGraph,
): string | null {
  const trimmed = rawCompany.trim()
  if (!trimmed) return null

  const low = trimmed.toLowerCase()
  const exactRaw = indexed.companies.find((c) => c.name.toLowerCase() === low)
  if (exactRaw) return exactRaw.id

  const normQuery = normalizeCompanyNameForMatch(trimmed)
  if (!normQuery) return null

  const exactNorm = indexed.companies.find(
    (c) => normalizeCompanyNameForMatch(c.name) === normQuery,
  )
  if (exactNorm) return exactNorm.id

  if (normQuery.length >= 4) {
    const partial = indexed.companies.find((c) => {
      const cNorm = normalizeCompanyNameForMatch(c.name)
      return cNorm.length >= 4 && (cNorm.includes(normQuery) || normQuery.includes(cNorm))
    })
    if (partial) return partial.id
  }

  return null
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
  cvFocusNodeIds?: Set<string> | null,
): FilteredGraphResult {
  const isCvFocusActive = Boolean(cvFocusNodeIds && cvFocusNodeIds.size > 0)
  const nodeById = new Map<string, GraphNode>()
  for (const node of allNodes) {
    nodeById.set(node.id, node)
  }

  const selectedNodeObj = selectedNodeId ? (nodeById.get(selectedNodeId) ?? null) : null
  // When clicking a Company node while Skill checkbox is unchecked, auto-allow connected skills
  // so the user sees the company's hired tech stack instead of 1 isolated node with 0 edges.
  const autoShowSkillsForCompany =
    selectedNodeObj?.type === 'company' && !filterState.showTypes.skill

  const effectiveShowTypes: GraphShowTypeFilter = autoShowSkillsForCompany
    ? { skill: true, company: filterState.showTypes.company }
    : filterState.showTypes

  const isTypeEnabled = (node: GraphNode): boolean => {
    if (node.type === 'skill') return effectiveShowTypes.skill
    if (node.type === 'company') return effectiveShowTypes.company
    return false
  }

  const domainCounts: Record<DomainId, number> = {
    software: 0,
    devops_cloud: 0,
    ai: 0,
    management: 0,
  }
  const nodeDomainMap = new Map<string, DomainId>()
  for (const node of allNodes) {
    const d = classifyNodeDomain(node)
    nodeDomainMap.set(node.id, d)
    const userTypeEnabled =
      (node.type === 'skill' && filterState.showTypes.skill) ||
      (node.type === 'company' && filterState.showTypes.company)
    if (isCvFocusActive) {
      if (cvFocusNodeIds?.has(node.id) && userTypeEnabled) {
        domainCounts[d] += 1
      }
    } else if (userTypeEnabled) {
      domainCounts[d] += 1
    }
  }

  const baseEdges = allEdges.filter((e) => {
    if (e.type === 'gnn_skill_bridge') {
      return effectiveShowTypes.skill && e.weight >= 0.65
    }
    if (e.type === 'hires_skill') {
      return effectiveShowTypes.skill && effectiveShowTypes.company
    }
    return false
  })

  if (isCvFocusActive && cvFocusNodeIds) {
    const cvPool = allNodes.filter((node) => {
      if (!cvFocusNodeIds.has(node.id)) return false
      if (!isTypeEnabled(node)) return false
      if (filterState.domain !== null && node.id !== selectedNodeId) {
        const d = nodeDomainMap.get(node.id) ?? 'software'
        if (d !== filterState.domain) return false
      }
      return true
    })

    const cvPoolIds = new Set(cvPool.map((n) => n.id))
    const cvInternalEdges = baseEdges.filter(
      (e) => cvPoolIds.has(e.source) && cvPoolIds.has(e.target),
    )

    const cvHopDepths =
      selectedNodeId && cvPoolIds.has(selectedNodeId)
        ? computeMultiHopNeighborhood(
            [selectedNodeId],
            cvInternalEdges,
            filterState.level,
            effectiveShowTypes,
          )
        : null

    // If Skill checkbox is off and a Company node is clicked, keep only the selected company
    // and its connected CV-matched skills (don't flood with unrelated CV skills).
    const cvCandidates =
      autoShowSkillsForCompany && cvHopDepths
        ? cvPool.filter((node) => node.type === 'company' || cvHopDepths.has(node.id))
        : cvPool

    const cvVisibleIds = new Set(cvCandidates.map((n) => n.id))
    const cvVisibleEdges = cvInternalEdges.filter(
      (e) => cvVisibleIds.has(e.source) && cvVisibleIds.has(e.target),
    )

    return {
      nodes: cvCandidates,
      edges: cvVisibleEdges,
      hopDepths: cvHopDepths,
      domainCounts,
    }
  }

  const seedIds: string[] = []
  if (selectedNodeId) {
    if (selectedNodeObj && isTypeEnabled(selectedNodeObj)) {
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
      ? computeMultiHopNeighborhood(seedIds, baseEdges, filterState.level, effectiveShowTypes)
      : null

  const shouldIsolateToNeighborhood = seedIds.length > 0

  const candidates = allNodes.filter((node) => {
    if (!isTypeEnabled(node)) return false

    if (seedSet.has(node.id)) return true

    if (filterState.domain !== null) {
      const d = nodeDomainMap.get(node.id) ?? 'software'
      // Keep directly hired skills of a selected company visible even if they span another domain
      if (d !== filterState.domain && !(autoShowSkillsForCompany && hopDepths?.has(node.id))) {
        return false
      }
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
