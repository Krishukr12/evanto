import { api } from './api';

export type LeadExecutiveAccess = {
  loginUrl: string;
  email: string;
  emailSent: boolean;
  emailStubbed: boolean;
};

export type LeadExecutiveProfile = {
  id: string;
  department?: string | null;
  joiningDate?: string;
  city?: string | null;
  state?: string | null;
  languagesKnown?: string[] | null;
  shiftTiming?: string | null;
  status: string;
  teamId?: string | null;
  managerId?: string | null;
  notes?: string | null;
  isOnline?: boolean;
  team?: { id: string; name: string } | null;
  manager?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
};

export type LeadExecutive = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  avatar?: string | null;
  status: string;
  lastLoginAt?: string | null;
  createdAt: string;
  employee?: {
    id: string;
    employeeCode: string;
    status: string;
  } | null;
  leadExecutiveProfile?: LeadExecutiveProfile | null;
  _count?: {
    conciergeLeadsAssigned?: number;
  };
  performance?: {
    open: number;
    won: number;
    lost: number;
    conversionRate: number;
    revenue: number;
  };
  access?: LeadExecutiveAccess;
};

export type LeadExecutiveCreatePayload = {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  department?: string;
  joiningDate?: string;
  city?: string;
  state?: string;
  languagesKnown?: string[];
  shiftTiming?: string;
  notes?: string;
};

export type LeadExecutiveUpdatePayload = {
  firstName?: string;
  lastName?: string;
  phone?: string;
  department?: string | null;
  joiningDate?: string | null;
  city?: string | null;
  state?: string | null;
  languagesKnown?: string[] | null;
  shiftTiming?: string | null;
  notes?: string | null;
};

export async function fetchLeadExecutives() {
  return api.requestData<LeadExecutive[]>('/admin/lead-executives');
}

export async function createLeadExecutive(payload: LeadExecutiveCreatePayload) {
  return api.requestData<LeadExecutive>('/admin/lead-executives', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateLeadExecutive(id: string, payload: LeadExecutiveUpdatePayload) {
  return api.requestData<LeadExecutive>(`/admin/lead-executives/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function setLeadExecutiveStatus(
  id: string,
  status: 'ACTIVE' | 'SUSPENDED' | 'INACTIVE',
) {
  return api.requestData<LeadExecutive>(`/admin/lead-executives/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function resetLeadExecutivePassword(id: string) {
  return api.requestData<{
    id: string;
    email: string;
    access: LeadExecutiveAccess;
  }>(`/admin/lead-executives/${id}/reset-password`, {
    method: 'POST',
  });
}

export async function deleteLeadExecutive(id: string) {
  return api.requestData<{ id: string; deleted: boolean }>(`/admin/lead-executives/${id}`, {
    method: 'DELETE',
  });
}

export async function fetchLeadExecMe() {
  return api.requestData<LeadExecutive>('/lead-exec/me');
}
