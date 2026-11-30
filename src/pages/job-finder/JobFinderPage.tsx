import { useCallback, useEffect, useMemo, useState } from 'react'
import { BriefcaseIcon, GraphIcon } from '@phosphor-icons/react'
import {
  useMarketGraph,
  findBestNodeIdByName,
  offlineSearchJobs,
  parseCvFile,
  extractSkillsFromText,
  JobListPane,
  MarketGraphPane,
  JobDetailDrawer,
  type MinimalFilters,
  type ParsedCvProfile,
  type JobMatchItem,
  type ApiHealthStatus,
} from '@/features/job-finder'

const EMPTY_FILTERS: MinimalFilters = {
  role: '',
  level: '',
  location: '',
}

export function JobFinderPage() {
  // Mobile view switcher (desktop always shows split screen side-by-side)
  const [mobilePane, setMobilePane] = useState<'jobs' | 'graph'>('jobs')

  // API Health (offline static dataset active)
  const [apiHealth, setApiHealth] = useState<ApiHealthStatus>(() => ({
    online: true,
    indexedJobs: 80,
    checkedAt: Date.now(),
  }))

  // Left Pane: Search, Filters, CV Upload & Jobs
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<MinimalFilters>(EMPTY_FILTERS)
  const [explicitSkills, setExplicitSkills] = useState<string[]>([])
  const [uploadedCv, setUploadedCv] = useState<ParsedCvProfile | null>(null)
  const [cvUploading, setCvUploading] = useState(false)
  const [cvError, setCvError] = useState<string | null>(null)

  const [jobs, setJobs] = useState<JobMatchItem[]>([])
  const [jobsLoading, setJobsLoading] = useState(true)
  const [selectedJob, setSelectedJob] = useState<JobMatchItem | null>(null)

  // Right Pane: Market Graph via TanStack Query
  const {
    data: graphData,
    indexed,
    isLoading: graphLoading,
    error: graphQueryError,
  } = useMarketGraph()
  const graphError = graphQueryError ? (graphQueryError as Error).message : null
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)

  const knownSkillNames = useMemo(() => {
    if (!indexed) return []
    return indexed.skills.map((s) => s.name)
  }, [indexed])

  // Combine explicit skills + skills inferred from current Searchbar text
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

  const executeJobSearch = useCallback(
    async (
      nextQuery: string,
      nextFilters: MinimalFilters,
      nextSkills: string[],
      cvProfile: ParsedCvProfile | null,
    ) => {
      setJobsLoading(true)
      try {
        const descriptionText = [nextQuery.trim(), cvProfile?.summaryText ?? '']
          .filter(Boolean)
          .join(' ')
          .trim()

        const response = await offlineSearchJobs({
          user_id: cvProfile ? 'cv_upload' : 'guest',
          role: nextFilters.role || cvProfile?.role || null,
          level: nextFilters.level || cvProfile?.level || null,
          locations: nextFilters.location ? [nextFilters.location] : [],
          skills: nextSkills,
          description: descriptionText,
          experience_years: cvProfile?.experienceYears ?? null,
          top_k: 25,
        })
        setJobs(response.jobs)
      } catch (err) {
        console.error('Lỗi tìm kiếm việc làm:', err)
      } finally {
        setJobsLoading(false)
      }
    },
    [],
  )

  // Debounced search whenever query, filters, effectiveSkills, or uploadedCv changes
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void executeJobSearch(query, filters, effectiveSkills, uploadedCv)
    }, 220)
    return () => window.clearTimeout(timer)
  }, [query, filters, effectiveSkills, uploadedCv, executeJobSearch])

  // Handle CV File Upload (Client-side PDF.js extractor)
  const handleUploadCvFile = async (file: File) => {
    setCvUploading(true)
    setCvError(null)
    try {
      const parsed = await parseCvFile(file, knownSkillNames)
      setUploadedCv(parsed)
      if (parsed.skills.length > 0) {
        setExplicitSkills((prev) => {
          const union = new Set([...prev, ...parsed.skills])
          return Array.from(union)
        })
      }
      if (parsed.role) {
        setFilters((prev) => ({ ...prev, role: prev.role || parsed.role || '' }))
      }
      if (parsed.level) {
        setFilters((prev) => ({ ...prev, level: prev.level || parsed.level || '' }))
      }
    } catch (err) {
      setCvError(
        err instanceof Error
          ? err.message
          : 'Không thể đọc nội dung CV. Vui lòng thử file PDF/Word khác.',
      )
    } finally {
      setCvUploading(false)
    }
  }

  const handleClearCv = () => {
    setUploadedCv(null)
    setCvError(null)
  }

  const handleRemoveSkill = (skillName: string) => {
    const low = skillName.toLowerCase()
    setExplicitSkills((prev) => prev.filter((s) => s.toLowerCase() !== low))
  }

  const handleResetAll = () => {
    setQuery('')
    setFilters(EMPTY_FILTERS)
    setExplicitSkills([])
    setUploadedCv(null)
    setSelectedNodeId(null)
    setSelectedJob(null)
  }

  // Interaction handlers connecting Left Pane <-> Right Graph Pane
  const handleSkillClickFromJob = (skillName: string) => {
    if (!indexed) return
    const nodeId = findBestNodeIdByName(skillName, 'skill', indexed)
    if (nodeId) {
      setSelectedNodeId(nodeId)
      setMobilePane('graph')
    }
  }

  const handleInspectCompanyFromJob = (companyName: string) => {
    if (!indexed) return
    const nodeId = findBestNodeIdByName(companyName, 'company', indexed)
    if (nodeId) {
      setSelectedNodeId(nodeId)
      setMobilePane('graph')
    }
  }

  const handleFilterJobsFromNode = ({
    query: nodeQuery,
    skills: nodeSkills,
    role: nodeRole,
  }: {
    query?: string
    skills?: string[]
    role?: string
  }) => {
    if (nodeQuery) setQuery(nodeQuery)
    if (nodeSkills && nodeSkills.length > 0) {
      setExplicitSkills(nodeSkills)
    }
    if (nodeRole) {
      setFilters((prev) => ({ ...prev, role: nodeRole }))
    }
    setMobilePane('jobs')
  }

  return (
    <div className="relative flex h-[calc(100vh-3.5rem)] w-full overflow-hidden flex-col lg:flex-row bg-[var(--bg-base)]">
      {/* Mobile Top Segmented Switcher (Hidden on Desktop) */}
      <div className="flex border-b border-[var(--border-default)] bg-[var(--bg-elevated)] p-1.5 lg:hidden z-20">
        <button
          type="button"
          onClick={() => setMobilePane('jobs')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[13px] font-semibold transition-colors cursor-pointer ${
            mobilePane === 'jobs'
              ? 'bg-[var(--color-primary-500)] text-white shadow-xs'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
          }`}
        >
          <BriefcaseIcon size={15} aria-hidden="true" />
          <span>Danh sách việc làm ({jobs.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setMobilePane('graph')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[13px] font-semibold transition-colors cursor-pointer ${
            mobilePane === 'graph'
              ? 'bg-[var(--color-primary-500)] text-white shadow-xs'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
          }`}
        >
          <GraphIcon size={15} aria-hidden="true" />
          <span>Sơ đồ thị trường GNN</span>
        </button>
      </div>

      {/* Left Pane: Search, Upload CV & Job List */}
      <div className={`h-full lg:block ${mobilePane === 'jobs' ? 'block flex-1' : 'hidden'}`}>
        <JobListPane
          query={query}
          onQueryChange={setQuery}
          onSubmitSearch={() => void executeJobSearch(query, filters, effectiveSkills, uploadedCv)}
          filters={filters}
          onFiltersChange={setFilters}
          uploadedCv={uploadedCv}
          cvUploading={cvUploading}
          cvError={cvError}
          onUploadCvFile={(file) => void handleUploadCvFile(file)}
          onClearCv={handleClearCv}
          activeSkills={effectiveSkills}
          onRemoveSkill={handleRemoveSkill}
          jobs={jobs}
          isLoading={jobsLoading}
          dataSource="offline"
          apiHealth={apiHealth}
          onRecheckHealth={() => setApiHealth((prev) => ({ ...prev, checkedAt: Date.now() }))}
          selectedJobId={selectedJob?.job_id ?? null}
          onSelectJob={(j) => setSelectedJob(j)}
          onSkillClick={handleSkillClickFromJob}
          onResetAll={handleResetAll}
        />
      </div>

      {/* Right Pane: ECharts Knowledge Graph & Table */}
      <div
        className={`h-full flex-1 min-w-0 lg:block ${mobilePane === 'graph' ? 'block' : 'hidden'}`}
      >
        <MarketGraphPane
          graphData={graphData ?? null}
          indexed={indexed}
          loading={graphLoading}
          error={graphError}
          selectedNodeId={selectedNodeId}
          onSelectNode={setSelectedNodeId}
          highlightedNodeIds={highlightedNodeIds}
          onFilterJobsFromNode={handleFilterJobsFromNode}
        />
      </div>

      {/* Drawer: Detailed Job Viewer */}
      <JobDetailDrawer
        job={selectedJob}
        onClose={() => setSelectedJob(null)}
        onInspectSkillInGraph={handleSkillClickFromJob}
        onInspectCompanyInGraph={handleInspectCompanyFromJob}
      />
    </div>
  )
}

export default JobFinderPage
