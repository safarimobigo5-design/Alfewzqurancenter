import type {
  AttendanceCode,
  AuditLogEntry,
  AuthStatus,
  CategorizedReportBucket,
  FollowupStatus,
  LifecycleTag,
  LinkStatus,
  PayrollMemberMetric,
  PayrollRates,
  QaStatus,
  StaffMember,
  StaffRole,
  StudentRow,
  TransferLog,
} from '../types/app';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response fallback
  }

  if (!res.ok) {
    const message =
      typeof data.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new ApiError(res.status, message);
  }

  return data as T;
}

export const api = {
  getAuthStatus(): Promise<AuthStatus> {
    return request('/api/auth/status');
  },

  claimOwnerPasscode(passcode: string): Promise<{ sessionToken: string }> {
    return request('/api/owner/claim', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
  },

  loginOwner(passcode: string): Promise<{ sessionToken: string }> {
    return request('/api/owner/login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
  },

  changeOwnerPasscode(
    token: string,
    currentPasscode: string,
    newPasscode: string,
  ): Promise<{ ok: boolean }> {
    return request(
      '/api/owner/change-passcode',
      {
        method: 'POST',
        body: JSON.stringify({ currentPasscode, newPasscode }),
      },
      token,
    );
  },

  logout(token: string): Promise<{ ok: boolean }> {
    return request('/api/auth/logout', { method: 'POST' }, token);
  },

  enterStaff(
    inviteToken: string,
  ): Promise<{ sessionToken: string; staff: StaffMember }> {
    return request('/api/staff/enter', {
      method: 'POST',
      body: JSON.stringify({ inviteToken }),
    });
  },

  getMe(token: string): Promise<{ role: StaffRole; staff: StaffMember | null }> {
    return request('/api/portal/me', {}, token);
  },

  // Staff / Supervisor Registry
  getStaff(token: string): Promise<{ staff: StaffMember[] }> {
    return request('/api/portal/staff', {}, token);
  },

  createStaff(
    token: string,
    payload: { name: string; role: StaffRole; branch: string; phone: string },
  ): Promise<{ staff: StaffMember }> {
    return request(
      '/api/portal/staff',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },

  updateStaff(
    token: string,
    id: string,
    payload: Partial<{
      name: string;
      role: StaffRole;
      branch: string;
      phone: string;
      isActive: boolean;
    }>,
  ): Promise<{ staff: StaffMember }> {
    return request(
      `/api/portal/staff/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token,
    );
  },

  rotateStaffLink(token: string, id: string): Promise<{ accessToken: string }> {
    return request(
      `/api/portal/staff/${encodeURIComponent(id)}/rotate-link`,
      { method: 'POST' },
      token,
    );
  },

  deleteStaff(token: string, id: string): Promise<{ ok: boolean }> {
    return request(
      `/api/portal/staff/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token,
    );
  },

  // Weekly Attendance & Students
  getAttendance(
    token: string,
    params: {
      weekStart?: string;
      supervisorId?: string;
      qaStatus?: string;
      search?: string;
    } = {},
  ): Promise<{ weekStart: string; rows: StudentRow[] }> {
    const qs = new URLSearchParams();
    if (params.weekStart) qs.set('weekStart', params.weekStart);
    if (params.supervisorId && params.supervisorId !== 'all') {
      qs.set('supervisorId', params.supervisorId);
    }
    if (params.qaStatus && params.qaStatus !== 'all') {
      qs.set('qaStatus', params.qaStatus);
    }
    if (params.search) qs.set('search', params.search);
    const s = qs.toString();
    return request(`/api/portal/attendance${s ? `?${s}` : ''}`, {}, token);
  },

  createStudent(
    token: string,
    payload: {
      fullName: string;
      studentCode?: string;
      qiraatLevel: string;
      classTime: string;
      ustazName: string;
      supervisorId?: string | null;
      parentPhone: string;
      weekStart?: string;
      linkStatus?: LinkStatus;
      day1?: AttendanceCode;
      day2?: AttendanceCode;
      day3?: AttendanceCode;
      day4?: AttendanceCode;
      day5?: AttendanceCode;
      lifecycleTags?: LifecycleTag[];
      followupStatus?: FollowupStatus;
      followupReason?: string;
      followupNotes?: string;
    },
  ): Promise<{ id: string; studentCode: string }> {
    return request(
      '/api/portal/students',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },

  updateStudent(
    token: string,
    studentId: string,
    payload: Partial<{
      fullName: string;
      qiraatLevel: string;
      classTime: string;
      ustazName: string;
      supervisorId: string | null;
      parentPhone: string;
      weekStart: string;
    }>,
  ): Promise<{ ok: boolean }> {
    return request(
      `/api/portal/students/${encodeURIComponent(studentId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token,
    );
  },

  deleteStudent(token: string, studentId: string): Promise<{ ok: boolean }> {
    return request(
      `/api/portal/students/${encodeURIComponent(studentId)}`,
      { method: 'DELETE' },
      token,
    );
  },

  updateWeeklyRecord(
    token: string,
    studentId: string,
    payload: {
      weekStart: string;
      linkStatus?: LinkStatus;
      day1?: AttendanceCode;
      day2?: AttendanceCode;
      day3?: AttendanceCode;
      day4?: AttendanceCode;
      day5?: AttendanceCode;
      lifecycleTags?: LifecycleTag[];
      followupStatus?: FollowupStatus;
      followupReason?: string;
      followupNotes?: string;
      qaStatus?: QaStatus;
      qaNote?: string;
    },
  ): Promise<{ ok: boolean }> {
    return request(
      `/api/portal/weekly/${encodeURIComponent(studentId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token,
    );
  },

  // Transfers / Handovers
  getTransfers(token: string, weekStart?: string): Promise<{ transfers: TransferLog[] }> {
    const qs = weekStart ? `?weekStart=${encodeURIComponent(weekStart)}` : '';
    return request(`/api/portal/transfers${qs}`, {}, token);
  },

  createTransfer(
    token: string,
    payload: {
      studentId: string;
      toSupervisorId: string;
      transferDate: string;
      reason: string;
      weekStart: string;
    },
  ): Promise<{ id: string }> {
    return request(
      '/api/portal/transfers',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },

  // 11-Category Reports
  getCategorizedReports(
    token: string,
    params: {
      period: 'week' | 'month';
      weekStart?: string;
      month?: string;
      supervisorId?: string;
    },
  ): Promise<{
    period: 'week' | 'month';
    weekStart: string;
    month: string;
    categories: CategorizedReportBucket[];
  }> {
    const qs = new URLSearchParams();
    qs.set('period', params.period);
    if (params.weekStart) qs.set('weekStart', params.weekStart);
    if (params.month) qs.set('month', params.month);
    if (params.supervisorId && params.supervisorId !== 'all') {
      qs.set('supervisorId', params.supervisorId);
    }
    return request(`/api/portal/reports/categorized?${qs.toString()}`, {}, token);
  },

  // Audit Logs & Finance Payroll
  getAuditLogs(token: string, limit = 100): Promise<{ logs: AuditLogEntry[] }> {
    return request(`/api/portal/audit-logs?limit=${limit}`, {}, token);
  },

  getPayroll(
    token: string,
    params: { period: 'week' | 'month'; weekStart?: string; month?: string },
  ): Promise<{
    period: 'week' | 'month';
    weekStart: string;
    month: string;
    rates: PayrollRates;
    ustazMetrics: PayrollMemberMetric[];
    supervisorMetrics: PayrollMemberMetric[];
  }> {
    const qs = new URLSearchParams();
    qs.set('period', params.period);
    if (params.weekStart) qs.set('weekStart', params.weekStart);
    if (params.month) qs.set('month', params.month);
    return request(`/api/portal/finance/payroll?${qs.toString()}`, {}, token);
  },

  updatePayrollRates(
    token: string,
    rates: Partial<PayrollRates>,
  ): Promise<{ rates: PayrollRates }> {
    return request(
      '/api/portal/finance/rates',
      { method: 'PUT', body: JSON.stringify(rates) },
      token,
    );
  },

  getBackup(token: string): Promise<Record<string, unknown>> {
    return request('/api/owner/backup', {}, token);
  },

  restoreBackup(
    token: string,
    payload: Record<string, unknown>,
  ): Promise<{
    ok: boolean;
    counts: { staff: number; students: number; weeklyRecords: number; transfers: number };
  }> {
    return request(
      '/api/owner/restore',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },
};
