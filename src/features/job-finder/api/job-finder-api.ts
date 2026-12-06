import { env } from '../../../config/env.ts'
import type {
  ApiHealthStatus,
  BackendCvParsePayload,
  BackendCvParseResponse,
  JobSearchRequest,
  JobSearchResultWithMeta,
  MarketGraphResultWithMeta,
} from '../types/index.ts'
import { offlineSearchJobs } from './offline-search.ts'
import {
  backendCvParseResponseSchema,
  healthResponseSchema,
  jobSearchResponseSchema,
  marketGraphDataSchema,
} from './schemas.ts'

export function resolveJobFinderBaseUrl(override?: string): string {
  const configured = override !== undefined ? override : env.jobFinderApiUrl
  if (configured && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, '')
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

async function fetchWithTimeout(
  input: string,
  init?: RequestInit,
  timeoutMs = 3500,
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(input, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

export async function checkJobFinderHealth(): Promise<ApiHealthStatus> {
  const baseUrl = resolveJobFinderBaseUrl()
  try {
    const res = await fetchWithTimeout(`${baseUrl}/health`, { method: 'GET' }, 2000)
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
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/v1/jobs/search`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
      },
      6000,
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
    const res = await fetchWithTimeout(`${baseUrl}/api/v1/market-graph`, { method: 'GET' }, 2500)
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
