import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BriefcaseIcon, GraphIcon } from '@phosphor-icons/react'
import {
  extractSkillsFromText,
  findBestNodeIdByName,
  indexMarketGraph,
  JobListPane,
  MarketGraphPane,
  useDebouncedValue,
  useJobFinderHealth,
  useJobFinderSearch,
  useMarketGraph,
  useParseCvMutation,
  type ApiHealthStatus,
  type JobSearchRequest,
  type MinimalFilters,
  type ParsedCvProfile,
} from '@/features/job-finder'

const DEFAULT_HEALTH: ApiHealthStatus = {
  online: false,
  checkedAt: 0,
}

export function JobFinderPage() {
  const [searchParams, setSearchParams] = useSearchParams()

  // Mobile view switcher (desktop always shows split screen side-by-side)
  const [mobilePane, setMobilePane] = useState<'jobs' | 'graph'>('jobs')

  // URL-synced query and minimal filters
  const query = searchParams.get('q') ?? ''
  const filters = useMemo<MinimalFilters>(
    () => ({
      role: searchParams.get('role') ?? '',
      level: searchParams.get('level') ?? '',
      location: searchParams.get('location') ?? '',
    }),
    [searchParams],
  )

  const updateUrlParams = useCallback(
    (updates: { q?: string; role?: string; level?: string; location?: string }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [key, val] of Object.entries(updates)) {
            if (val === undefined) continue
            const trimmed = key === 'q' ? val : val.trim()
            if (trimmed) next.set(key, trimmed)
            else next.delete(key)
          }
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const handleQueryChange = useCallback(
    (value: string) => {
      updateUrlParams({ q: value })
    },
    [updateUrlParams],
  )

  const handleFiltersChange = useCallback(
    (next: MinimalFilters) => {
      updateUrlParams({ role: next.role, level: next.level, location: next.location })
    },
    [updateUrlParams],
  )

  // Local workspace state
  const [explicitSkills, setExplicitSkills] = useState<string[]>([])
  const [uploadedCv, setUploadedCv] = useState<ParsedCvProfile | null>(null)
  const [cvError, setCvError] = useState<string | null>(null)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)

  // Server state via TanStack Query v5
  const healthQuery = useJobFinderHealth()
  const graphQuery = useMarketGraph()

  const graphData = graphQuery.data?.data ?? null
  const indexed = useMemo(() => {
    return graphData ? indexMarketGraph(graphData) : null
  }, [graphData])

  const knownSkillNames = useMemo(() => {
    if (!indexed) return []
    return indexed.skills.map((s) => s.name)
  }, [indexed])

  const debouncedQuery = useDebouncedValue(query, 220)

  const queryDetectedSkills = useMemo(() => {
    if (!query.trim()) return []
    return extractSkillsFromText(query, knownSkillNames)
  }, [query, knownSkillNames])

  const effectiveSkills = useMemo(() => {
    const map = new Map<string, string>()
    for (const s of [...explicitSkills, ...queryDetectedSkills]) {
      const key = s.trim().toLowerCase()
      if (key && !map.has(key)) map.set(key, s.trim())
    }
    return Array.from(map.values())
  }, [explicitSkills, queryDetectedSkills])

  const debouncedSkills = useDebouncedValue(effectiveSkills, 220)

  const searchRequest = useMemo<JobSearchRequest>(() => {
    const hasBackendCv = Boolean(uploadedCv?.cvId)
    const descriptionText = hasBackendCv
      ? debouncedQuery.trim()
      : [debouncedQuery.trim(), uploadedCv?.summaryText ?? ''].filter(Boolean).join(' ').trim()

    return {
      user_id: uploadedCv ? 'cv_upload' : 'guest',
      role: filters.role || (!hasBackendCv ? (uploadedCv?.role ?? null) : null),
      level: filters.level || (!hasBackendCv ? (uploadedCv?.level ?? null) : null),
      locations: filters.location ? [filters.location] : [],
      skills: debouncedSkills,
      description: descriptionText,
      experience_years: uploadedCv?.experienceYears ?? null,
      use_cv: hasBackendCv,
      cv_id: uploadedCv?.cvId ?? null,
      top_k: 20,
    }
  }, [debouncedQuery, debouncedSkills, filters, uploadedCv])

  const searchQuery = useJobFinderSearch(searchRequest)
  const parseCvMutation = useParseCvMutation(knownSkillNames)

  // Smart Sync (Left -> Right): Highlight matching skill nodes on the GNN Graph
  const highlightedNodeIds = useMemo(() => {
    const set = new Set<string>()
    if (!indexed || effectiveSkills.length === 0) return set
    for (const sk of effectiveSkills) {
      const id = findBestNodeIdByName(sk, 'skill', indexed)
      if (id && indexed.nodeById.get(id)?.type === 'skill') {
        set.add(id)
      }
    }
    return set
  }, [indexed, effectiveSkills])

  const handleUploadCvFile = useCallback(
    async (file: File) => {
      setCvError(null)
      try {
        const parsed = await parseCvMutation.mutateAsync(file)
        setUploadedCv(parsed)
        setExplicitSkills(parsed.skills)
        if (parsed.role || parsed.level) {
          updateUrlParams({
            role: parsed.role ?? filters.role,
            level: parsed.level ?? filters.level,
          })
        }
        setSelectedNodeId(null)
      } catch (err: unknown) {
        setCvError(err instanceof Error ? err.message : 'Không thể đọc tệp CV.')
      }
    },
    [parseCvMutation, updateUrlParams, filters.role, filters.level],
  )

  const handleClearCv = useCallback(() => {
    setUploadedCv(null)
    setExplicitSkills([])
    setCvError(null)
  }, [])

  const handleRemoveSkill = useCallback((skill: string) => {
    const low = skill.toLowerCase()
    setExplicitSkills((prev) => prev.filter((s) => s.toLowerCase() !== low))
  }, [])

  const handleResetAll = useCallback(() => {
    updateUrlParams({ q: '', role: '', level: '', location: '' })
    setExplicitSkills([])
    setUploadedCv(null)
    setCvError(null)
    setSelectedNodeId(null)
  }, [updateUrlParams])

  const handleInspectSkillInGraph = useCallback(
    (skillName: string) => {
      if (!indexed) return
      const foundId = findBestNodeIdByName(skillName, 'skill', indexed)
      if (foundId) {
        setSelectedNodeId(foundId)
        setMobilePane('graph')
      }
    },
    [indexed],
  )

  const jobs = searchQuery.data?.response.jobs ?? []
  const jobsSource = searchQuery.data?.source ?? 'offline'
  const jobsLoading = searchQuery.isPending
  const apiHealth = healthQuery.data ?? DEFAULT_HEALTH
  const graphError =
    graphQuery.error instanceof Error
      ? graphQuery.error.message
      : graphQuery.isError
        ? 'Lỗi tải dữ liệu sơ đồ.'
        : null

  return (
    <div className="job-finder-viewport flex w-full flex-col overflow-hidden bg-occupify-surface">
      {/* Mobile-only Compact Switcher */}
      <div className="flex items-center justify-center gap-1.5 border-b border-occupify-border bg-occupify-elevated px-3 py-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePane('jobs')}
          aria-pressed={mobilePane === 'jobs'}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
            mobilePane === 'jobs'
              ? 'bg-occupify-primary text-white'
              : 'bg-occupify-surface-subtle text-occupify-ink-muted'
          }`}
        >
          <BriefcaseIcon
            size={15}
            weight={mobilePane === 'jobs' ? 'fill' : 'regular'}
            aria-hidden="true"
          />
          Việc làm ({jobs.length})
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('graph')}
          aria-pressed={mobilePane === 'graph'}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
            mobilePane === 'graph'
              ? 'bg-occupify-primary text-white'
              : 'bg-occupify-surface-subtle text-occupify-ink-muted'
          }`}
        >
          <GraphIcon
            size={15}
            weight={mobilePane === 'graph' ? 'fill' : 'regular'}
            aria-hidden="true"
          />
          Bản đồ GNN
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div
          className={`${mobilePane === 'jobs' ? 'flex' : 'hidden'} h-full w-full lg:flex lg:w-auto`}
        >
          <JobListPane
            query={query}
            onQueryChange={handleQueryChange}
            onSubmitSearch={() => void searchQuery.refetch()}
            filters={filters}
            onFiltersChange={handleFiltersChange}
            uploadedCv={uploadedCv}
            cvUploading={parseCvMutation.isPending}
            cvError={cvError}
            onUploadCvFile={(f) => void handleUploadCvFile(f)}
            onClearCv={handleClearCv}
            activeSkills={explicitSkills}
            onRemoveSkill={handleRemoveSkill}
            jobs={jobs}
            isLoading={jobsLoading}
            dataSource={jobsSource}
            apiHealth={apiHealth}
            onRecheckHealth={() => void healthQuery.refetch()}
            onSkillClick={handleInspectSkillInGraph}
            onResetAll={handleResetAll}
          />
        </div>

        <div
          className={`${mobilePane === 'graph' ? 'flex' : 'hidden'} h-full min-w-0 flex-1 lg:flex`}
        >
          <MarketGraphPane
            graphData={graphData}
            indexed={indexed}
            loading={graphQuery.isPending}
            error={graphError}
            selectedNodeId={selectedNodeId}
            onSelectNode={setSelectedNodeId}
            highlightedNodeIds={highlightedNodeIds}
          />
        </div>
      </div>
    </div>
  )
}

export default JobFinderPage
