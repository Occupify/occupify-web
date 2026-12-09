import type { JobMatchItem, MinimalFilters } from '../types/index.ts'

function normalizeVn(text: string): string {
  return text
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function matchesRankedJobLevel(
  jobLevel: string | null | undefined,
  title: string,
  targetLevel: string,
): boolean {
  const target = normalizeVn(targetLevel)
  if (!target) return true

  const lvl = normalizeVn(jobLevel ?? '')
  const ttl = normalizeVn(title)
  const combined = `${lvl} ${ttl}`

  if (target === 'entry' || target === 'intern') {
    return (
      lvl === 'entry' ||
      lvl === 'intern' ||
      /\b(entry|intern|internship|thuc tap|trainee|sinh vien)\b/.test(combined)
    )
  }
  if (target === 'fresher') {
    return lvl === 'fresher' || /\b(fresher|moi tot nghiep|fresh graduate)\b/.test(combined)
  }
  if (target === 'junior') {
    return lvl === 'junior' || /\b(junior|jr)\b/.test(combined)
  }
  if (target === 'middle') {
    return (
      lvl === 'middle' ||
      lvl === 'mid' ||
      /\b(middle|mid|mid-level|chuyen vien|nhan vien)\b/.test(combined)
    )
  }
  if (target === 'senior') {
    return (
      lvl === 'senior' ||
      lvl === 'lead' ||
      /\b(senior|sr|lead|principal|architect|expert|manager)\b/.test(combined)
    )
  }

  return lvl.includes(target) || ttl.includes(target)
}

export function matchesRankedJobLocation(
  jobLocations: string | null | undefined,
  targetLocation: string,
): boolean {
  const target = normalizeVn(targetLocation)
  if (!target) return true

  const loc = normalizeVn(jobLocations ?? '')
  if (!loc) return false

  if (loc.includes(target)) return true

  if (target === 'ho chi minh') {
    return /\b(ho chi minh|hcm|hcmc|tp\.?\s*hcm|sai gon|saigon|thu duc)\b/.test(loc)
  }
  if (target === 'ha noi') {
    return /\b(ha noi|hanoi|hn)\b/.test(loc)
  }
  if (target === 'da nang') {
    return /\b(da nang|danang)\b/.test(loc)
  }
  if (target === 'remote') {
    return /\b(remote|work from home|wfh)\b/.test(loc)
  }

  return false
}

export function filterRankedJobs(jobs: JobMatchItem[], filters: MinimalFilters): JobMatchItem[] {
  const targetRole = filters.role.trim().toLowerCase()
  const targetLevel = filters.level.trim()
  const targetLocation = filters.location.trim()

  if (!targetRole && !targetLevel && !targetLocation) {
    return jobs
  }

  return jobs.filter((job) => {
    if (targetRole) {
      const jobRole = (job.role_category ?? '').trim().toLowerCase()
      if (jobRole !== targetRole) return false
    }
    if (targetLevel && !matchesRankedJobLevel(job.job_level, job.title, targetLevel)) {
      return false
    }
    if (targetLocation && !matchesRankedJobLocation(job.locations, targetLocation)) {
      return false
    }
    return true
  })
}
