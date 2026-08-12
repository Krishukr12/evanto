import { api, getSession } from './api';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1';

export type EmployeeUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  avatar?: string | null;
  role: string;
  status: string;
  lastLoginAt?: string | null;
  mustChangePassword?: boolean;
  createdAt: string;
  salesExecutiveProfile?: {
    assignedArea?: string | null;
    assignedCity?: string | null;
    joiningDate?: string;
  } | null;
  leadExecutiveProfile?: {
    department?: string | null;
    city?: string | null;
    state?: string | null;
    joiningDate?: string;
    shiftTiming?: string | null;
  } | null;
  _count?: {
    onboardedBusinesses?: number;
    conciergeLeadsAssigned?: number;
  };
};

export type EmployeeRow = {
  id: string;
  userId: string;
  employeeCode: string;
  role: 'SALES_EXECUTIVE' | 'LEAD_EXECUTIVE' | string;
  joiningDate: string;
  status: string;
  createdAt: string;
  isCheckedIn: boolean;
  openSession?: {
    id: string;
    checkInAt: string;
  } | null;
  user: EmployeeUser;
};

export type EmployeeListFilters = {
  q?: string;
  role?: string;
  status?: string;
  attendance?: string;
  joiningFrom?: string;
  joiningTo?: string;
};

function toQuery(filters: Record<string, string | undefined>) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) {
    if (v && v !== 'ALL') params.set(k, v);
  }
  const s = params.toString();
  return s ? `?${s}` : '';
}

export async function fetchEmployees(filters: EmployeeListFilters = {}) {
  return api.requestData<EmployeeRow[]>(`/admin/employees${toQuery(filters)}`);
}

export async function fetchEmployee(id: string) {
  return api.requestData<EmployeeRow>(`/admin/employees/${id}`);
}

export async function createUnifiedEmployee(
  payload:
    | {
        role: 'SALES_EXECUTIVE';
        email: string;
        firstName: string;
        lastName: string;
        phone: string;
        assignedCity?: string;
        assignedArea?: string;
      }
    | {
        role: 'LEAD_EXECUTIVE';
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
      },
) {
  return api.requestData(`/admin/employees`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function setEmployeeStatus(
  id: string,
  status: 'ACTIVE' | 'SUSPENDED' | 'INACTIVE',
) {
  return api.requestData<EmployeeRow>(`/admin/employees/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function resetEmployeePassword(id: string) {
  return api.requestData<{
    id: string;
    email: string;
    access: {
      loginUrl: string;
      email: string;
      emailSent: boolean;
      emailStubbed: boolean;
    };
  }>(`/admin/employees/${id}/reset-password`, { method: 'POST' });
}

export async function deleteEmployee(id: string) {
  return api.requestData<{ id: string; deleted: boolean; employeeCode: string }>(
    `/admin/employees/${id}`,
    { method: 'DELETE' },
  );
}

export async function fetchEmployeePerformance(id: string, days = 30) {
  return api.requestData<{
    role: string;
    employee?: {
      id: string;
      employeeCode: string;
      joiningDate: string;
      status: string;
    };
    report?: {
      attendancePercent: number;
      daysPresent: number;
      daysAbsent: number;
      averageLoginTime: string | null;
      averageLogoutTime: string | null;
      totalWorkingHours: number;
      lastLogin: string | null;
      lastActivity: string | null;
      lastActivityAction: string | null;
    };
    sales: {
      venuesAssigned?: number;
      venuesContacted?: number;
      venuesOnboarded?: number;
      pendingOnboarding?: number;
      rejectedVenues?: number;
      onboarded: number;
      pending: number;
      approved: number;
      rejected: number;
    } | null;
    concierge: {
      assignedLeads?: number;
      contactedLeads?: number;
      activeLeads?: number;
      bookingsConfirmed?: number;
      lostLeads?: number;
      conversionRate: number;
      revenueGenerated?: number;
      open: number;
      won: number;
      lost: number;
      revenue: number;
    } | null;
  }>(`/admin/employees/${id}/performance?days=${days}`);
}

export async function fetchEmployeeAttendance(
  id: string,
  range: { from?: string; to?: string } = {},
) {
  return api.requestData<{
    employeeId: string;
    employeeCode: string;
    sessions: Array<{
      id: string;
      checkInAt: string;
      checkOutAt?: string | null;
      durationMs: number;
      isOpen: boolean;
    }>;
    totalDurationMs: number;
    totalHours: number;
  }>(`/admin/employees/${id}/attendance${toQuery(range)}`);
}

export async function fetchEmployeeActivities(id: string) {
  return api.requestData<
    Array<{
      id: string;
      action: string;
      meta?: unknown;
      createdAt: string;
      actor?: { id: string; firstName: string; lastName: string; email: string } | null;
    }>
  >(`/admin/employees/${id}/activities`);
}

export async function fetchEmployeeLoginHistory(id: string) {
  return api.requestData<
    Array<{
      id: string;
      ipAddress?: string | null;
      userAgent?: string | null;
      browser?: string | null;
      os?: string | null;
      device?: string | null;
      success: boolean;
      logoutAt?: string | null;
      createdAt: string;
    }>
  >(`/admin/employees/${id}/login-history`);
}

export type AttendanceDayStatus = 'PRESENT' | 'PARTIAL' | 'ABSENT';

export async function fetchAttendanceDashboard(range: { from?: string; to?: string } = {}) {
  return api.requestData<{
    periodFrom: string;
    periodTo: string;
    periodDays: number;
    today?: {
      present: number;
      partial?: number;
      short?: number;
      absent: number;
      checkedIn: number;
      checkedOut: number;
      currentlyWorking: number;
      lateCheckIn: number;
    };
    rules?: { presentHours: number; partialHours: number; note: string };
    totals: {
      employees: number;
      checkedInNow: number;
      checkedOutNow: number;
      presentToday?: number;
      partialToday?: number;
      absentToday?: number;
    };
    rows: Array<{
      id: string;
      employeeCode: string;
      role: string;
      status: string;
      isCheckedIn: boolean;
      presentToday?: boolean;
      partialToday?: boolean;
      todayHours?: number;
      todayStatus?: AttendanceDayStatus | null;
      hoursWorked: number;
      daysPresent: number;
      daysAbsent?: number;
      attendancePercent: number;
      user: {
        id: string;
        firstName: string;
        lastName: string;
        email: string;
        phone?: string | null;
        role: string;
        status: string;
      };
    }>;
  }>(`/admin/employees/attendance${toQuery(range)}`);
}

async function downloadCsv(path: string, filename: string) {
  const token = getSession()?.accessToken;
  const res = await fetch(`${API_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error?.message || body?.message || 'Export failed');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportEmployeesCsv(filters: EmployeeListFilters = {}) {
  return downloadCsv(`/admin/employees/export${toQuery(filters)}`, 'employees.csv');
}

export function exportAttendanceCsv(range: { from?: string; to?: string } = {}) {
  return downloadCsv(`/admin/employees/attendance/export${toQuery(range)}`, 'attendance.csv');
}

export type MonthlyAttendanceDay = {
  date: string;
  present: boolean;
  partial?: boolean;
  status: AttendanceDayStatus;
  firstIn: string | null;
  lastOut: string | null;
  hours: number;
  sessions: number;
};

export type MonthlyAttendanceRow = {
  id: string;
  employeeCode: string;
  role: string;
  status: string;
  daysPresent: number;
  daysPartial: number;
  daysAbsent: number;
  workingDays: number;
  totalHours: number;
  attendancePercent: number;
  days: MonthlyAttendanceDay[];
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    role: string;
    status: string;
  };
};

export async function fetchMonthlyAttendance(month: string) {
  return api.requestData<{
    month: string;
    daysInMonth: number;
    dayKeys: string[];
    workingDays: number;
    rules?: { presentHours: number; partialHours: number; note: string };
    totals: {
      employees: number;
      avgAttendancePercent: number;
      totalHours: number;
    };
    rows: MonthlyAttendanceRow[];
  }>(`/admin/employees/attendance/monthly${toQuery({ month })}`);
}

export function exportMonthlyAttendanceCsv(month: string) {
  return downloadCsv(
    `/admin/employees/attendance/monthly/export${toQuery({ month })}`,
    `attendance-${month}.csv`,
  );
}

export function downloadMonthlyAttendanceTemplate(month?: string) {
  return downloadCsv(
    `/admin/employees/attendance/monthly/template${toQuery({ month })}`,
    'attendance-import-template.csv',
  );
}

export async function importMonthlyAttendance(csv: string, replaceExisting = true) {
  return api.requestData<{
    created: number;
    deleted: number;
    rowsParsed: number;
    errors: string[];
    employeeCount: number;
  }>('/admin/employees/attendance/monthly/import', {
    method: 'POST',
    body: JSON.stringify({ csv, replaceExisting }),
  });
}

export function exportLoginHistoryCsv(employeeId: string) {
  return downloadCsv(
    `/admin/employees/${employeeId}/login-history/export`,
    `login-history-${employeeId}.csv`,
  );
}

/** Portal self-service attendance */
export async function fetchMyAttendanceStatus() {
  return api.requestData<{
    employeeId: string;
    employeeCode: string;
    isCheckedIn: boolean;
    openSession?: { id: string; checkInAt: string } | null;
    todayHours?: number;
    dayStatus?: AttendanceDayStatus | null;
    dayRules?: { presentHours: number; partialHours: number };
    punchCountToday?: number;
  }>('/employee/attendance/status');
}

export async function checkInAttendance() {
  return api.requestData('/employee/attendance/check-in', { method: 'POST' });
}

export async function checkOutAttendance() {
  return api.requestData('/employee/attendance/check-out', { method: 'POST' });
}

export async function fetchMyAttendanceHistory(range: { from?: string; to?: string } = {}) {
  return api.requestData<{
    employeeCode: string;
    sessions: Array<{
      id: string;
      checkInAt: string;
      checkOutAt?: string | null;
      durationMs: number;
      isOpen: boolean;
    }>;
    totalHours: number;
  }>(`/employee/attendance/history${toQuery(range)}`);
}
