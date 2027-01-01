import type { DemoRoleId, ModuleKey, PermissionAction } from './types'

export interface RoleMeta {
  id: DemoRoleId
  label: string
  shortLabel: string
  description: string
  accent: string
}

export const DEMO_ROLES: Record<DemoRoleId, RoleMeta> = {
  super_admin: {
    id: 'super_admin',
    label: 'Super Admin (Demo)',
    shortLabel: 'Super Admin',
    description: 'Full access across all branches, approvals, settings, backup, and demo reset.',
    accent: 'emerald',
  },
  business_admin: {
    id: 'business_admin',
    label: 'Business Admin (Demo)',
    shortLabel: 'Business Admin',
    description: 'Manages daily branch operations, pledges, custody, reviews, reports, and settings.',
    accent: 'gold',
  },
  counter_clerk: {
    id: 'counter_clerk',
    label: 'Counter Clerk (Demo)',
    shortLabel: 'Counter Clerk',
    description: 'Creates customer aliases, item intakes, pledge drafts, and renewal/redemption requests.',
    accent: 'slate',
  },
  inventory_custodian: {
    id: 'inventory_custodian',
    label: 'Inventory Custodian (Demo)',
    shortLabel: 'Custodian',
    description: 'Assigns unique vault tags, locations, transfers, custody holds, and handover logs.',
    accent: 'emerald',
  },
  reviewer_demo: {
    id: 'reviewer_demo',
    label: 'Authorised Reviewer Demo',
    shortLabel: 'Reviewer Demo',
    description: 'Reviews, approves, rejects, or holds pledges, renewals, and redemption releases.',
    accent: 'gold',
  },
  accounts: {
    id: 'accounts',
    label: 'Accounts (Demo)',
    shortLabel: 'Accounts',
    description: 'Records local ledger entries, reversals, receipts, reports, and CSV/Excel/PDF exports.',
    accent: 'slate',
  },
}

export const PERMISSIONS_MATRIX: Record<
  DemoRoleId,
  Record<ModuleKey, PermissionAction[]>
> = {
  super_admin: {
    dashboard: ['view', 'export'],
    intake: ['view', 'create', 'edit', 'archive', 'export'],
    pledges: ['view', 'create', 'edit', 'approve', 'review', 'archive', 'export'],
    custody: ['view', 'create', 'edit', 'approve', 'review', 'archive', 'export'],
    renewals: ['view', 'create', 'edit', 'approve', 'review', 'export'],
    redemptions: ['view', 'create', 'edit', 'approve', 'review', 'export'],
    ledger: ['view', 'create', 'edit', 'approve', 'review', 'export'],
    approvals: ['view', 'approve', 'review', 'export'],
    reports: ['view', 'export'],
    assistant: ['view'],
    communications: ['view', 'create', 'edit', 'export'],
    settings: ['view', 'create', 'edit', 'configure', 'export'],
  },
  business_admin: {
    dashboard: ['view', 'export'],
    intake: ['view', 'create', 'edit', 'archive', 'export'],
    pledges: ['view', 'create', 'edit', 'approve', 'review', 'archive', 'export'],
    custody: ['view', 'create', 'edit', 'approve', 'review', 'archive', 'export'],
    renewals: ['view', 'create', 'edit', 'approve', 'review', 'export'],
    redemptions: ['view', 'create', 'edit', 'approve', 'review', 'export'],
    ledger: ['view', 'create', 'edit', 'approve', 'export'],
    approvals: ['view', 'approve', 'review'],
    reports: ['view', 'export'],
    assistant: ['view'],
    communications: ['view', 'create', 'edit'],
    settings: ['view', 'edit', 'configure', 'export'],
  },
  counter_clerk: {
    dashboard: ['view'],
    intake: ['view', 'create', 'edit'],
    pledges: ['view', 'create', 'edit'],
    custody: ['view'],
    renewals: ['view', 'create'],
    redemptions: ['view', 'create'],
    ledger: ['view'],
    approvals: ['view'],
    reports: ['view'],
    assistant: ['view'],
    communications: ['view', 'create', 'edit'],
    settings: ['view'],
  },
  inventory_custodian: {
    dashboard: ['view'],
    intake: ['view'],
    pledges: ['view'],
    custody: ['view', 'create', 'edit', 'review', 'export'],
    renewals: ['view'],
    redemptions: ['view', 'review'],
    ledger: ['view'],
    approvals: ['view', 'review'],
    reports: ['view', 'export'],
    assistant: ['view'],
    communications: ['view'],
    settings: ['view'],
  },
  reviewer_demo: {
    dashboard: ['view'],
    intake: ['view', 'review'],
    pledges: ['view', 'approve', 'review', 'export'],
    custody: ['view', 'approve', 'review'],
    renewals: ['view', 'approve', 'review'],
    redemptions: ['view', 'approve', 'review'],
    ledger: ['view', 'review', 'export'],
    approvals: ['view', 'approve', 'review'],
    reports: ['view', 'export'],
    assistant: ['view'],
    communications: ['view', 'create'],
    settings: ['view'],
  },
  accounts: {
    dashboard: ['view', 'export'],
    intake: ['view'],
    pledges: ['view', 'export'],
    custody: ['view'],
    renewals: ['view', 'create', 'edit', 'export'],
    redemptions: ['view', 'create', 'edit', 'export'],
    ledger: ['view', 'create', 'edit', 'approve', 'review', 'export'],
    approvals: ['view'],
    reports: ['view', 'export'],
    assistant: ['view'],
    communications: ['view', 'create'],
    settings: ['view', 'export'],
  },
}

export function canAccess(
  role: DemoRoleId,
  moduleKey: ModuleKey,
  action: PermissionAction = 'view',
): boolean {
  const allowed = PERMISSIONS_MATRIX[role]?.[moduleKey]
  if (!allowed) return false
  return allowed.includes(action)
}
