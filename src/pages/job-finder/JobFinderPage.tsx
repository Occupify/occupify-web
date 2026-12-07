import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BriefcaseIcon, GraphIcon } from '@phosphor-icons/react'
import {
  DEFAULT_GRAPH_FILTER_STATE,
  extractSkillsFromText,
  findBestNodeIdByName,
  findCompanyNodeIdByName,
  indexMarketGraph,
  JobListPane,
  MarketGraphPane,
  matchesCompanyName,
  useDebouncedValue,
  useJobFinderHealth,
  useJobFinderSearch,
  useMarketGraph,
  useParseCvMutation,
  type ApiHealthStatus,
  type CompanyNode,
  type GraphFilterState,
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
  const [cvFocusEnabled, setCvFocusEnabled] = useState(true)
  const [graphFilterState, setGraphFilterState] = useState<GraphFilterState>(
    DEFAULT_GRAPH_FILTER_STATE,
  )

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
      level: filters.level || null,
      locations: filters.location ? [filters.location] : [],
      skills: debouncedSkills,
      description: descriptionText,
      experience_years: uploadedCv?.experienceYears ?? null,
      use_cv: hasBackendCv,
      cv_id: uploadedCv?.cvId ?? null,
      top_k: 20,
    }
  }, [debouncedQuery, debouncedSkills, filters, uploadedCv])

  const selectedCompanyNode = useMemo<CompanyNode | null>(() => {
    if (!selectedNodeId || !indexed) return null
    const node = indexed.nodeById.get(selectedNodeId)
    return node?.type === 'company' ? node : null
  }, [selectedNodeId, indexed])

  const companySearchRequest = useMemo<JobSearchRequest>(() => {
    const topSkills = selectedCompanyNode?.top_skills.slice(0, 5) ?? []
    const desc = selectedCompanyNode
      ? [selectedCompanyNode.name, ...topSkills.slice(0, 4)].join(' ').trim()
      : ''
    return {
      user_id: 'company_focus',
      role: filters.role || null,
      level: filters.level || null,
      locations: filters.location ? [filters.location] : [],
      skills: topSkills,
      description: desc,
      use_cv: false,
      cv_id: null,
      top_k: 40,
    }
  }, [selectedCompanyNode, filters])

  const hasLiveBackendCv = Boolean(uploadedCv?.cvId && uploadedCv.source === 'live')

  const cvAllStatusSearchRequest = useMemo<JobSearchRequest>(
    () => ({
      ...searchRequest,
      status: 'ALL',
      top_k: 40,
    }),
    [searchRequest],
  )

  const searchQuery = useJobFinderSearch(searchRequest)
  const cvAllStatusQuery = useJobFinderSearch(cvAllStatusSearchRequest, hasLiveBackendCv)
  const companySearchQuery = useJobFinderSearch(companySearchRequest, Boolean(selectedCompanyNode))
  const parseCvMutation = useParseCvMutation(knownSkillNames)

  const rawBaseJobs = searchQuery.data?.response.jobs
  const baseJobs = useMemo(() => {
    const list = rawBaseJobs ?? []
    if (hasLiveBackendCv && filters.role) {
      const targetRole = filters.role.trim().toLowerCase()
      return list.filter((j) => (j.role_category ?? '').trim().toLowerCase() === targetRole)
    }
    return list
  }, [rawBaseJobs, hasLiveBackendCv, filters.role])

  const cvAllStatusRawJobs = cvAllStatusQuery.data?.response.jobs
  const cvAllStatusJobs = useMemo(() => {
    if (!hasLiveBackendCv) return []
    const list = cvAllStatusRawJobs ?? []
    if (filters.role) {
      const targetRole = filters.role.trim().toLowerCase()
      return list.filter((j) => (j.role_category ?? '').trim().toLowerCase() === targetRole)
    }
    return list
  }, [hasLiveBackendCv, cvAllStatusRawJobs, filters.role])

  // Smart Sync (Left -> Right): Match CV/search skills AND ranked companies (both active RECRUITING
  // and expired-only matches from status=ALL so companies without open roles still surface on the graph).
  const {
    highlightedNodeIds,
    cvFocusNodeIds,
    cvMatchedSkillCount,
    cvMatchedCompanyCount,
    cvActiveCompanyCount,
    cvInactiveCompanyIds,
    cvActiveJobCountByCompany,
  } = useMemo(() => {
    const skillIds = new Set<string>()
    const activeCompanyIds = new Set<string>()
    const inactiveCompanyIds = new Set<string>()
    const activeJobCountByCompany = new Map<string, number>()
    const countedActiveJobIds = new Set<string>()

    if (indexed && effectiveSkills.length > 0) {
      for (const sk of effectiveSkills) {
        const id = findBestNodeIdByName(sk, 'skill', indexed)
        if (id && indexed.nodeById.get(id)?.type === 'skill') {
          skillIds.add(id)
        }
      }
    }

    if (indexed && uploadedCv) {
      for (const job of baseJobs.slice(0, 20)) {
        const compId = findCompanyNodeIdByName(job.company, indexed)
        if (compId) {
          activeCompanyIds.add(compId)
          if (!countedActiveJobIds.has(job.job_id)) {
            countedActiveJobIds.add(job.job_id)
            activeJobCountByCompany.set(compId, (activeJobCountByCompany.get(compId) ?? 0) + 1)
          }
        }
      }

      for (const job of cvAllStatusJobs) {
        const compId = findCompanyNodeIdByName(job.company, indexed)
        if (!compId) continue
        const isExpired = job.is_closed === true || job.job_status?.toUpperCase() === 'EXPIRED'
        if (!isExpired) {
          activeCompanyIds.add(compId)
          if (!countedActiveJobIds.has(job.job_id)) {
            countedActiveJobIds.add(job.job_id)
            activeJobCountByCompany.set(compId, (activeJobCountByCompany.get(compId) ?? 0) + 1)
          }
        }
      }

      for (const job of cvAllStatusJobs) {
        const compId = findCompanyNodeIdByName(job.company, indexed)
        if (compId && !activeCompanyIds.has(compId)) {
          inactiveCompanyIds.add(compId)
        }
      }
    }

    const allCompanyIds = new Set<string>([...activeCompanyIds, ...inactiveCompanyIds])
    const combined = new Set<string>([...skillIds, ...allCompanyIds])
    return {
      highlightedNodeIds: combined,
      cvFocusNodeIds: uploadedCv && combined.size > 0 ? combined : null,
      cvMatchedSkillCount: skillIds.size,
      cvMatchedCompanyCount: allCompanyIds.size,
      cvActiveCompanyCount: activeCompanyIds.size,
      cvInactiveCompanyIds: inactiveCompanyIds,
      cvActiveJobCountByCompany: activeJobCountByCompany,
    }
  }, [indexed, effectiveSkills, uploadedCv, baseJobs, cvAllStatusJobs])

  const handleUploadCvFile = useCallback(
    async (file: File) => {
      setCvError(null)
      try {
        const parsed = await parseCvMutation.mutateAsync(file)
        setUploadedCv(parsed)
        setExplicitSkills(parsed.skills)
        setSelectedNodeId(null)
        setCvFocusEnabled(true)
        // Default on CV upload: show matched companies only (Skill off, toggleable in sidebar)
        setGraphFilterState((prev) => ({
          ...prev,
          domain: null,
          skills: [],
          showTypes: { skill: false, company: true },
        }))
      } catch (err: unknown) {
        setCvError(err instanceof Error ? err.message : 'Không thể đọc tệp CV.')
      }
    },
    [parseCvMutation],
  )

  const handleClearCv = useCallback(() => {
    setUploadedCv(null)
    setExplicitSkills([])
    setCvError(null)
    setCvFocusEnabled(true)
    setGraphFilterState(DEFAULT_GRAPH_FILTER_STATE)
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
    setCvFocusEnabled(true)
    setGraphFilterState(DEFAULT_GRAPH_FILTER_STATE)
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

  // Right -> Left Company Sync: when a Company node is clicked, prioritize direct company jobs,
  // or fall back cleanly to jobs matching the company's top_skills if it has no open RECRUITING roles.
  const { jobs, selectedCompanyContext } = useMemo(() => {
    if (!selectedCompanyNode) {
      return { jobs: baseJobs, selectedCompanyContext: null }
    }
    const rawCompJobs = companySearchQuery.data?.response.jobs ?? []
    const directMatches = rawCompJobs.filter((j) =>
      matchesCompanyName(j.company, selectedCompanyNode.name),
    )
    return {
      jobs: directMatches.length > 0 ? directMatches : rawCompJobs.slice(0, 20),
      selectedCompanyContext: {
        name: selectedCompanyNode.name,
        directMatchCount: directMatches.length,
        topSkills: selectedCompanyNode.top_skills,
      },
    }
  }, [selectedCompanyNode, baseJobs, companySearchQuery.data?.response.jobs])

  const jobsSource = selectedCompanyNode
    ? (companySearchQuery.data?.source ?? searchQuery.data?.source ?? 'offline')
    : (searchQuery.data?.source ?? 'offline')
  const jobsLoading = selectedCompanyNode ? companySearchQuery.isPending : searchQuery.isPending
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
            selectedCompany={selectedCompanyContext}
            onClearSelectedCompany={() => setSelectedNodeId(null)}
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
            filterState={graphFilterState}
            onChangeFilterState={setGraphFilterState}
            cvFocusNodeIds={cvFocusNodeIds}
            cvMatchedSkillCount={cvMatchedSkillCount}
            cvMatchedCompanyCount={cvMatchedCompanyCount}
            cvActiveCompanyCount={cvActiveCompanyCount}
            cvInactiveCompanyIds={cvInactiveCompanyIds}
            cvActiveJobCountByCompany={cvActiveJobCountByCompany}
            isCvFocusActive={cvFocusEnabled && Boolean(cvFocusNodeIds)}
            onToggleCvFocus={() => setCvFocusEnabled((prev) => !prev)}
          />
        </div>
      </div>
    </div>
  )
}

export default JobFinderPage
