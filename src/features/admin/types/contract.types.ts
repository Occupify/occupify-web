export type ContractStatus =
  | 'Chờ xác nhận'
  | 'Đang thực hiện'
  | 'Hoàn thành'
  | 'Đã hủy / Thất bại'
  | 'PENDING'
  | 'PENDING_ESCROW'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'

export type ContractPaymentPeriod = 'Theo giờ' | 'Hàng tuần' | 'Hàng tháng' | 'Hàng quý' | 'Cố định'

export interface AdminContractParty {
  id?: string
  name: string
  initials: string
  color: string
  role: string
  email: string
  phone?: string
  rating?: number
  reviewCount?: number
}

export interface AdminContractAttachment {
  name: string
  size: string
  url?: string
}

export interface AdminContractCancellation {
  id: string
  requestedByUserId?: string | null
  requestedByName?: string | null
  reason?: string | null
  status: string
}

export interface AdminContract {
  id: string
  jobId?: string
  project: string
  role?: string | null
  message?: string | null
  client: AdminContractParty
  freelancer: AdminContractParty
  value: string
  period: ContractPaymentPeriod
  startDate: string
  endDate: string
  status: ContractStatus
  rawStatus?: string
  paymentStatus?: string | null
  attachment: AdminContractAttachment
  cancellations?: AdminContractCancellation[]

  // Giữ lại để đảm bảo tính tương thích với bảng danh sách Admin
  payment: string
  dateRange: string
}
