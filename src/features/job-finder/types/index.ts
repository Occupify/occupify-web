export type RoleCategory = 'software' | 'data' | 'ai' | 'devops_cloud' | 'project'

export type JobLevel = 'Entry' | 'Intern' | 'Fresher' | 'Junior' | 'Middle' | 'Senior' | 'Lead'

export type DomainId = 'software' | 'devops_cloud' | 'ai' | 'management'

export interface DomainDefinition {
  id: DomainId
  label: string
  shortLabel: string
  description: string
  color: string
  bgTint: string
  mappedRoles: string[]
  keywords: string[]
}

export interface MinimalFilters {
  role: string
  level: string
  location: string
}

export interface JobSearchRequest {
  user_id?: string
  role?: string | null
  level?: string | null
  location?: string | null
  locations?: string[]
  skills: string[]
  description?: string
  expected_salary?: number | null
  experience_years?: number | null
  use_cv?: boolean
  cv_id?: string | null
  status?: string | null
  top_k?: number
}

export interface JobMatchItem {
  job_id: string
  platform?: string | null
  title: string
  company: string
  locations: string
  job_level?: string | null
  role_category?: string | null
  required_skills: string
  salary_raw: string
  salary_min?: number | null
  salary_max?: number | null
  experience: string
  is_closed?: boolean
  job_status?: string | null
  expired_date?: string | null
  similarity: number
  rank: number
  rank_score?: number | null
  final_score?: number | null
  semantic_score?: number | null
  final_rank?: number | null
  url?: string | null
  source?: string | null
  description_text?: string | null
  requirements_text?: string | null
  skills_match?: number | null
  experience_match?: number | null
  role_match?: number | null
}

export interface JobSearchResponse {
  user_id: string
  total_matches: number
  query_text: string
  status_filter?: string | null
  used_cv?: boolean
  cv_id?: string | null
  search_mode?: string | null
  target_role?: string | null
  target_level?: string | null
  target_locations: string[]
  ranking_model?: string | null
  metric: string
  jobs: JobMatchItem[]
}

export type DataSourceMode = 'live' | 'offline'

export interface ApiHealthStatus {
  online: boolean
  indexedJobs?: number | null
  vectorDim?: number | null
  checkedAt: number
}

export interface BackendCvParsePayload {
  filename: string
  extracted_text?: string
  content_base64?: string
}

export interface BackendCvParseResponse {
  filename: string
  skills: string[]
  role: string | null
  level: string | null
  experience_years: number | null
  summary_text: string
  char_count: number
}

export interface BackendCvUploadResponse {
  cv_id: string
  user_id: string
  original_filename: string
  size_bytes: number
  sha256: string
  deduplicated: boolean
  embedding_ready: boolean
  vector_dim?: number | null
  extracted_profile: {
    inferred_role: string | null
    inferred_level: string | null
    skills: string[]
    locations: string[]
    experience_years: number | null
    summary_text: string
    raw_text_length: number
  }
}

export interface ParsedCvProfile {
  cvId?: string | null
  filename: string
  skills: string[]
  role: string | null
  level: string | null
  experienceYears: number | null
  summaryText: string
  source: DataSourceMode
}

export type GraphNodeType = 'role' | 'skill' | 'company'

export type GraphEdgeType = 'gnn_skill_bridge' | 'hires_skill' | 'hires_role'

export type GraphViewMode = 'pca' | 'force' | 'table'

export type GraphHopLevel = 1 | 2 | 3

export interface GraphShowTypeFilter {
  skill: boolean
  company: boolean
}

export interface GraphFilterState {
  domain: DomainId | null
  skills: string[]
  level: GraphHopLevel
  showTypes: GraphShowTypeFilter
}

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

export interface FilteredGraphResult {
  nodes: GraphNode[]
  edges: GraphEdge[]
  hopDepths: Map<string, number> | null
  domainCounts: Record<DomainId, number>
}

export interface JobSearchResultWithMeta {
  response: JobSearchResponse
  source: DataSourceMode
  latencyMs: number
}

export interface MarketGraphResultWithMeta {
  data: MarketGraphData
  source: DataSourceMode
}
