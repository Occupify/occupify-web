import { env } from '../../../config/env.ts'
import { useAuthStore } from '../../../stores/auth.ts'
import type {
  ApiHealthStatus,
  BackendCvParsePayload,
  BackendCvParseResponse,
  BackendCvUploadResponse,
  JobSearchRequest,
  JobSearchResultWithMeta,
  MarketGraphResultWithMeta,
} from '../types/index.ts'
import { offlineSearchJobs } from './offline-search.ts'
import {
  backendCvParseResponseSchema,
  backendCvUploadResponseSchema,
  healthResponseSchema,
  jobFilterOptionsResponseSchema,
  jobSearchResponseSchema,
  marketGraphDataSchema,
} from './schemas.ts'

const VALID_API_LEVELS: Record<string, string> = {
  entry: 'Entry',
  intern: 'Entry',
  fresher: 'Fresher',
  junior: 'Junior',
  middle: 'Middle',
  senior: 'Senior',
  lead: 'Senior',
}

const VALID_API_LOCATIONS = new Set([
  'Hồ Chí Minh',
  'Hà Nội',
  'Đà Nẵng',
  'Remote',
  'Cần Thơ',
  'Hải Phòng',
  'Bình Dương',
  'Bắc Ninh',
  'Đồng Nai',
])

const ROLE_QUERY_HINTS: Record<string, string> = {
  software: 'Software Engineer Developer',
  data: 'Data Engineer Data Analyst',
  ai: 'AI Machine Learning Engineer',
  devops_cloud: 'DevOps Cloud Engineer',
  project: 'Business Analyst Project Manager',
}

export function resolveJobFinderBaseUrl(override?: string): string {
  const configured = override !== undefined ? override : env.jobFinderApiUrl
  if (configured && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, '')
  }
  if (env.apiBaseUrl && env.apiBaseUrl.trim().length > 0) {
    return env.apiBaseUrl.trim().replace(/\/+$/, '')
  }
  return '/job-finder-api'
}

function resolvePublicDataUrl(filename: string): string {
  const baseUrl =
    typeof import.meta !== 'undefined' &&
    (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL
      ? (import.meta as { env: { BASE_URL: string } }).env.BASE_URL
      : '/'
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  return `${normalizedBase}data/${filename}`
}

function buildAuthHeaders(extra?: HeadersInit): Headers {
  const headers = new Headers(extra)
  const accessToken = useAuthStore.getState().accessToken
  if (accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }
  return headers
}

async function fetchWithTimeout(
  input: string,
  init?: RequestInit,
  timeoutMs = 8000,
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(input, {
      ...init,
      headers: buildAuthHeaders(init?.headers),
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timer)
  }
}

export function normalizeApiLevel(level?: string | null): string | null {
  if (!level) return null
  return VALID_API_LEVELS[level.trim().toLowerCase()] ?? null
}

export function buildJobSearchQueryParams(req: JobSearchRequest): URLSearchParams {
  const params = new URLSearchParams()
  params.set('top_k', String(req.top_k ?? 20))
  params.set('status', req.status?.trim() || 'RECRUITING')
  params.set('strict_filters', 'true')

  const description = (req.description ?? '').trim()
  if (req.use_cv && req.cv_id) {
    params.set('use_cv', 'true')
    params.set('cv_id', req.cv_id)
    if (description) {
      params.set('q', description)
    }
  } else {
    const queryParts: string[] = []
    if (description) queryParts.push(description)
    const roleKey = req.role?.trim().toLowerCase()
    if (roleKey && !description.toLowerCase().includes(roleKey)) {
      queryParts.push(ROLE_QUERY_HINTS[roleKey] ?? req.role!.trim())
    }
    const existingLower = queryParts.join(' ').toLowerCase()
    for (const skill of req.skills) {
      const cleaned = skill.trim()
      if (cleaned && !existingLower.includes(cleaned.toLowerCase())) {
        queryParts.push(cleaned)
      }
    }
    const combinedQuery = queryParts.join(' ').trim()
    if (combinedQuery) {
      params.set('q', combinedQuery)
    }
  }

  const normalizedLevel = normalizeApiLevel(req.level)
  if (normalizedLevel) {
    params.append('level', normalizedLevel)
  }

  const targetLocations = Array.from(
    new Set(
      [req.location, ...(req.locations ?? [])]
        .map((loc) => (loc ?? '').trim())
        .filter((loc) => loc.length > 0 && VALID_API_LOCATIONS.has(loc)),
    ),
  )
  for (const loc of targetLocations) {
    params.append('location', loc)
  }

  return params
}

export async function checkJobFinderHealth(): Promise<ApiHealthStatus> {
  const baseUrl = resolveJobFinderBaseUrl()
  // Primary check via /api/jobs/filters (routed through API Gateway /api/jobs/**)
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/jobs/filters`, { method: 'GET' }, 5000)
    if (res.ok) {
      const raw: unknown = await res.json()
      const parsed = jobFilterOptionsResponseSchema.parse(raw)
      const indexedJobs = parsed.statuses.RECRUITING ?? parsed.statuses.ALL ?? null
      return {
        online: true,
        indexedJobs,
        vectorDim: 1024,
        checkedAt: Date.now(),
      }
    }
  } catch {
    // Fall through to direct /health check for local FastAPI setups
  }

  try {
    const res = await fetchWithTimeout(`${baseUrl}/health`, { method: 'GET' }, 2500)
    if (!res.ok) {
      return { online: false, checkedAt: Date.now() }
    }
    const raw: unknown = await res.json()
    const parsed = healthResponseSchema.parse(raw)
    return {
      online: parsed.status === 'healthy',
      indexedJobs: typeof parsed.indexed_jobs === 'number' ? parsed.indexed_jobs : null,
      vectorDim: typeof parsed.vector_dim === 'number' ? parsed.vector_dim : null,
      checkedAt: Date.now(),
    }
  } catch {
    return { online: false, checkedAt: Date.now() }
  }
}

export async function searchJobFinderJobs(req: JobSearchRequest): Promise<JobSearchResultWithMeta> {
  const baseUrl = resolveJobFinderBaseUrl()
  const started = performance.now()
  const params = buildJobSearchQueryParams(req)

  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/jobs/search?${params.toString()}`,
      { method: 'GET' },
      12000,
    )
    if (res.ok) {
      const raw: unknown = await res.json()
      const response = jobSearchResponseSchema.parse(raw)
      return {
        response,
        source: 'live',
        latencyMs: Math.round(performance.now() - started),
      }
    }
  } catch {
    // Fall through cleanly to offline sample dataset
  }

  const response = await offlineSearchJobs(req)
  return {
    response,
    source: 'offline',
    latencyMs: Math.round(performance.now() - started),
  }
}

export async function uploadCvToJobFinder(file: File): Promise<BackendCvUploadResponse | null> {
  const baseUrl = resolveJobFinderBaseUrl()
  try {
    const formData = new FormData()
    formData.append('file', file)
    const res = await fetchWithTimeout(
      `${baseUrl}/api/jobs/cv`,
      {
        method: 'POST',
        body: formData,
      },
      15000,
    )
    if (!res.ok) return null
    const raw: unknown = await res.json()
    return backendCvUploadResponseSchema.parse(raw)
  } catch {
    return null
  }
}

export async function parseCvOnBackend(
  payload: BackendCvParsePayload,
): Promise<BackendCvParseResponse | null> {
  const baseUrl = resolveJobFinderBaseUrl()
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/v1/cv/parse`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      4500,
    )
    if (!res.ok) return null
    const raw: unknown = await res.json()
    return backendCvParseResponseSchema.parse(raw)
  } catch {
    return null
  }
}

let cachedGraph: MarketGraphResultWithMeta | null = null

export function clearMarketGraphCache(): void {
  cachedGraph = null
}

export async function fetchMarketGraph(): Promise<MarketGraphResultWithMeta> {
  if (cachedGraph) return cachedGraph

  const baseUrl = resolveJobFinderBaseUrl()
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/jobs/market-graph`, { method: 'GET' }, 4500)
    if (res.ok) {
      const raw: unknown = await res.json()
      const data = marketGraphDataSchema.parse(raw)
      cachedGraph = { data, source: 'live' }
      return cachedGraph
    }
  } catch {
    // Fallback to static artifact in public/data/vn_market_graph.json
  }

  const staticRes = await fetch(resolvePublicDataUrl('vn_market_graph.json'))
  if (!staticRes.ok) {
    throw new Error('Không thể tải dữ liệu đồ thị thị trường IT (vn_market_graph.json).')
  }
  const rawStatic: unknown = await staticRes.json()
  const data = marketGraphDataSchema.parse(rawStatic)
  cachedGraph = { data, source: 'offline' }
  return cachedGraph
}
