import { api } from './api';

export type SalesExecutiveAccess = {
  loginUrl: string;
  email: string;
  emailSent: boolean;
  emailStubbed: boolean;
};

export type SalesExecutive = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  status: string;
  createdAt: string;
  lastLoginAt?: string | null;
  isOnline?: boolean;
  isCheckedIn?: boolean;
  employee?: {
    id: string;
    employeeCode: string;
    status: string;
    isCheckedIn?: boolean;
  } | null;
  salesExecutiveProfile?: {
    id: string;
    assignedArea?: string | null;
    assignedCity?: string | null;
    status: string;
    joiningDate?: string;
  } | null;
  _count?: {
    onboardedBusinesses?: number;
  };
  access?: SalesExecutiveAccess;
};

export async function fetchSalesExecutives() {
  return api.requestData<SalesExecutive[]>('/admin/sales-executives');
}

export async function createSalesExecutive(payload: {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  assignedArea?: string;
  assignedCity?: string;
}) {
  return api.requestData<SalesExecutive>('/admin/sales-executives', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function setSalesExecutiveStatus(
  id: string,
  status: 'ACTIVE' | 'SUSPENDED' | 'INACTIVE',
) {
  return api.requestData<SalesExecutive>(`/admin/sales-executives/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}
