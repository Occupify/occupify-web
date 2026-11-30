export type RoleCategory = 'software' | 'data' | 'ai' | 'devops_cloud' | 'project'

export type JobLevel = 'Intern' | 'Fresher' | 'Junior' | 'Middle' | 'Senior' | 'Lead'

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
  top_k?: number
}

export interface JobMatchItem {
  job_id: string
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
  similarity: number
  rank: number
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
  target_role?: string | null
  target_level?: string | null
  target_locations: string[]
  metric: string
  jobs: JobMatchItem[]
}

export interface CandidatePersona {
  user_id: string
  name: string
  tagline: string
  role: RoleCategory
  level: JobLevel
  location: string
  skills: string[]
  description: string
  expected_salary: number
  experience_years: number
}

export type DataSourceMode = 'offline'

export interface ApiHealthStatus {
  online: boolean
  indexedJobs?: number | null
  vectorDim?: number | null
  checkedAt: number
}
