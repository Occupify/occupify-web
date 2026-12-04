import { apiClient } from '@/lib/api-client'
import type { PageResponse, SingleResponse } from '@/types'
import { adminContractDetailSingleResponseSchema } from './admin-schemas'

export type BackendContractStatus =
  'PENDING' | 'PENDING_ESCROW' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

export interface AdminContractPartyBackendResponse {
  id: string
  email: string
  fullName?: string | null
  avatarUrl?: string | null
  role?: string | null
}

export interface AdminContractCancellationBackendResponse {
  id: string
  requestedByUserId?: string | null
  requestedByName?: string | null
  reason?: string | null
  status: string
}

export interface AdminContractBackendResponse {
  id: string
  jobId?: string | null
  title?: string | null
  role?: string | null
  employer?: AdminContractPartyBackendResponse | null
  employee?: AdminContractPartyBackendResponse | null
  freelancerEmail?: string | null
  agreedRate?: number | null
  salaryType?: string | null
  status: BackendContractStatus | string
  paymentStatus?: string | null
  sourceType?: string | null
  startedAt?: string | null
  finishedAt?: string | null
  createdAt?: string | null
}

export interface AdminContractDetailBackendResponse extends AdminContractBackendResponse {
  message?: string | null
  sourceId?: string | null
  cancellations?: AdminContractCancellationBackendResponse[]
}

export interface AdminContractFilterParams {
  keyword?: string
  status?: BackendContractStatus | string
  employerId?: string
  employeeId?: string
  page?: number
  size?: number
  sort?: string
}

/**
 * Fetch paginated contracts from backend (GET /admin/contracts)
 */
export async function getAdminContracts(
  params?: AdminContractFilterParams,
): Promise<PageResponse<AdminContractBackendResponse>> {
  return await apiClient.get<PageResponse<AdminContractBackendResponse>>('/admin/contracts', {
    params: params as Record<string, string | number | boolean | undefined | null>,
  })
}

/**
 * Fetch contract detail including cancellation requests (GET /admin/contracts/{id})
 */
export async function getAdminContractDetail(
  id: string,
): Promise<SingleResponse<AdminContractDetailBackendResponse>> {
  const raw = await apiClient.get<SingleResponse<AdminContractDetailBackendResponse>>(
    `/admin/contracts/${id}`,
  )
  return adminContractDetailSingleResponseSchema.parse(raw)
}
