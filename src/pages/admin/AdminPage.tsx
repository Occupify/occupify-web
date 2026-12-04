import { useEffect, useCallback } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AdminSidebar,
  UsersTab,
  ProjectsTab,
  ContractsTab,
  ViolationsTab,
  UserDetailModal,
  UserLockModal,
  UserDeleteModal,
  ProjectDetailModal,
  ProjectDeleteModal,
  ContractDetailModal,
  ViolationDetailModal,
  ViolationActionModal,
  useAdminPortal,
} from '@/features/admin'
import type { AdminTabId } from '@/features/admin'
import { useCurrentUser, useSignOut } from '@/features/auth'
import { useAuthStore } from '@/stores'

const VALID_TABS: AdminTabId[] = ['users', 'projects', 'contracts', 'violations']

export function AdminPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { isAuthenticated, user } = useAuthStore()
  const { data: currentUser, isLoading: isLoadingUser } = useCurrentUser()
  const signOutMutation = useSignOut()

  const effectiveUser = currentUser?.id ? currentUser : user
  const effectiveRole = effectiveUser?.role?.toUpperCase()
  const isAdmin = isAuthenticated && effectiveRole === 'ADMIN'
  const isCheckingAdmin = isAuthenticated && !effectiveRole && isLoadingUser

  const tabParam = searchParams.get('tab') as AdminTabId
  const initialTab: AdminTabId = VALID_TABS.includes(tabParam) ? tabParam : 'users'

  const portal = useAdminPortal(initialTab, { enabled: isAdmin })

  // Sync tab with URL search parameter
  useEffect(() => {
    const currentTab = searchParams.get('tab') as AdminTabId
    if (currentTab && VALID_TABS.includes(currentTab) && currentTab !== portal.activeNav) {
      portal.setActiveNav(currentTab)
    }
  }, [searchParams, portal])

  const handleSelectNav = useCallback(
    (tab: AdminTabId) => {
      portal.setActiveNav(tab)
      setSearchParams({ tab })
    },
    [portal, setSearchParams],
  )

  const handleBackToWeb = useCallback(() => {
    navigate('/home')
  }, [navigate])

  const handleSignOut = useCallback(async () => {
    await signOutMutation.mutateAsync(undefined)
    navigate('/login', { replace: true })
  }, [signOutMutation, navigate])

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (isCheckingAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F2EE] text-sm font-medium text-black/60">
        Đang xác thực quyền quản trị...
      </div>
    )
  }

  if (!isAdmin) {
    return <Navigate to="/home" replace />
  }

  const adminName =
    effectiveUser?.fullName || effectiveUser?.email?.split('@')[0] || 'Quản trị viên'
  const adminEmail = effectiveUser?.email || ''

  return (
    <div className="flex min-h-screen bg-[#F4F2EE]">
      {/* ── Fixed Sidebar ── */}
      <AdminSidebar
        activeNav={portal.activeNav}
        onSelectNav={handleSelectNav}
        flaggedUsersCount={portal.flaggedUsersCount}
        pendingViolationsCount={portal.pendingViolationsCount}
        adminName={adminName}
        adminEmail={adminEmail}
        adminAvatarUrl={effectiveUser?.avatarUrl}
        onBack={handleBackToWeb}
        onSignOut={handleSignOut}
      />

      {/* ── Main Workspace ── */}
      <main className="ml-[260px] flex-1 min-h-screen p-8 lg:p-10">
        {portal.activeNav === 'users' && (
          <UsersTab
            users={portal.paginatedUsers}
            totalUsersCount={portal.users.length}
            activeCount={portal.activeUsersCount}
            flaggedCount={portal.flaggedUsersCount}
            lockedCount={portal.lockedUsersCount}
            deletedCount={portal.deletedUsersCount}
            userSearch={portal.userSearch}
            onSearchChange={portal.setUserSearch}
            userStatusFilter={portal.userStatusFilter}
            onStatusFilterChange={portal.setUserStatusFilter}
            currentPage={portal.userCurrentPage}
            totalPages={portal.userTotalPages}
            filteredCount={portal.filteredUsersCount}
            onPageChange={portal.setUserCurrentPage}
            onSelectUser={portal.setUserDetailModal}
          />
        )}

        {portal.activeNav === 'projects' && (
          <ProjectsTab
            projects={portal.filteredProjects}
            totalProjectsCount={portal.projects.length}
            hiringCount={portal.hiringProjectsCount}
            inProgressCount={portal.inProgressProjectsCount}
            closedCount={portal.closedProjectsCount}
            projectSearch={portal.projectSearch}
            onSearchChange={portal.setProjectSearch}
            projectStatusFilter={portal.projectStatusFilter}
            onStatusFilterChange={portal.setProjectStatusFilter}
            onSelectProject={portal.setProjectDetail}
          />
        )}

        {portal.activeNav === 'contracts' && (
          <ContractsTab
            contracts={portal.filteredContracts}
            totalContractsCount={portal.totalContractsCount}
            inProgressCount={portal.inProgressContractsCount}
            completedCount={portal.completedContractsCount}
            contractSearch={portal.contractSearch}
            onSearchChange={portal.setContractSearch}
            contractStatusFilter={portal.contractStatusFilter}
            onStatusFilterChange={portal.setContractStatusFilter}
            onSelectContract={portal.setSelectedContractDetail}
          />
        )}

        {portal.activeNav === 'violations' && (
          <ViolationsTab
            violations={portal.filteredViolations}
            violationSearch={portal.violationSearch}
            onSearchChange={portal.setViolationSearch}
            categoryFilter={portal.violationCategoryFilter}
            onCategoryFilterChange={portal.setViolationCategoryFilter}
            statusFilter={portal.violationStatusFilter}
            onStatusFilterChange={portal.setViolationStatusFilter}
            onSelectViolation={portal.setEvidenceTarget}
          />
        )}
      </main>

      {/* ── Modals & Overlays ── */}
      <UserDetailModal
        user={portal.userDetailModal}
        onClose={() => portal.setUserDetailModal(null)}
        onLockClick={portal.handleOpenLockUser}
        onUnlockClick={portal.handleUnlockUser}
        onDeleteClick={(u) => {
          portal.setDeleteTarget(u)
          portal.setDeleteReason('')
        }}
        isSubmitting={portal.isSubmittingUserAction}
      />

      <UserLockModal
        user={portal.lockTarget}
        reason={portal.lockReason}
        onReasonChange={portal.setLockReason}
        onClose={() => portal.setLockTarget(null)}
        onConfirm={portal.handleConfirmLockUser}
        isSubmitting={portal.isSubmittingUserAction}
      />

      <UserDeleteModal
        user={portal.deleteTarget}
        reason={portal.deleteReason}
        onReasonChange={portal.setDeleteReason}
        onClose={() => portal.setDeleteTarget(null)}
        onConfirm={portal.handleConfirmDeleteUser}
        isSubmitting={portal.isSubmittingUserAction}
      />

      <ProjectDetailModal
        project={portal.projectDetail}
        onClose={() => portal.setProjectDetail(null)}
        onDeleteClick={(p) => {
          portal.setProjectDeleteTarget(p)
          portal.setProjectDeleteReason('')
          portal.setProjectDetail(null)
        }}
      />

      <ProjectDeleteModal
        project={portal.projectDeleteTarget}
        reason={portal.projectDeleteReason}
        onReasonChange={portal.setProjectDeleteReason}
        onClose={() => portal.setProjectDeleteTarget(null)}
        onConfirm={portal.handleConfirmCloseProject}
        isSubmitting={portal.isSubmittingProjectAction}
      />

      <ContractDetailModal
        contract={portal.selectedContractDetail}
        onClose={() => portal.setSelectedContractDetail(null)}
      />

      <ViolationDetailModal
        violation={portal.evidenceTarget}
        onClose={() => portal.setEvidenceTarget(null)}
        onReject={portal.handleRejectViolation}
        onResolveClick={portal.handleStartResolveViolation}
        isSubmitting={portal.isSubmittingViolationAction}
      />

      <ViolationActionModal
        violation={portal.sanctionTarget}
        action={portal.sanctionAction}
        onActionChange={portal.setSanctionAction}
        reason={portal.sanctionReason}
        onReasonChange={portal.setSanctionReason}
        onClose={() => portal.setSanctionTarget(null)}
        onConfirm={portal.handleConfirmSanction}
        isSubmitting={portal.isSubmittingViolationAction}
      />
    </div>
  )
}

export default AdminPage
