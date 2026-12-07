import * as React from 'react'
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import {
  checkJobFinderHealth,
  fetchMarketGraph,
  parseCvFile,
  searchJobFinderJobs,
} from '../api/index.ts'
import type { JobSearchRequest } from '../types/index.ts'

export function normalizeSearchKey(req: JobSearchRequest) {
  return {
    user_id: req.user_id ?? 'guest',
    role: req.role ?? null,
    level: req.level ?? null,
    locations: [...(req.locations ?? [])].sort(),
    skills: [...req.skills].map((s) => s.trim().toLowerCase()).sort(),
    description: (req.description ?? '').trim(),
    experience_years: req.experience_years ?? null,
    use_cv: Boolean(req.use_cv),
    cv_id: req.cv_id ?? null,
    status: (req.status ?? 'RECRUITING').trim().toUpperCase(),
    top_k: req.top_k ?? 20,
  }
}

export const JOB_FINDER_QUERY_KEYS = {
  all: ['job-finder'] as const,
  health: () => ['job-finder', 'health'] as const,
  marketGraph: () => ['job-finder', 'market-graph'] as const,
  search: (req: JobSearchRequest) => ['job-finder', 'search', normalizeSearchKey(req)] as const,
}

export function useDebouncedValue<T>(value: T, delayMs = 220): T {
  const [debounced, setDebounced] = React.useState(value)

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(value)
    }, delayMs)
    return () => window.clearTimeout(timer)
  }, [value, delayMs])

  return debounced
}

export function useJobFinderHealth() {
  return useQuery({
    queryKey: JOB_FINDER_QUERY_KEYS.health(),
    queryFn: checkJobFinderHealth,
    staleTime: 60_000,
    retry: false,
  })
}

export function useMarketGraph() {
  return useQuery({
    queryKey: JOB_FINDER_QUERY_KEYS.marketGraph(),
    queryFn: fetchMarketGraph,
    staleTime: Infinity,
    retry: false,
  })
}

export function useJobFinderSearch(req: JobSearchRequest, enabled = true) {
  return useQuery({
    queryKey: JOB_FINDER_QUERY_KEYS.search(req),
    queryFn: () => searchJobFinderJobs(req),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: false,
  })
}

export function useParseCvMutation(knownSkillNames: string[]) {
  return useMutation({
    mutationFn: (file: File) => parseCvFile(file, knownSkillNames),
  })
}
