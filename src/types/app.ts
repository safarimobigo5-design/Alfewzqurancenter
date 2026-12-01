export type Lang = 'am' | 'en';

export type StaffRole =
  | 'owner'
  | 'admin'
  | 'finance'
  | 'supervisor'
  | 'operator'
  | 'qa'
  | 'media'
  | 'ustaz';

export type AttendanceCode = '' | 'P' | 'A' | 'NL' | 'L';

export type LinkStatus = 'sent' | 'not_sent';

export type FollowupStatus = 'visited' | 'pending';

export type QaStatus = 'pending' | 'approved' | 'flagged';

export type LifecycleTag =
  | 'active'
  | 'completed_quran'
  | 'completed_qaida'
  | 'dropped_out'
  | 'returned'
  | 'changed_time'
  | 'changed_ustaz'
  | 'transferred_out'
  | 'transferred_in';

export type ReportCategoryKey =
  | 'not_sent_link'
  | 'sent_not_joined'
  | 'visited'
  | 'completed_quran'
  | 'completed_qaida'
  | 'dropped_out'
  | 'returned'
  | 'changed_time'
  | 'changed_ustaz'
  | 'transferred_out'
  | 'transferred_in';

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  branch: string;
  phone: string;
  accessToken?: string;
  isActive: boolean;
  createdAt: string;
  lastActiveAt: string | null;
  studentCount?: number;
  approvedWeeksCount?: number;
  qaFlagCount?: number;
}

export interface StudentRow {
  id: string;
  studentCode: string;
  fullName: string;
  qiraatLevel: string;
  classTime: string;
  ustazName: string;
  supervisorId: string | null;
  supervisorName: string;
  parentPhone: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  // Weekly tracking fields for active weekStart
  weekStart: string;
  weeklyRecordId: string | null;
  linkStatus: LinkStatus;
  day1: AttendanceCode;
  day2: AttendanceCode;
  day3: AttendanceCode;
  day4: AttendanceCode;
  day5: AttendanceCode;
  lifecycleTags: LifecycleTag[];
  followupStatus: FollowupStatus;
  followupReason: string;
  followupNotes: string;
  qaStatus: QaStatus;
  qaNote: string;
  qaReviewedBy: string;
  qaReviewedAt: string | null;
  // Derived flags
  hasUnaddressedNl: boolean;
  hasUnvisitedAbsent: boolean;
}

export interface TransferLog {
  id: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  fromSupervisorId: string | null;
  fromSupervisorName: string;
  toSupervisorId: string | null;
  toSupervisorName: string;
  transferDate: string;
  reason: string;
  weekStart: string;
  recordedBy: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  studentId: string | null;
  studentName: string;
  actorName: string;
  actorRole: string;
  actionType: string;
  summary: string;
  detailsJson: string;
  createdAt: string;
}

export interface CategorizedReportBucket {
  key: ReportCategoryKey;
  items: Array<{
    studentId: string;
    studentCode: string;
    fullName: string;
    qiraatLevel: string;
    classTime: string;
    ustazName: string;
    supervisorId: string | null;
    supervisorName: string;
    weekStart: string;
    linkStatus: LinkStatus;
    days: [AttendanceCode, AttendanceCode, AttendanceCode, AttendanceCode, AttendanceCode];
    lifecycleTags: LifecycleTag[];
    followupStatus: FollowupStatus;
    followupReason: string;
    followupNotes: string;
    qaStatus: QaStatus;
    transferInfo?: {
      fromSupervisorName: string;
      toSupervisorName: string;
      transferDate: string;
      reason: string;
    };
  }>;
}

export interface PayrollRates {
  perPresentDay: number;
  khatmBonus: number;
  qaidaBonus: number;
  returnBonus: number;
  qaPenalty: number;
}

export interface PayrollMemberMetric {
  name: string;
  role: 'ustaz' | 'supervisor';
  studentCount: number;
  verifiedPresentDays: number;
  khatmCount: number;
  qaidaCount: number;
  returnedCount: number;
  qaAlertsCount: number;
  estimatedPay: number;
}

export interface AuthStatus {
  ownerPasscodeConfigured: boolean;
}
