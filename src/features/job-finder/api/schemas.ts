import { z } from 'zod'

export const healthResponseSchema = z
  .object({
    status: z.string().default(''),
    indexed_jobs: z.number().nullable().optional(),
    vector_dim: z.number().nullable().optional(),
  })
  .loose()

export const jobFilterOptionsResponseSchema = z
  .object({
    status_filter: z.string().default('RECRUITING'),
    statuses: z.record(z.string(), z.number()).default({}),
  })
  .loose()

export const jobMatchItemSchema = z
  .object({
    job_id: z.string(),
    platform: z.string().nullable().optional(),
    title: z.string(),
    company: z.string(),
    locations: z.string().default('Việt Nam'),
    job_level: z.string().nullable().optional(),
    role_category: z.string().nullable().optional(),
    required_skills: z.string().default(''),
    salary_raw: z.string().default('Thương lượng'),
    salary_min: z.number().nullable().optional(),
    salary_max: z.number().nullable().optional(),
    experience: z.string().default(''),
    is_closed: z.boolean().optional(),
    job_status: z.string().nullable().optional(),
    expired_date: z.string().nullable().optional(),
    similarity: z.number(),
    rank: z.number(),
    rank_score: z.number().nullable().optional(),
    final_score: z.number().nullable().optional(),
    semantic_score: z.number().nullable().optional(),
    final_rank: z.number().nullable().optional(),
    url: z.string().nullable().optional(),
    source: z.string().nullable().optional(),
    description_text: z.string().nullable().optional(),
    requirements_text: z.string().nullable().optional(),
    skills_match: z.number().nullable().optional(),
    experience_match: z.number().nullable().optional(),
    role_match: z.number().nullable().optional(),
  })
  .loose()

export const jobSearchResponseSchema = z
  .object({
    user_id: z.string().default('guest'),
    total_matches: z.number().default(0),
    query_text: z.string().default(''),
    status_filter: z.string().nullable().optional(),
    used_cv: z.boolean().optional(),
    cv_id: z.string().nullable().optional(),
    search_mode: z.string().nullable().optional(),
    target_role: z.string().nullable().optional(),
    target_level: z.string().nullable().optional(),
    target_locations: z.array(z.string()).default([]),
    ranking_model: z.string().nullable().optional(),
    metric: z.string().default('cosine_similarity'),
    jobs: z.array(jobMatchItemSchema).default([]),
  })
  .loose()

export const backendCvUploadResponseSchema = z
  .object({
    cv_id: z.string(),
    user_id: z.string().default('guest'),
    original_filename: z.string(),
    size_bytes: z.number().default(0),
    sha256: z.string().default(''),
    deduplicated: z.boolean().default(false),
    embedding_ready: z.boolean().default(true),
    vector_dim: z.number().nullable().optional(),
    extracted_profile: z
      .object({
        inferred_role: z.string().nullable().default(null),
        inferred_level: z.string().nullable().default(null),
        skills: z.array(z.string()).default([]),
        locations: z.array(z.string()).default([]),
        experience_years: z.number().nullable().default(null),
        summary_text: z.string().default(''),
        raw_text_length: z.number().default(0),
      })
      .loose(),
  })
  .loose()

export const backendCvParseResponseSchema = z
  .object({
    filename: z.string(),
    skills: z.array(z.string()).default([]),
    role: z.string().nullable().default(null),
    level: z.string().nullable().default(null),
    experience_years: z.number().nullable().default(null),
    summary_text: z.string().default(''),
    char_count: z.number().default(0),
  })
  .loose()

const domainIdSchema = z.enum(['software', 'devops_cloud', 'ai', 'management'])

const roleNodeSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.literal('role'),
  job_count: z.number(),
  domain: domainIdSchema.optional(),
})

const skillNodeSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.literal('skill'),
  job_count: z.number(),
  source: z.enum(['jth_direct', 'bge_m3_inductive']),
  dominant_role: z.string(),
  domain: domainIdSchema.optional(),
  role_distribution: z.record(z.string(), z.number()),
  role_entropy: z.number(),
  cluster: z.number(),
  x: z.number(),
  y: z.number(),
})

const companyNodeSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.literal('company'),
  job_count: z.number(),
  dominant_role: z.string(),
  domain: domainIdSchema.optional(),
  role_distribution: z.record(z.string(), z.number()),
  top_skills: z.array(z.string()),
  cluster: z.number(),
  x: z.number(),
  y: z.number(),
})

export const graphNodeSchema = z.discriminatedUnion('type', [
  roleNodeSchema,
  skillNodeSchema,
  companyNodeSchema,
])

export const graphEdgeSchema = z.object({
  source: z.string(),
  target: z.string(),
  type: z.enum(['gnn_skill_bridge', 'hires_skill', 'hires_role']),
  weight: z.number(),
})

export const companyClusterSchema = z.object({
  cluster_id: z.number(),
  num_companies: z.number(),
  top_roles: z.array(z.string()),
  signature_skills: z.array(z.string()),
  top_companies: z.array(
    z.object({
      company: z.string(),
      jobs: z.number(),
    }),
  ),
})

export const marketGraphSummarySchema = z
  .object({
    raw_crawled_jobs: z.number().default(0),
    it_jobs_total: z.number().default(0),
    it_jobs_clean: z.number().default(0),
    headhunter_jobs_filtered: z.number().default(0),
    skills_backfilled_from_title: z.number().default(0),
    it_jobs_with_skills_after_clean: z.number().default(0),
    it_jobs_with_skills_pct: z.number().default(0),
    exact_jth_skill_jobs_pct: z.number().default(0),
    num_role_nodes: z.number().default(0),
    num_skill_nodes: z.number().default(0),
    num_company_nodes: z.number().default(0),
    num_skill_bridge_edges: z.number().default(0),
    num_company_skill_edges: z.number().default(0),
  })
  .loose()

export const marketGraphDataSchema = z
  .object({
    summary: marketGraphSummarySchema,
    nodes: z.array(graphNodeSchema),
    edges: z.array(graphEdgeSchema),
    company_clusters: z.array(companyClusterSchema).default([]),
  })
  .loose()

export const rawSampleJobSchema = z
  .object({
    id: z.string(),
    source: z.string().optional(),
    url: z.string().optional(),
    title: z.string(),
    company_name: z.string(),
    locations: z.union([z.array(z.string()), z.string()]).optional(),
    salary: z
      .object({
        raw: z.string().optional(),
        min_value: z.number().nullable().optional(),
        max_value: z.number().nullable().optional(),
      })
      .optional(),
    skills: z.union([z.array(z.string()), z.string()]).optional(),
    job_level: z.string().nullable().optional(),
    experience: z.string().nullable().optional(),
    description_text: z.string().nullable().optional(),
    requirements_text: z.string().nullable().optional(),
  })
  .loose()

export const rawSampleJobListSchema = z.array(rawSampleJobSchema)
