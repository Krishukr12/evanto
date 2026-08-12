/**
 * Event Workspace — reusable permission engine.
 * Do not hardcode permissions in UI; use these helpers everywhere.
 */

export const WORKSPACE_ROLES = [
  'EVENT_OWNER',
  'CO_OWNER',
  'FAMILY_MEMBER',
  'WEDDING_PLANNER',
  'VIEWER',
] as const;

export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const WORKSPACE_PERMISSIONS = {
  VIEW_EVENT: 'view_event',
  VIEW_PAYMENTS: 'view_payments',
  MANAGE_PAYMENTS: 'manage_payments',
  MANAGE_GUESTS: 'manage_guests',
  DELETE_GUESTS: 'delete_guests',
  INVITE_COLLABORATORS: 'invite_collaborators',
  MANAGE_MEMBERS: 'manage_members',
  MANAGE_VENDORS: 'manage_vendors',
  VIEW_DOCUMENTS: 'view_documents',
  UPLOAD_DOCUMENTS: 'upload_documents',
  MANAGE_TASKS: 'manage_tasks',
  MANAGE_TIMELINE: 'manage_timeline',
  MANAGE_SETTINGS: 'manage_settings',
  MANAGE_NOTES: 'manage_notes',
} as const;

export type WorkspacePermission = (typeof WORKSPACE_PERMISSIONS)[keyof typeof WORKSPACE_PERMISSIONS];

export const ALL_WORKSPACE_PERMISSIONS: WorkspacePermission[] = Object.values(WORKSPACE_PERMISSIONS);

/** Default permissions per role — extensible via DB overrides on WorkspaceMember.permissions */
export const WORKSPACE_ROLE_PERMISSIONS: Record<WorkspaceRole, readonly WorkspacePermission[]> = {
  EVENT_OWNER: ALL_WORKSPACE_PERMISSIONS,
  CO_OWNER: [
    WORKSPACE_PERMISSIONS.VIEW_EVENT,
    WORKSPACE_PERMISSIONS.VIEW_PAYMENTS,
    WORKSPACE_PERMISSIONS.MANAGE_PAYMENTS,
    WORKSPACE_PERMISSIONS.MANAGE_GUESTS,
    WORKSPACE_PERMISSIONS.DELETE_GUESTS,
    WORKSPACE_PERMISSIONS.INVITE_COLLABORATORS,
    WORKSPACE_PERMISSIONS.MANAGE_VENDORS,
    WORKSPACE_PERMISSIONS.VIEW_DOCUMENTS,
    WORKSPACE_PERMISSIONS.UPLOAD_DOCUMENTS,
    WORKSPACE_PERMISSIONS.MANAGE_TASKS,
    WORKSPACE_PERMISSIONS.MANAGE_TIMELINE,
    WORKSPACE_PERMISSIONS.MANAGE_NOTES,
  ],
  FAMILY_MEMBER: [
    WORKSPACE_PERMISSIONS.VIEW_EVENT,
    WORKSPACE_PERMISSIONS.VIEW_PAYMENTS,
    WORKSPACE_PERMISSIONS.MANAGE_GUESTS,
    WORKSPACE_PERMISSIONS.VIEW_DOCUMENTS,
    WORKSPACE_PERMISSIONS.UPLOAD_DOCUMENTS,
    WORKSPACE_PERMISSIONS.MANAGE_TASKS,
    WORKSPACE_PERMISSIONS.MANAGE_NOTES,
  ],
  WEDDING_PLANNER: [
    WORKSPACE_PERMISSIONS.VIEW_EVENT,
    WORKSPACE_PERMISSIONS.VIEW_PAYMENTS,
    WORKSPACE_PERMISSIONS.MANAGE_GUESTS,
    WORKSPACE_PERMISSIONS.DELETE_GUESTS,
    WORKSPACE_PERMISSIONS.MANAGE_VENDORS,
    WORKSPACE_PERMISSIONS.VIEW_DOCUMENTS,
    WORKSPACE_PERMISSIONS.UPLOAD_DOCUMENTS,
    WORKSPACE_PERMISSIONS.MANAGE_TASKS,
    WORKSPACE_PERMISSIONS.MANAGE_TIMELINE,
    WORKSPACE_PERMISSIONS.MANAGE_NOTES,
  ],
  VIEWER: [
    WORKSPACE_PERMISSIONS.VIEW_EVENT,
    WORKSPACE_PERMISSIONS.VIEW_PAYMENTS,
    WORKSPACE_PERMISSIONS.VIEW_DOCUMENTS,
  ],
};

export const WORKSPACE_ROLE_LABELS: Record<WorkspaceRole, string> = {
  EVENT_OWNER: 'Event Owner',
  CO_OWNER: 'Co-Owner',
  FAMILY_MEMBER: 'Family Member',
  WEDDING_PLANNER: 'Wedding Planner',
  VIEWER: 'Viewer',
};

export const WORKSPACE_ROLE_DESCRIPTIONS: Record<WorkspaceRole, string> = {
  EVENT_OWNER: 'Full control including settings, permissions, and collaborator management',
  CO_OWNER: 'Bride or groom — manage guests, payments, tasks, and documents',
  FAMILY_MEMBER: 'Add guests, upload documents, and collaborate on tasks',
  WEDDING_PLANNER: 'Professional planner with vendor and timeline access',
  VIEWER: 'Read-only access to event details and documents',
};

export type PermissionOverrides = Partial<Record<WorkspacePermission, boolean>>;

export function resolveRolePermissions(
  role: WorkspaceRole,
  overrides?: PermissionOverrides | null,
): Set<WorkspacePermission> {
  const base = new Set(WORKSPACE_ROLE_PERMISSIONS[role] ?? []);
  if (!overrides) return base;
  for (const perm of ALL_WORKSPACE_PERMISSIONS) {
    if (overrides[perm] === true) base.add(perm);
    if (overrides[perm] === false) base.delete(perm);
  }
  return base;
}

export function hasWorkspacePermission(
  role: WorkspaceRole,
  permission: WorkspacePermission,
  overrides?: PermissionOverrides | null,
): boolean {
  return resolveRolePermissions(role, overrides).has(permission);
}

export function canManageRole(actorRole: WorkspaceRole, targetRole: WorkspaceRole): boolean {
  if (actorRole !== 'EVENT_OWNER') return false;
  if (targetRole === 'EVENT_OWNER') return false;
  return true;
}

/** Roles invitable by EVENT_OWNER */
export const INVITABLE_ROLES: WorkspaceRole[] = [
  'CO_OWNER',
  'FAMILY_MEMBER',
  'WEDDING_PLANNER',
  'VIEWER',
];

/** Bride & groom should use CO_OWNER */
export const BRIDE_GROOM_ROLE: WorkspaceRole = 'CO_OWNER';

export const GUEST_OWNER_TYPES = [
  'BRIDE_SIDE',
  'GROOM_SIDE',
  'BOTH_FAMILIES',
  'VIP',
  'VENDOR',
  'INTERNAL',
] as const;

export type GuestOwnerType = (typeof GUEST_OWNER_TYPES)[number];

export const GUEST_OWNER_LABELS: Record<GuestOwnerType, string> = {
  BRIDE_SIDE: 'Bride Side',
  GROOM_SIDE: 'Groom Side',
  BOTH_FAMILIES: 'Both Families',
  VIP: 'VIP',
  VENDOR: 'Vendor',
  INTERNAL: 'Internal',
};

export function sideToOwnerType(side: string): GuestOwnerType {
  switch (side) {
    case 'BRIDE':
      return 'BRIDE_SIDE';
    case 'GROOM':
      return 'GROOM_SIDE';
    case 'BOTH':
      return 'BOTH_FAMILIES';
    case 'OTHER':
      return 'INTERNAL';
    default:
      return 'BRIDE_SIDE';
  }
}
