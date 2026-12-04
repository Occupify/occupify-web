import type {
  AdminUser,
  AdminProject,
  AdminContract,
  AdminViolation,
  AdminProjectReport,
  ProjectHistoryItem,
  UserStatus,
  UserRole,
  ProjectStatus,
  ContractStatus,
  ContractPaymentPeriod,
  ViolationCategory,
  ViolationStatus,
} from '../types'
import type { AdminUserBackendResponse, AdminUserDetailBackendResponse } from './admin-users'
import type {
  AdminProjectBackendResponse,
  AdminProjectDetailBackendResponse,
} from './admin-projects'
import type {
  AdminContractBackendResponse,
  AdminContractDetailBackendResponse,
} from './admin-contracts'
import type { AdminReportBackendResponse, AdminReportDetailBackendResponse } from './admin-reports'

const AVATAR_COLORS = [
  '#0A66C2',
  '#16A34A',
  '#D97706',
  '#DC2626',
  '#7C3AED',
  '#0D9488',
  '#EA580C',
  '#4F46E5',
]

export function getInitialsFromName(name?: string | null): string {
  if (!name || !name.trim()) return 'OC'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function getColorFromString(str?: string | null): string {
  if (!str) return AVATAR_COLORS[0]
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i)
    hash |= 0
  }
  const idx = Math.abs(hash) % AVATAR_COLORS.length
  return AVATAR_COLORS[idx]
}

export function formatDateTime(isoString?: string | null): string {
  if (!isoString) return 'Vừa xong'
  try {
    const d = new Date(isoString)
    if (Number.isNaN(d.getTime())) return isoString
    const pad = (n: number) => n.toString().padStart(2, '0')
    const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`
    const date = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
    return `${time} ${date}`
  } catch {
    return isoString
  }
}

export function mapReasonCategoryToLabel(category?: string | null): string {
  switch (category) {
    case 'FRAUD':
      return 'Nội dung vi phạm / Lừa đảo'
    case 'OUTSIDE_PAYMENT':
      return 'Giao dịch ngoài sàn trái phép'
    case 'FAKE_INFORMATION':
      return 'Thông tin giả mạo / Không trung thực'
    case 'SPAM':
      return 'Spam, quấy rối hoặc quảng cáo'
    case 'HARASSMENT':
      return 'Quấy rối / Đe dọa'
    case 'OTHER':
    default:
      return 'Vi phạm quy định chung'
  }
}

export function mapReportStatusToLabel(status?: string | null): ViolationStatus {
  switch (status) {
    case 'RESOLVED':
      return 'Đã giải quyết'
    case 'DISMISSED':
      return 'Đã bác bỏ'
    case 'INVESTIGATING':
      return 'Đang xác minh'
    case 'PENDING':
    default:
      return 'Chờ xử lý'
  }
}

export function mapUserStatusToLabel(status?: string | null, isFlagged = false): UserStatus {
  const normalized = (status || '').toUpperCase()
  if (normalized === 'DELETED') return 'Đã xóa'
  if (
    normalized === 'SUSPENDED' ||
    normalized === 'BANNED' ||
    normalized === 'LOCKED' ||
    normalized === 'INACTIVE'
  ) {
    return 'Bị khóa'
  }
  if (isFlagged) return 'Bị gắn cờ'
  return 'Hoạt động'
}

export function mapUserRoleToLabel(role?: string | null): UserRole {
  const norm = (role || '').toUpperCase()
  if (norm === 'FREELANCER') return 'Freelancer'
  if (norm === 'CLIENT') return 'Client'
  if (norm === 'ADMIN') return 'Admin'
  return 'Người dùng'
}

export function toAdminUser(
  item: AdminUserBackendResponse,
  detail?: AdminUserDetailBackendResponse,
): AdminUser {
  const name = item.fullName?.trim() || item.email.split('@')[0]
  const isFlagged = detail ? detail.isFlagged : item.isFlagged
  const rawStatus = (detail?.status || item.status || 'ACTIVE').toUpperCase()
  const status = mapUserStatusToLabel(rawStatus, isFlagged)
  const role = mapUserRoleToLabel(detail?.role || item.role)

  const history: ProjectHistoryItem[] = (detail?.recentContracts || []).map((c) => ({
    id: c.id,
    title: c.title || `Hợp đồng #${c.id.slice(0, 8)}`,
    date: formatDateTime(c.startedAt || c.finishedAt),
    amount: c.agreedRate
      ? `${new Intl.NumberFormat('vi-VN').format(c.agreedRate)} đ`
      : 'Thỏa thuận',
    status: c.status === 'COMPLETED' ? 'Hoàn thành' : 'Đang thực hiện',
  }))

  const totalContracts =
    detail?.totalContracts ?? detail?.totalCompletedContracts ?? item.totalCompletedContracts ?? 0
  const completedContracts = detail?.totalCompletedContracts ?? item.totalCompletedContracts ?? 0
  const disputeCount = detail?.disputeCount ?? item.disputeCount ?? 0
  const completionRate =
    totalContracts > 0 ? `${Math.round((completedContracts / totalContracts) * 100)}%` : '100%'

  return {
    id: item.id,
    name,
    email: item.email,
    role,
    status,
    rawStatus,
    statusReason: detail?.statusReason ?? item.statusReason ?? null,
    deletedAt: detail?.deletedAt ?? item.deletedAt ?? null,
    joined: formatDateTime(item.createdAt),
    initials: getInitialsFromName(name),
    color: getColorFromString(item.email),
    joinedProjects: totalContracts,
    createdProjects: role === 'Client' ? totalContracts : 0,
    completionRate,
    rating: 4.8,
    ratingCount: Math.max(1, completedContracts),
    reportsCount: disputeCount,
    reportCount: disputeCount,
    flagCount: isFlagged ? 1 : 0,
    flagReason: detail?.flagReason || undefined,
    lastLogin: formatDateTime(item.createdAt),
    projectHistory: history,
  }
}

export function toAdminProject(
  item: AdminProjectBackendResponse,
  detail?: AdminProjectDetailBackendResponse,
): AdminProject {
  const ownerName = item.employer?.fullName?.trim() || item.employer?.email || 'Chủ dự án'
  const status: ProjectStatus = item.status === 'OPEN' ? 'Đang tuyển' : 'Đã đóng'

  const reports: AdminProjectReport[] = (detail?.reports || []).map((r) => {
    const repName = r.reporterName || r.reporterEmail?.split('@')[0] || 'Người báo cáo'
    return {
      id: r.id,
      reporterName: repName,
      reporterEmail: r.reporterEmail || '',
      violationCategory: mapReasonCategoryToLabel(r.reasonCategory),
      description: r.description,
      createdAt: formatDateTime(r.createdAt),
      status: (r.status as any) || 'PENDING',
    }
  })

  return {
    id: item.id,
    title: item.title,
    owner: {
      name: ownerName,
      initials: getInitialsFromName(ownerName),
      color: getColorFromString(item.employer?.email || ownerName),
      email: item.employer?.email,
    },
    status,
    date: formatDateTime(item.createdAt),
    description: item.description || detail?.description || 'Không có mô tả chi tiết.',
    reportCount: item.reportCount || detail?.reportCount || 0,
    reports,
  }
}

export function toAdminViolation(
  item: AdminReportBackendResponse,
  detail?: AdminReportDetailBackendResponse,
): AdminViolation {
  const reporterEmail = item.reporterEmail || 'user@occupify.local'
  const reporterName = reporterEmail.split('@')[0]
  const isProject = item.targetType === 'PROJECT'
  const category: ViolationCategory = isProject ? 'Dự án' : 'Tài khoản'

  let targetDisplay = 'Mục tiêu vi phạm'
  if (isProject) {
    targetDisplay = item.targetProjectId
      ? `Dự án: #${item.targetProjectId.slice(0, 8)}`
      : 'Dự án vi phạm'
  } else {
    targetDisplay = item.targetUserId
      ? `Người dùng: #${item.targetUserId.slice(0, 8)}`
      : 'Tài khoản vi phạm'
  }

  const evidenceImg =
    detail?.evidenceUrls && detail.evidenceUrls.length > 0 ? detail.evidenceUrls[0] : undefined

  return {
    id: item.id,
    reporter: {
      name: reporterName,
      initials: getInitialsFromName(reporterName),
      color: getColorFromString(reporterEmail),
    },
    target: targetDisplay,
    targetUserId: item.targetUserId ?? detail?.targetUserId ?? null,
    targetProjectId: item.targetProjectId ?? detail?.targetProjectId ?? null,
    category,
    time: formatDateTime(item.createdAt),
    status: mapReportStatusToLabel(item.status),
    reason: mapReasonCategoryToLabel(item.reasonCategory),
    evidence: item.description,
    evidenceImage: evidenceImg,
    evidenceUrls: detail?.evidenceUrls || (evidenceImg ? [evidenceImg] : []),
  }
}

export function mapContractStatusToLabel(status?: string | null): ContractStatus {
  const normalized = (status || '').toUpperCase()
  switch (normalized) {
    case 'IN_PROGRESS':
      return 'Đang thực hiện'
    case 'COMPLETED':
      return 'Hoàn thành'
    case 'CANCELLED':
      return 'Đã hủy / Thất bại'
    case 'PENDING':
    case 'PENDING_ESCROW':
    default:
      return 'Chờ xác nhận'
  }
}

export function mapSalaryTypeToPeriod(salaryType?: string | null): ContractPaymentPeriod {
  switch ((salaryType || '').toUpperCase()) {
    case 'HOURLY':
      return 'Theo giờ'
    case 'WEEKLY':
      return 'Hàng tuần'
    case 'MONTHLY':
      return 'Hàng tháng'
    case 'QUARTERLY':
      return 'Hàng quý'
    case 'FIXED':
    default:
      return 'Cố định'
  }
}

function formatDateOnly(isoString?: string | null, fallback = 'Chưa xác định'): string {
  if (!isoString) return fallback
  try {
    const d = new Date(isoString)
    if (Number.isNaN(d.getTime())) return isoString
    const pad = (n: number) => n.toString().padStart(2, '0')
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
  } catch {
    return isoString
  }
}

export function toAdminContract(
  item: AdminContractBackendResponse,
  detail?: AdminContractDetailBackendResponse,
): AdminContract {
  const employer = detail?.employer ?? item.employer
  const employee = detail?.employee ?? item.employee
  const clientEmail = employer?.email || 'Chưa cập nhật'
  const clientName =
    employer?.fullName?.trim() || (employer?.email ? employer.email.split('@')[0] : 'Bên thuê')

  const freelancerEmail = employee?.email || item.freelancerEmail || 'Chưa cập nhật'
  const freelancerName =
    employee?.fullName?.trim() ||
    (freelancerEmail !== 'Chưa cập nhật' ? freelancerEmail.split('@')[0] : 'Freelancer')

  const agreedRate = detail?.agreedRate ?? item.agreedRate
  const period = mapSalaryTypeToPeriod(detail?.salaryType ?? item.salaryType)
  const formattedValue =
    typeof agreedRate === 'number'
      ? `${new Intl.NumberFormat('vi-VN').format(agreedRate)} ₫`
      : 'Thỏa thuận'

  const periodSuffixMap: Record<ContractPaymentPeriod, string> = {
    'Theo giờ': '/giờ',
    'Hàng tuần': '/tuần',
    'Hàng tháng': '/tháng',
    'Hàng quý': '/quý',
    'Cố định': '',
  }
  const paymentDisplay =
    typeof agreedRate === 'number' ? `${formattedValue}${periodSuffixMap[period]}` : 'Thỏa thuận'

  const rawStatus = (detail?.status || item.status || 'PENDING').toUpperCase()
  const status = mapContractStatusToLabel(rawStatus)
  const startDate = formatDateOnly(detail?.startedAt ?? item.startedAt ?? item.createdAt)
  const endDate = formatDateOnly(
    detail?.finishedAt ?? item.finishedAt,
    rawStatus === 'COMPLETED' ? 'Đã hoàn thành' : 'Đang mở',
  )
  const title = (detail?.title ?? item.title)?.trim() || `Hợp đồng #${item.id.slice(0, 8)}`
  const roleLabel = (detail?.role ?? item.role)?.trim() || 'Freelancer'

  return {
    id: item.id,
    jobId: detail?.jobId ?? item.jobId ?? undefined,
    project: title,
    role: detail?.role ?? item.role ?? null,
    message: detail?.message ?? null,
    client: {
      id: employer?.id,
      name: clientName,
      initials: getInitialsFromName(clientName),
      color: getColorFromString(clientEmail),
      role: 'Bên thuê (Client)',
      email: clientEmail,
    },
    freelancer: {
      id: employee?.id,
      name: freelancerName,
      initials: getInitialsFromName(freelancerName),
      color: getColorFromString(freelancerEmail),
      role: roleLabel,
      email: freelancerEmail,
    },
    value: formattedValue,
    period,
    startDate,
    endDate,
    status,
    rawStatus,
    paymentStatus: detail?.paymentStatus ?? item.paymentStatus ?? null,
    attachment: {
      name: `Hop_Dong_${item.id.slice(0, 8).toUpperCase()}.pdf`,
      size: 'Bản lưu hệ thống',
    },
    cancellations: detail?.cancellations ?? [],
    payment: paymentDisplay,
    dateRange: `${startDate} — ${endDate}`,
  }
}
