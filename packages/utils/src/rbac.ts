import { UserRole, ROLE_PERMISSIONS, type Permission } from '@venue-manager/types';

export type { Permission };

export function permissionsFor(role: UserRole | string): Permission[] {
  return ROLE_PERMISSIONS[role as UserRole] ?? [];
}

export function can(role: UserRole | string | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return permissionsFor(role).includes(permission);
}

export function canAny(
  role: UserRole | string | null | undefined,
  permissions: Permission[],
): boolean {
  if (!role || permissions.length === 0) return false;
  const granted = permissionsFor(role);
  return permissions.some((p) => granted.includes(p));
}

export function canAll(
  role: UserRole | string | null | undefined,
  permissions: Permission[],
): boolean {
  if (!role || permissions.length === 0) return false;
  const granted = permissionsFor(role);
  return permissions.every((p) => granted.includes(p));
}

export function hasRole(
  role: UserRole | string | null | undefined,
  ...allowed: Array<UserRole | string>
): boolean {
  if (!role) return false;
  return allowed.includes(role);
}

export function isCustomer(role: UserRole | string | null | undefined) {
  return hasRole(role, UserRole.CUSTOMER);
}

export function isVenueStaff(role: UserRole | string | null | undefined) {
  return hasRole(role, UserRole.VENUE_OWNER, UserRole.VENDOR);
}

export function isPlatformStaff(role: UserRole | string | null | undefined) {
  return hasRole(
    role,
    UserRole.SUPER_ADMIN,
    UserRole.SALES_EXECUTIVE,
    UserRole.LEAD_EXECUTIVE,
  );
}

export function isSuperAdmin(role: UserRole | string | null | undefined) {
  return hasRole(role, UserRole.SUPER_ADMIN);
}

export function isSalesExecutive(role: UserRole | string | null | undefined) {
  return hasRole(role, UserRole.SALES_EXECUTIVE);
}

export function isLeadExecutive(role: UserRole | string | null | undefined) {
  return hasRole(role, UserRole.LEAD_EXECUTIVE);
}

/** Home path after login for each portal role. */
export function homePathForRole(role: UserRole | string): string {
  switch (role) {
    case UserRole.SALES_EXECUTIVE:
      return '/sales';
    case UserRole.LEAD_EXECUTIVE:
      return '/lead-portal';
    case UserRole.SUPER_ADMIN:
      return '/';
    default:
      return '/';
  }
}

/**
 * Continuous path gate for Super Admin app.
 * Sales executives: onboarding portal only (`/sales/*`).
 * Lead executives: concierge portal only (`/lead-portal/*`).
 * Super admins: platform admin (neither staff portal).
 * Shared auth paths (`/login`, `/change-password`) are handled by the router.
 */
export function roleAllowsSuperAdminPath(role: UserRole | string, pathname: string): boolean {
  const isSalesPath = pathname === '/sales' || pathname.startsWith('/sales/');
  const isLeadPortalPath =
    pathname === '/lead-portal' || pathname.startsWith('/lead-portal/');
  const isChangePassword = pathname === '/change-password';

  if (isSalesExecutive(role)) {
    return isSalesPath || isChangePassword;
  }
  if (isLeadExecutive(role)) {
    return isLeadPortalPath || isChangePassword;
  }
  if (isSuperAdmin(role)) {
    return !isSalesPath && !isLeadPortalPath;
  }
  return false;
}
