export type GraphNodeType = 'role' | 'skill' | 'company'

export type GraphEdgeType = 'gnn_skill_bridge' | 'hires_skill' | 'hires_role'

export type GraphViewMode = 'pca' | 'force' | 'table'

export interface MarketGraphSummary {
  raw_crawled_jobs: number
  it_jobs_total: number
  it_jobs_clean: number
  headhunter_jobs_filtered: number
  skills_backfilled_from_title: number
  it_jobs_with_skills_after_clean: number
  it_jobs_with_skills_pct: number
  exact_jth_skill_jobs_pct: number
  num_role_nodes: number
  num_skill_nodes: number
  num_company_nodes: number
  num_skill_bridge_edges: number
  num_company_skill_edges: number
}

export interface BaseGraphNode {
  id: string
  name: string
  type: GraphNodeType
  job_count: number
}

export interface RoleNode extends BaseGraphNode {
  type: 'role'
}

export interface SkillNode extends BaseGraphNode {
  type: 'skill'
  source: 'jth_direct' | 'bge_m3_inductive'
  dominant_role: string
  role_distribution: Record<string, number>
  role_entropy: number
  cluster: number
  x: number
  y: number
}

export interface CompanyNode extends BaseGraphNode {
  type: 'company'
  dominant_role: string
  role_distribution: Record<string, number>
  top_skills: string[]
  cluster: number
  x: number
  y: number
}

export type GraphNode = RoleNode | SkillNode | CompanyNode

export interface GraphEdge {
  source: string
  target: string
  type: GraphEdgeType
  weight: number
}

export interface CompanyCluster {
  cluster_id: number
  num_companies: number
  top_roles: string[]
  signature_skills: string[]
  top_companies: Array<{
    company: string
    jobs: number
  }>
}

export interface MarketGraphData {
  summary: MarketGraphSummary
  nodes: GraphNode[]
  edges: GraphEdge[]
  company_clusters: CompanyCluster[]
}
