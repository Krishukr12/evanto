import { describe, expect, it } from 'vitest';
import { roleAllowsSuperAdminPath, homePathForRole } from '@venue-manager/utils';

describe('roleAllowsSuperAdminPath — Lead Executive / Concierge gates', () => {
  it('allows Super Admin platform concierge paths and blocks lead-portal', () => {
    expect(roleAllowsSuperAdminPath('SUPER_ADMIN', '/')).toBe(true);
    expect(roleAllowsSuperAdminPath('SUPER_ADMIN', '/concierge-leads')).toBe(true);
    expect(roleAllowsSuperAdminPath('SUPER_ADMIN', '/concierge-leads/abc')).toBe(true);
    expect(roleAllowsSuperAdminPath('SUPER_ADMIN', '/concierge-analytics')).toBe(true);
    expect(roleAllowsSuperAdminPath('SUPER_ADMIN', '/lead-executives')).toBe(true);
    expect(roleAllowsSuperAdminPath('SUPER_ADMIN', '/lead-portal')).toBe(false);
    expect(roleAllowsSuperAdminPath('SUPER_ADMIN', '/lead-portal/leads')).toBe(false);
    expect(roleAllowsSuperAdminPath('SUPER_ADMIN', '/sales')).toBe(false);
  });

  it('allows Lead Executive only lead-portal (+ change-password)', () => {
    expect(roleAllowsSuperAdminPath('LEAD_EXECUTIVE', '/lead-portal')).toBe(true);
    expect(roleAllowsSuperAdminPath('LEAD_EXECUTIVE', '/lead-portal/leads')).toBe(true);
    expect(roleAllowsSuperAdminPath('LEAD_EXECUTIVE', '/lead-portal/leads/x')).toBe(true);
    expect(roleAllowsSuperAdminPath('LEAD_EXECUTIVE', '/lead-portal/analytics')).toBe(true);
    expect(roleAllowsSuperAdminPath('LEAD_EXECUTIVE', '/change-password')).toBe(true);
    expect(roleAllowsSuperAdminPath('LEAD_EXECUTIVE', '/')).toBe(false);
    expect(roleAllowsSuperAdminPath('LEAD_EXECUTIVE', '/concierge-leads')).toBe(false);
    expect(roleAllowsSuperAdminPath('LEAD_EXECUTIVE', '/concierge-analytics')).toBe(false);
    expect(roleAllowsSuperAdminPath('LEAD_EXECUTIVE', '/sales')).toBe(false);
  });

  it('keeps Sales Executive on /sales only', () => {
    expect(roleAllowsSuperAdminPath('SALES_EXECUTIVE', '/sales')).toBe(true);
    expect(roleAllowsSuperAdminPath('SALES_EXECUTIVE', '/sales/drafts')).toBe(true);
    expect(roleAllowsSuperAdminPath('SALES_EXECUTIVE', '/lead-portal')).toBe(false);
    expect(roleAllowsSuperAdminPath('SALES_EXECUTIVE', '/concierge-leads')).toBe(false);
  });

  it('homes each role correctly', () => {
    expect(homePathForRole('SUPER_ADMIN')).toBe('/');
    expect(homePathForRole('LEAD_EXECUTIVE')).toBe('/lead-portal');
    expect(homePathForRole('SALES_EXECUTIVE')).toBe('/sales');
  });
});
