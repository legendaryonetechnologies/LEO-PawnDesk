import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { EmptyState } from './components/ui/Primitives'
import { canAccess } from './domain/permissions'
import type { ModuleKey } from './domain/types'
import { ApprovalsPage } from './pages/ApprovalsPage'
import { AssistantPage } from './pages/AssistantPage'
import { CommunicationsPage } from './pages/CommunicationsPage'
import { CustodyPage } from './pages/CustodyPage'
import { DashboardPage } from './pages/DashboardPage'
import { IntakePage } from './pages/IntakePage'
import { LedgerPage } from './pages/LedgerPage'
import { PledgeDetailPage } from './pages/PledgeDetailPage'
import { PledgesPage } from './pages/PledgesPage'
import { RedemptionsPage } from './pages/RedemptionsPage'
import { RenewalsPage } from './pages/RenewalsPage'
import { ReportsPage } from './pages/ReportsPage'
import { SettingsPage } from './pages/SettingsPage'
import { usePawnDeskStore } from './store/usePawnDeskStore'
import { Lock } from 'lucide-react'

function RouteGuard({ moduleKey, children }: { moduleKey: ModuleKey; children: React.ReactNode }) {
  const activeRole = usePawnDeskStore((s) => s.activeRole)
  if (!canAccess(activeRole, moduleKey, 'view')) {
    return (
      <EmptyState
        icon={<Lock className="w-5 h-5" />}
        title="Access restricted in current demo role"
        description={`The "${activeRole}" demo role does not include view access to "${moduleKey}". Switch demo roles in the header to explore this screen.`}
      />
    )
  }
  return <>{children}</>
}

export function App() {
  const theme = usePawnDeskStore((s) => s.settings.theme)

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark') root.classList.add('dark')
    else root.classList.remove('dark')
  }, [theme])

  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<RouteGuard moduleKey="dashboard"><DashboardPage /></RouteGuard>} />
          <Route path="/intake" element={<RouteGuard moduleKey="intake"><IntakePage /></RouteGuard>} />
          <Route path="/pledges" element={<RouteGuard moduleKey="pledges"><PledgesPage /></RouteGuard>} />
          <Route path="/pledges/:id" element={<RouteGuard moduleKey="pledges"><PledgeDetailPage /></RouteGuard>} />
          <Route path="/custody" element={<RouteGuard moduleKey="custody"><CustodyPage /></RouteGuard>} />
          <Route path="/renewals" element={<RouteGuard moduleKey="renewals"><RenewalsPage /></RouteGuard>} />
          <Route path="/redemptions" element={<RouteGuard moduleKey="redemptions"><RedemptionsPage /></RouteGuard>} />
          <Route path="/ledger" element={<RouteGuard moduleKey="ledger"><LedgerPage /></RouteGuard>} />
          <Route path="/approvals" element={<RouteGuard moduleKey="approvals"><ApprovalsPage /></RouteGuard>} />
          <Route path="/reports" element={<RouteGuard moduleKey="reports"><ReportsPage /></RouteGuard>} />
          <Route path="/assistant" element={<RouteGuard moduleKey="assistant"><AssistantPage /></RouteGuard>} />
          <Route path="/communications" element={<RouteGuard moduleKey="communications"><CommunicationsPage /></RouteGuard>} />
          <Route path="/settings" element={<RouteGuard moduleKey="settings"><SettingsPage /></RouteGuard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  )
}

export default App
