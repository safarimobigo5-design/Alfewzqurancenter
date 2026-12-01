import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  ClipboardCheck,
  DollarSign,
  LogOut,
  Menu,
  Printer,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  COPY,
  FOLLOWUP_LABELS,
  LIFECYCLE_TAG_LABELS,
  LINK_STATUS_LABELS,
  QA_STATUS_LABELS,
  REPORT_CATEGORY_META,
  ROLE_LABELS,
} from '../i18n/translations';
import { api, ApiError } from '../lib/api';
import { getMondayOfWeek } from '../lib/csv';
import type {
  AttendanceCode,
  AuditLogEntry,
  CategorizedReportBucket,
  FollowupStatus,
  Lang,
  LifecycleTag,
  LinkStatus,
  PayrollMemberMetric,
  PayrollRates,
  QaStatus,
  ReportCategoryKey,
  StaffMember,
  StaffRole,
  StudentRow,
  TransferLog,
} from '../types/app';
import { AttendanceTab } from './AttendanceTab';
import { BrandMark } from './BrandMark';
import { ReportsTab } from './ReportsTab';
import {
  PayrollTab,
  QaAuditTab,
  SettingsTab,
  StaffTab,
  TransfersTab,
} from './TransfersQaPayrollTabs';

type ActiveTab =
  | 'attendance'
  | 'reports'
  | 'transfers'
  | 'qa_audit'
  | 'payroll'
  | 'staff'
  | 'settings';

const ALL_LIFECYCLE_TAGS: LifecycleTag[] = [
  'active',
  'completed_quran',
  'completed_qaida',
  'dropped_out',
  'returned',
  'changed_time',
  'changed_ustaz',
  'transferred_out',
  'transferred_in',
];

interface AlfewzPortalProps {
  sessionToken: string;
  actorRole: StaffRole;
  staffProfile: StaffMember | null;
  lang: Lang;
  onToggleLang: (lang: Lang) => void;
  onLogout: () => void;
  onPreviewStaffLink: (token: string) => void;
}

export function AlfewzPortal({
  sessionToken,
  actorRole,
  staffProfile,
  lang,
  onToggleLang,
  onLogout,
  onPreviewStaffLink,
}: AlfewzPortalProps) {
  const t = COPY[lang];
  const [activeTab, setActiveTab] = useState<ActiveTab>('attendance');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Shared temporal & filter state
  const [weekStart, setWeekStart] = useState<string>(() => getMondayOfWeek());
  const [reportPeriod, setReportPeriod] = useState<'week' | 'month'>('week');
  const [reportMonth, setReportMonth] = useState<string>(() =>
    getMondayOfWeek().slice(0, 7),
  );
  const [supervisorFilter, setSupervisorFilter] = useState<string>('all');
  const [qaFilter, setQaFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>('');

  // Data state
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [attendanceRows, setAttendanceRows] = useState<StudentRow[]>([]);
  const [loadingAttendance, setLoadingAttendance] = useState(true);
  const [categories, setCategories] = useState<CategorizedReportBucket[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [transfers, setTransfers] = useState<TransferLog[]>([]);
  const [loadingTransfers, setLoadingTransfers] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // Payroll state
  const [payrollPeriod, setPayrollPeriod] = useState<'week' | 'month'>('week');
  const [payrollRates, setPayrollRates] = useState<PayrollRates>({
    perPresentDay: 120,
    khatmBonus: 1500,
    qaidaBonus: 600,
    returnBonus: 300,
    qaPenalty: 100,
  });
  const [ustazMetrics, setUstazMetrics] = useState<PayrollMemberMetric[]>([]);
  const [supervisorMetrics, setSupervisorMetrics] = useState<PayrollMemberMetric[]>([]);
  const [loadingPayroll, setLoadingPayroll] = useState(false);

  // Toast
  const [toast, setToast] = useState<string>('');
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? '' : prev)), 3200);
  }, []);

  // Student Add / Edit modal
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRow | null>(null);
  const [stuName, setStuName] = useState('');
  const [stuCode, setStuCode] = useState('');
  const [stuLevel, setStuLevel] = useState('Qaida');
  const [stuTime, setStuTime] = useState('');
  const [stuUstaz, setStuUstaz] = useState('');
  const [stuSupId, setStuSupId] = useState('');
  const [stuPhone, setStuPhone] = useState('');
  const [stuLinkStatus, setStuLinkStatus] = useState<LinkStatus>('not_sent');
  const [stuDays, setStuDays] = useState<[AttendanceCode, AttendanceCode, AttendanceCode, AttendanceCode, AttendanceCode]>(['', '', '', '', '']);
  const [stuTags, setStuTags] = useState<LifecycleTag[]>(['active']);
  const [stuFollowup, setStuFollowup] = useState<FollowupStatus>('pending');
  const [stuReason, setStuReason] = useState('');
  const [stuNotes, setStuNotes] = useState('');
  const [stuError, setStuError] = useState('');
  const [savingStudent, setSavingStudent] = useState(false);

  // Manual Category Entry modal (for Categories 1-9 in ReportsTab)
  const [manualCatKey, setManualCatKey] = useState<ReportCategoryKey | null>(null);
  const [manualCatMode, setManualCatMode] = useState<'existing' | 'new'>('existing');
  const [manualStudentId, setManualStudentId] = useState('');
  const [manualNewName, setManualNewName] = useState('');
  const [manualNewLevel, setManualNewLevel] = useState('Qaida');
  const [manualNewTime, setManualNewTime] = useState('');
  const [manualNewUstaz, setManualNewUstaz] = useState('');
  const [manualLinkStatus, setManualLinkStatus] = useState<LinkStatus>('not_sent');
  const [manualDays, setManualDays] = useState<[AttendanceCode, AttendanceCode, AttendanceCode, AttendanceCode, AttendanceCode]>(['', '', '', '', '']);
  const [manualFollowup, setManualFollowup] = useState<FollowupStatus>('pending');
  const [manualReason, setManualReason] = useState('');
  const [manualNotes, setManualNotes] = useState('');
  const [manualCatError, setManualCatError] = useState('');
  const [savingManualCat, setSavingManualCat] = useState(false);

  // Ziyara & Lifecycle Tags modal
  const [ziyaraRow, setZiyaraRow] = useState<StudentRow | null>(null);
  const [draftTags, setDraftTags] = useState<LifecycleTag[]>(['active']);
  const [draftFollowup, setDraftFollowup] = useState<FollowupStatus>('pending');
  const [draftReason, setDraftReason] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftQaStatus, setDraftQaStatus] = useState<QaStatus>('pending');
  const [draftQaNote, setDraftQaNote] = useState('');
  const [savingZiyara, setSavingZiyara] = useState(false);

  // Transfer Handover modal
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferStudentId, setTransferStudentId] = useState('');
  const [transferToSupId, setTransferToSupId] = useState('');
  const [transferDate, setTransferDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [transferReason, setTransferReason] = useState('');
  const [transferError, setTransferError] = useState('');
  const [savingTransfer, setSavingTransfer] = useState(false);

  // Delete confirm modal
  const [deleteTarget, setDeleteTarget] = useState<StudentRow | null>(null);

  const canSeePayroll =
    actorRole === 'owner' || actorRole === 'admin' || actorRole === 'finance';
  const canManageStaff = actorRole === 'owner' || actorRole === 'admin';
  const canSeeSettings = actorRole === 'owner';
  const canTransfer =
    actorRole === 'owner' ||
    actorRole === 'admin' ||
    actorRole === 'operator' ||
    actorRole === 'supervisor';

  const loadStaff = useCallback(async () => {
    try {
      const res = await api.getStaff(sessionToken);
      setStaffList(res.staff);
    } catch {
      // Non-critical directory fetch
    }
  }, [sessionToken]);

  const loadAttendance = useCallback(async () => {
    setLoadingAttendance(true);
    try {
      const res = await api.getAttendance(sessionToken, {
        weekStart,
        supervisorId: supervisorFilter,
        qaStatus: qaFilter,
        search: search.trim(),
      });
      setAttendanceRows(res.rows);
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message);
    } finally {
      setLoadingAttendance(false);
    }
  }, [sessionToken, weekStart, supervisorFilter, qaFilter, search, showToast]);

  const loadReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      const res = await api.getCategorizedReports(sessionToken, {
        period: reportPeriod,
        weekStart,
        month: reportMonth,
        supervisorId: supervisorFilter,
      });
      setCategories(res.categories);
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message);
    } finally {
      setLoadingReports(false);
    }
  }, [sessionToken, reportPeriod, weekStart, reportMonth, supervisorFilter, showToast]);

  const loadTransfers = useCallback(async () => {
    setLoadingTransfers(true);
    try {
      const res = await api.getTransfers(sessionToken);
      setTransfers(res.transfers);
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message);
    } finally {
      setLoadingTransfers(false);
    }
  }, [sessionToken, showToast]);

  const loadAuditLogs = useCallback(async () => {
    try {
      const res = await api.getAuditLogs(sessionToken, 120);
      setAuditLogs(res.logs);
    } catch {
      // ignore
    }
  }, [sessionToken]);

  const loadPayroll = useCallback(async () => {
    if (!canSeePayroll) return;
    setLoadingPayroll(true);
    try {
      const res = await api.getPayroll(sessionToken, {
        period: payrollPeriod,
        weekStart,
        month: reportMonth,
      });
      setPayrollRates(res.rates);
      setUstazMetrics(res.ustazMetrics);
      setSupervisorMetrics(res.supervisorMetrics);
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message);
    } finally {
      setLoadingPayroll(false);
    }
  }, [canSeePayroll, sessionToken, payrollPeriod, weekStart, reportMonth, showToast]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  useEffect(() => {
    if (activeTab === 'reports') loadReports();
    if (activeTab === 'transfers') loadTransfers();
    if (activeTab === 'qa_audit') loadAuditLogs();
    if (activeTab === 'payroll') loadPayroll();
  }, [activeTab, loadReports, loadTransfers, loadAuditLogs, loadPayroll]);

  useEffect(() => {
    const roleLabel = ROLE_LABELS[lang][actorRole];
    document.title = staffProfile
      ? `${staffProfile.name} (${roleLabel}) — ${t.brandName}`
      : t.brandName;
    return () => {
      document.title = t.brandName;
    };
  }, [staffProfile, actorRole, lang, t.brandName]);

  // Supervisors list for dropdowns
  const supervisorOptions = useMemo(
    () => staffList.filter((s) => s.role === 'supervisor' && s.isActive),
    [staffList],
  );

  // Student Add / Edit handlers
  function openAddStudent() {
    setEditingStudent(null);
    setStuName('');
    setStuCode('');
    setStuLevel('Qaida');
    setStuTime('');
    setStuUstaz('');
    setStuSupId(
      actorRole === 'supervisor' && staffProfile
        ? staffProfile.id
        : supervisorOptions[0]?.id ?? '',
    );
    setStuPhone('');
    setStuLinkStatus('not_sent');
    setStuDays(['', '', '', '', '']);
    setStuTags(['active']);
    setStuFollowup('pending');
    setStuReason('');
    setStuNotes('');
    setStuError('');
    setStudentModalOpen(true);
  }

  function openEditStudent(row: StudentRow) {
    setEditingStudent(row);
    setStuName(row.fullName);
    setStuCode(row.studentCode);
    setStuLevel(row.qiraatLevel);
    setStuTime(row.classTime);
    setStuUstaz(row.ustazName);
    setStuSupId(row.supervisorId ?? '');
    setStuPhone(row.parentPhone);
    setStuError('');
    setStudentModalOpen(true);
  }

  function toggleNewStudentTag(tag: LifecycleTag) {
    setStuTags((prev) => {
      if (prev.includes(tag)) {
        const next = prev.filter((x) => x !== tag);
        return next.length > 0 ? next : (['active'] as LifecycleTag[]);
      }
      const cleaned: LifecycleTag[] =
        tag === 'active' ? ['active'] : prev.filter((x) => x !== 'active');
      return Array.from(new Set<LifecycleTag>([...cleaned, tag]));
    });
  }

  async function handleSaveStudent(e: React.FormEvent) {
    e.preventDefault();
    setStuError('');
    if (!stuName.trim()) return;
    setSavingStudent(true);
    try {
      if (editingStudent) {
        await api.updateStudent(sessionToken, editingStudent.id, {
          fullName: stuName.trim(),
          qiraatLevel: stuLevel.trim(),
          classTime: stuTime.trim(),
          ustazName: stuUstaz.trim(),
          supervisorId: stuSupId || null,
          parentPhone: stuPhone.trim(),
          weekStart,
        });
      } else {
        await api.createStudent(sessionToken, {
          fullName: stuName.trim(),
          studentCode: stuCode.trim() || undefined,
          qiraatLevel: stuLevel.trim(),
          classTime: stuTime.trim(),
          ustazName: stuUstaz.trim(),
          supervisorId: stuSupId || null,
          parentPhone: stuPhone.trim(),
          weekStart,
          linkStatus: stuLinkStatus,
          day1: stuDays[0],
          day2: stuDays[1],
          day3: stuDays[2],
          day4: stuDays[3],
          day5: stuDays[4],
          lifecycleTags: stuTags,
          followupStatus: stuFollowup,
          followupReason: stuReason.trim(),
          followupNotes: stuNotes.trim(),
        });
      }
      setStudentModalOpen(false);
      await loadAttendance();
      if (activeTab === 'reports') loadReports();
      loadStaff();
    } catch (err) {
      setStuError(err instanceof ApiError ? err.message : 'Failed to save student');
    } finally {
      setSavingStudent(false);
    }
  }

  // Inline attendance / link / Ziyara / QA actions
  async function handleQuickToggleLink(row: StudentRow) {
    const nextLink = row.linkStatus === 'sent' ? 'not_sent' : 'sent';
    setAttendanceRows((prev) =>
      prev.map((r) => (r.id === row.id ? { ...r, linkStatus: nextLink } : r)),
    );
    try {
      await api.updateWeeklyRecord(sessionToken, row.id, {
        weekStart,
        linkStatus: nextLink,
      });
      loadAttendance();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message);
      loadAttendance();
    }
  }

  async function handleQuickSelectDay(
    row: StudentRow,
    dayIndex: 1 | 2 | 3 | 4 | 5,
    nextCode: AttendanceCode,
  ) {
    const key = `day${dayIndex}` as 'day1' | 'day2' | 'day3' | 'day4' | 'day5';
    setAttendanceRows((prev) =>
      prev.map((r) => (r.id === row.id ? { ...r, [key]: nextCode } : r)),
    );
    try {
      await api.updateWeeklyRecord(sessionToken, row.id, {
        weekStart,
        [key]: nextCode,
      });
      loadAttendance();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message);
      loadAttendance();
    }
  }

  async function handleQuickToggleZiyara(row: StudentRow) {
    const nextFollowup: FollowupStatus =
      row.followupStatus === 'visited' ? 'pending' : 'visited';
    setAttendanceRows((prev) =>
      prev.map((r) => (r.id === row.id ? { ...r, followupStatus: nextFollowup } : r)),
    );
    try {
      await api.updateWeeklyRecord(sessionToken, row.id, {
        weekStart,
        followupStatus: nextFollowup,
      });
      loadAttendance();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message);
      loadAttendance();
    }
  }

  async function handleQuickQaAction(
    row: StudentRow,
    nextStatus: 'approved' | 'flagged',
  ) {
    try {
      await api.updateWeeklyRecord(sessionToken, row.id, {
        weekStart,
        qaStatus: nextStatus,
      });
      await loadAttendance();
      if (activeTab === 'qa_audit') loadAuditLogs();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message);
    }
  }

  function openManualCategoryEntry(categoryKey: ReportCategoryKey) {
    setManualCatKey(categoryKey);
    setManualCatMode(attendanceRows.length > 0 ? 'existing' : 'new');
    setManualStudentId(attendanceRows[0]?.id ?? '');
    setManualNewName('');
    setManualNewLevel('Qaida');
    setManualNewTime('');
    setManualNewUstaz('');
    setManualLinkStatus(categoryKey === 'not_sent_link' ? 'not_sent' : 'sent');
    setManualDays(
      categoryKey === 'sent_not_joined'
        ? ['A', '', '', '', '']
        : categoryKey === 'not_sent_link'
          ? ['NL', '', '', '', '']
          : ['', '', '', '', ''],
    );
    setManualFollowup(categoryKey === 'visited' ? 'visited' : 'pending');
    setManualReason('');
    setManualNotes('');
    setManualCatError('');
  }

  async function handleSubmitManualCategoryEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!manualCatKey) return;
    setManualCatError('');

    const tagForCat: LifecycleTag | null =
      manualCatKey === 'completed_quran' ||
      manualCatKey === 'completed_qaida' ||
      manualCatKey === 'dropped_out' ||
      manualCatKey === 'returned' ||
      manualCatKey === 'changed_time' ||
      manualCatKey === 'changed_ustaz'
        ? manualCatKey
        : null;

    setSavingManualCat(true);
    try {
      if (manualCatMode === 'existing') {
        const target = attendanceRows.find((r) => r.id === manualStudentId);
        if (!target) {
          setManualCatError(t.selectStudentPrompt);
          setSavingManualCat(false);
          return;
        }
        const nextTags = tagForCat
          ? Array.from(
              new Set<LifecycleTag>([
                ...target.lifecycleTags.filter((x) => x !== 'active'),
                tagForCat,
              ]),
            )
          : target.lifecycleTags;

        await api.updateWeeklyRecord(sessionToken, target.id, {
          weekStart,
          linkStatus: manualLinkStatus,
          day1: manualDays[0],
          day2: manualDays[1],
          day3: manualDays[2],
          day4: manualDays[3],
          day5: manualDays[4],
          lifecycleTags: nextTags,
          followupStatus: manualFollowup,
          followupReason: manualReason.trim() || target.followupReason,
          followupNotes: manualNotes.trim() || target.followupNotes,
        });
      } else {
        if (!manualNewName.trim()) {
          setManualCatError(t.studentNameLabel);
          setSavingManualCat(false);
          return;
        }
        await api.createStudent(sessionToken, {
          fullName: manualNewName.trim(),
          qiraatLevel: manualNewLevel.trim() || 'Qaida',
          classTime: manualNewTime.trim(),
          ustazName: manualNewUstaz.trim(),
          supervisorId:
            actorRole === 'supervisor' && staffProfile
              ? staffProfile.id
              : supervisorOptions[0]?.id ?? null,
          parentPhone: '',
          weekStart,
          linkStatus: manualLinkStatus,
          day1: manualDays[0],
          day2: manualDays[1],
          day3: manualDays[2],
          day4: manualDays[3],
          day5: manualDays[4],
          lifecycleTags: tagForCat ? [tagForCat] : ['active'],
          followupStatus: manualFollowup,
          followupReason: manualReason.trim(),
          followupNotes: manualNotes.trim(),
        });
      }

      setManualCatKey(null);
      showToast(t.saveChanges);
      await Promise.all([loadAttendance(), loadReports()]);
    } catch (err) {
      setManualCatError(err instanceof ApiError ? err.message : 'Failed to save entry');
    } finally {
      setSavingManualCat(false);
    }
  }

  // Ziyara & Lifecycle Tags Modal
  function openZiyaraModal(row: StudentRow) {
    setZiyaraRow(row);
    setDraftTags(row.lifecycleTags.length > 0 ? row.lifecycleTags : ['active']);
    setDraftFollowup(row.followupStatus);
    setDraftReason(row.followupReason);
    setDraftNotes(row.followupNotes);
    setDraftQaStatus(row.qaStatus);
    setDraftQaNote(row.qaNote);
  }

  function toggleTag(tag: LifecycleTag) {
    setDraftTags((prev) => {
      if (prev.includes(tag)) {
        const next = prev.filter((x) => x !== tag);
        return next.length > 0 ? next : (['active'] as LifecycleTag[]);
      }
      const cleaned: LifecycleTag[] =
        tag === 'active' ? ['active'] : prev.filter((x) => x !== 'active');
      return Array.from(new Set<LifecycleTag>([...cleaned, tag]));
    });
  }

  async function handleSaveZiyara(e: React.FormEvent) {
    e.preventDefault();
    if (!ziyaraRow) return;
    setSavingZiyara(true);
    try {
      await api.updateWeeklyRecord(sessionToken, ziyaraRow.id, {
        weekStart,
        lifecycleTags: draftTags,
        followupStatus: draftFollowup,
        followupReason: draftReason.trim(),
        followupNotes: draftNotes.trim(),
        qaStatus: draftQaStatus,
        qaNote: draftQaNote.trim(),
      });
      const targetRow = ziyaraRow;
      setZiyaraRow(null);
      await loadAttendance();
      if (activeTab === 'qa_audit') loadAuditLogs();
      // If user tagged transferred_out and wants to hand over immediately, prompt transfer modal
      if (draftTags.includes('transferred_out') && canTransfer) {
        openTransferModalForRow(targetRow);
      }
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message);
    } finally {
      setSavingZiyara(false);
    }
  }

  // Transfer Handover Modal
  function openTransferModalForRow(row?: StudentRow) {
    const target = row ?? attendanceRows[0] ?? null;
    setTransferStudentId(target?.id ?? '');
    const otherSup = supervisorOptions.find((s) => s.id !== target?.supervisorId);
    setTransferToSupId(otherSup?.id ?? '');
    setTransferDate(new Date().toISOString().slice(0, 10));
    setTransferReason('');
    setTransferError('');
    setTransferModalOpen(true);
  }

  async function handleSubmitTransfer(e: React.FormEvent) {
    e.preventDefault();
    setTransferError('');
    if (!transferStudentId || !transferToSupId) {
      setTransferError('Select student and receiving supervisor.');
      return;
    }
    setSavingTransfer(true);
    try {
      await api.createTransfer(sessionToken, {
        studentId: transferStudentId,
        toSupervisorId: transferToSupId,
        transferDate,
        reason: transferReason.trim(),
        weekStart,
      });
      setTransferModalOpen(false);
      showToast(t.confirmTransferBtn);
      await Promise.all([loadAttendance(), loadTransfers(), loadStaff(), loadAuditLogs()]);
    } catch (err) {
      setTransferError(err instanceof ApiError ? err.message : 'Transfer failed');
    } finally {
      setSavingTransfer(false);
    }
  }

  async function handleConfirmDeleteStudent() {
    if (!deleteTarget) return;
    try {
      await api.deleteStudent(sessionToken, deleteTarget.id);
      setDeleteTarget(null);
      await loadAttendance();
      loadStaff();
    } catch (err) {
      if (err instanceof ApiError) showToast(err.message);
    }
  }

  const navItems: Array<{
    key: ActiveTab;
    label: string;
    icon: typeof ClipboardCheck;
    visible: boolean;
  }> = [
    { key: 'attendance', label: t.navAttendance, icon: ClipboardCheck, visible: true },
    { key: 'reports', label: t.navReports, icon: BarChart3, visible: true },
    { key: 'transfers', label: t.navTransfers, icon: ArrowLeftRight, visible: true },
    { key: 'qa_audit', label: t.navQaAudit, icon: AlertTriangle, visible: true },
    { key: 'payroll', label: t.navPayroll, icon: DollarSign, visible: canSeePayroll },
    { key: 'staff', label: t.navStaff, icon: Users, visible: canManageStaff },
    { key: 'settings', label: t.navSettings, icon: Settings, visible: canSeeSettings },
  ];

  const actorDisplayName = staffProfile ? staffProfile.name : 'Owner';
  const selectedTransferStudent = attendanceRows.find((r) => r.id === transferStudentId);

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-white border-r border-slate-200 shrink-0 no-print">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-3">
          <BrandMark className="w-8 h-8 shrink-0" />
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-slate-900 truncate">
              {t.brandName}
            </div>
            <div className="text-[11px] text-teal-700 font-medium truncate">
              {ROLE_LABELS[lang][actorRole]}
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors text-left ${
                    active
                      ? 'bg-teal-50 text-teal-800 font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="text-xs">
            <div className="font-semibold text-slate-900 truncate">{actorDisplayName}</div>
            <div className="text-slate-500 truncate">
              {ROLE_LABELS[lang][actorRole]}
              {staffProfile?.branch ? ` · ${staffProfile.branch}` : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.logout}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-64 bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="px-4 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BrandMark className="w-7 h-7" />
                <span className="font-display text-sm font-bold text-slate-900">
                  {t.brandName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems
                .filter((item) => item.visible)
                .map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.key);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg text-left ${
                        active
                          ? 'bg-teal-50 text-teal-800 font-semibold'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={onLogout}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.logout}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                {navItems.find((n) => n.key === activeTab)?.label}
              </h1>
              <p className="text-xs text-slate-500 truncate">
                {actorDisplayName} · {ROLE_LABELS[lang][actorRole]}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t.printExport}</span>
            </button>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onToggleLang('am')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                  lang === 'am' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                አማ
              </button>
              <button
                type="button"
                onClick={() => onToggleLang('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                  lang === 'en' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </header>

        {/* Print-only Header */}
        <div className="hidden print-only px-2 py-4 border-b border-slate-300 mb-4">
          <div className="text-lg font-bold text-slate-900">{t.brandName}</div>
          <div className="text-xs text-slate-600">
            {t.portalSubtitle} · {actorDisplayName} ({ROLE_LABELS[lang][actorRole]}) · Week:{' '}
            {weekStart}
          </div>
        </div>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-5">
          {/* Role Welcome & Isolation Notice */}
          {staffProfile && (
            <div className="bg-teal-50/70 border border-teal-200 rounded-xl px-4 py-3 flex items-start gap-3 no-print">
              <ShieldCheck className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-teal-950">
                  {staffProfile.name} · {ROLE_LABELS[lang][actorRole]}
                  {staffProfile.branch ? ` · ${staffProfile.branch}` : ''}
                </p>
                {(actorRole === 'supervisor' || actorRole === 'ustaz') && (
                  <p className="text-xs text-teal-800 mt-0.5">
                    {actorRole === 'supervisor'
                      ? t.supervisorIsolationNotice
                      : t.ustazIsolationNotice}
                  </p>
                )}
              </div>
            </div>
          )}

          {toast && (
            <div className="bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-lg inline-block no-print">
              {toast}
            </div>
          )}

          {activeTab === 'attendance' && (
            <AttendanceTab
              lang={lang}
              actorRole={actorRole}
              weekStart={weekStart}
              onChangeWeek={setWeekStart}
              rows={attendanceRows}
              loading={loadingAttendance}
              supervisors={staffList}
              supervisorFilter={supervisorFilter}
              onChangeSupervisorFilter={setSupervisorFilter}
              qaFilter={qaFilter}
              onChangeQaFilter={setQaFilter}
              search={search}
              onChangeSearch={setSearch}
              onOpenAddStudent={openAddStudent}
              onOpenEditStudent={openEditStudent}
              onOpenZiyaraModal={openZiyaraModal}
              onOpenTransferModal={openTransferModalForRow}
              onDeleteStudent={(row) => setDeleteTarget(row)}
              onQuickToggleLink={handleQuickToggleLink}
              onQuickSelectDay={handleQuickSelectDay}
              onQuickToggleZiyara={handleQuickToggleZiyara}
              onQuickQaAction={handleQuickQaAction}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsTab
              lang={lang}
              actorRole={actorRole}
              period={reportPeriod}
              onChangePeriod={setReportPeriod}
              weekStart={weekStart}
              onChangeWeek={setWeekStart}
              month={reportMonth}
              onChangeMonth={setReportMonth}
              supervisorFilter={supervisorFilter}
              onChangeSupervisorFilter={setSupervisorFilter}
              supervisors={staffList}
              categories={categories}
              loading={loadingReports}
              onOpenManualCategoryEntry={openManualCategoryEntry}
            />
          )}

          {activeTab === 'transfers' && (
            <TransfersTab
              lang={lang}
              transfers={transfers}
              loading={loadingTransfers}
              canTransfer={canTransfer}
              onOpenNewTransfer={() => openTransferModalForRow()}
            />
          )}

          {activeTab === 'qa_audit' && (
            <QaAuditTab
              lang={lang}
              actorRole={actorRole}
              rows={attendanceRows}
              auditLogs={auditLogs}
              onOpenZiyaraModal={openZiyaraModal}
              onQuickQaAction={handleQuickQaAction}
            />
          )}

          {activeTab === 'payroll' && canSeePayroll && (
            <PayrollTab
              lang={lang}
              period={payrollPeriod}
              onChangePeriod={setPayrollPeriod}
              weekStart={weekStart}
              onChangeWeek={setWeekStart}
              month={reportMonth}
              onChangeMonth={setReportMonth}
              rates={payrollRates}
              ustazMetrics={ustazMetrics}
              supervisorMetrics={supervisorMetrics}
              loading={loadingPayroll}
              onSaveRates={async (next) => {
                await api.updatePayrollRates(sessionToken, next);
                showToast(t.saveRatesBtn);
                await loadPayroll();
              }}
            />
          )}

          {activeTab === 'staff' && canManageStaff && (
            <StaffTab
              lang={lang}
              sessionToken={sessionToken}
              staffList={staffList}
              onReload={() => {
                loadStaff();
                loadAttendance();
              }}
              onPreviewStaffLink={onPreviewStaffLink}
              onNotify={showToast}
            />
          )}

          {activeTab === 'settings' && canSeeSettings && (
            <SettingsTab
              lang={lang}
              sessionToken={sessionToken}
              onRestored={() => {
                loadStaff();
                loadAttendance();
                loadTransfers();
                loadAuditLogs();
              }}
            />
          )}
        </main>
      </div>

      {/* Add / Edit Student Modal */}
      {studentModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 no-print">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="font-display text-lg font-bold text-slate-900">
              {editingStudent ? t.editStudent : t.addStudent}
            </h3>
            <form onSubmit={handleSaveStudent} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.studentNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={stuName}
                    onChange={(e) => setStuName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                {!editingStudent && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.studentCodeLabel}
                    </label>
                    <input
                      type="text"
                      value={stuCode}
                      onChange={(e) => setStuCode(e.target.value)}
                      placeholder={t.studentCodePlaceholder}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.qiraatLevelLabel}
                  </label>
                  <input
                    type="text"
                    value={stuLevel}
                    onChange={(e) => setStuLevel(e.target.value)}
                    placeholder="Qaida / Juz Amma / Hifz"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.classTimeLabel}
                  </label>
                  <input
                    type="text"
                    value={stuTime}
                    onChange={(e) => setStuTime(e.target.value)}
                    placeholder="04:00 PM"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.ustazNameLabel}
                  </label>
                  <input
                    type="text"
                    value={stuUstaz}
                    onChange={(e) => setStuUstaz(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.parentPhoneLabel}
                  </label>
                  <input
                    type="text"
                    value={stuPhone}
                    onChange={(e) => setStuPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {actorRole !== 'supervisor' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.supervisorLabel}
                  </label>
                  <select
                    value={stuSupId}
                    onChange={(e) => setStuSupId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="">Unassigned</option>
                    {supervisorOptions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!editingStudent && (
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div className="text-xs font-bold text-teal-800">
                    {t.manualWeeklySectionTitle}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {t.linkStatusLabel}
                      </label>
                      <select
                        value={stuLinkStatus}
                        onChange={(e) => setStuLinkStatus(e.target.value as LinkStatus)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      >
                        <option value="not_sent">{LINK_STATUS_LABELS[lang].not_sent}</option>
                        <option value="sent">{LINK_STATUS_LABELS[lang].sent}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {t.followupStatusLabel}
                      </label>
                      <select
                        value={stuFollowup}
                        onChange={(e) => setStuFollowup(e.target.value as FollowupStatus)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      >
                        <option value="pending">{FOLLOWUP_LABELS[lang].pending}</option>
                        <option value="visited">{FOLLOWUP_LABELS[lang].visited}</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.colDays15}
                    </label>
                    <div className="grid grid-cols-5 gap-2">
                      {([0, 1, 2, 3, 4] as const).map((idx) => (
                        <select
                          key={idx}
                          value={stuDays[idx]}
                          onChange={(e) => {
                            const next = [...stuDays] as typeof stuDays;
                            next[idx] = e.target.value as AttendanceCode;
                            setStuDays(next);
                          }}
                          className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg font-mono-num"
                        >
                          <option value="">D{idx + 1}</option>
                          <option value="P">P</option>
                          <option value="A">A</option>
                          <option value="NL">NL</option>
                          <option value="L">L</option>
                        </select>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      {t.lifecycleTagsLabel}
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {ALL_LIFECYCLE_TAGS.map((tag) => {
                        const checked = stuTags.includes(tag);
                        return (
                          <label
                            key={tag}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                              checked
                                ? 'bg-teal-50 border-teal-600 text-teal-900 font-semibold'
                                : 'bg-white border-slate-200 text-slate-700'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleNewStudentTag(tag)}
                              className="accent-teal-700"
                            />
                            <span>{LIFECYCLE_TAG_LABELS[lang][tag]}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {t.followupReasonLabel}
                      </label>
                      <input
                        type="text"
                        value={stuReason}
                        onChange={(e) => setStuReason(e.target.value)}
                        placeholder={t.followupReasonPlaceholder}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {t.followupNotesLabel}
                      </label>
                      <input
                        type="text"
                        value={stuNotes}
                        onChange={(e) => setStuNotes(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              )}

              {stuError && (
                <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {stuError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStudentModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingStudent}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  {editingStudent ? t.updateStudentBtn : t.saveStudentBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ziyara & Lifecycle Tags Modal */}
      {ziyaraRow && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 no-print">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                {t.editZiyaraTitle}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 font-mono-num">
                {ziyaraRow.fullName} ({ziyaraRow.studentCode}) · Week: {weekStart}
              </p>
            </div>

            <form onSubmit={handleSaveZiyara} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  {t.lifecycleTagsLabel}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ALL_LIFECYCLE_TAGS.map((tag) => {
                    const checked = draftTags.includes(tag);
                    return (
                      <label
                        key={tag}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'bg-teal-50 border-teal-600 text-teal-900 font-semibold'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTag(tag)}
                          className="accent-teal-700"
                        />
                        <span>{LIFECYCLE_TAG_LABELS[lang][tag]}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.followupStatusLabel}
                  </label>
                  <select
                    value={draftFollowup}
                    onChange={(e) => setDraftFollowup(e.target.value as FollowupStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="pending">{FOLLOWUP_LABELS[lang].pending}</option>
                    <option value="visited">{FOLLOWUP_LABELS[lang].visited}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.colQaApproval}
                  </label>
                  <select
                    value={draftQaStatus}
                    onChange={(e) => setDraftQaStatus(e.target.value as QaStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="pending">{QA_STATUS_LABELS[lang].pending}</option>
                    <option value="approved">{QA_STATUS_LABELS[lang].approved}</option>
                    <option value="flagged">{QA_STATUS_LABELS[lang].flagged}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.followupReasonLabel}
                </label>
                <input
                  type="text"
                  value={draftReason}
                  onChange={(e) => setDraftReason(e.target.value)}
                  placeholder={t.followupReasonPlaceholder}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.followupNotesLabel}
                </label>
                <textarea
                  rows={2}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.qaNoteLabel}
                </label>
                <input
                  type="text"
                  value={draftQaNote}
                  onChange={(e) => setDraftQaNote(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setZiyaraRow(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingZiyara}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  {t.saveChanges}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Handover / Transfer Modal */}
      {transferModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 no-print">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-slate-900">
              {t.transferStudent}
            </h3>
            <form onSubmit={handleSubmitTransfer} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.colStudent}
                </label>
                <select
                  value={transferStudentId}
                  onChange={(e) => setTransferStudentId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  <option value="">Select student...</option>
                  {attendanceRows.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.fullName} ({r.studentCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.fromSupervisor}
                </label>
                <div className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700">
                  {selectedTransferStudent?.supervisorName ?? '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.toSupervisor} *
                </label>
                <select
                  required
                  value={transferToSupId}
                  onChange={(e) => setTransferToSupId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  <option value="">Select receiving supervisor...</option>
                  {supervisorOptions
                    .filter((s) => s.id !== selectedTransferStudent?.supervisorId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.transferDate}
                </label>
                <input
                  type="date"
                  required
                  value={transferDate}
                  onChange={(e) => setTransferDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.transferReason}
                </label>
                <textarea
                  rows={2}
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              {transferError && (
                <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {transferError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTransferModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingTransfer}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  {t.confirmTransferBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supervisor Manual Category Entry Modal (Categories 1-9) */}
      {manualCatKey && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 no-print">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                #{REPORT_CATEGORY_META[manualCatKey].number}{' '}
                {lang === 'am'
                  ? REPORT_CATEGORY_META[manualCatKey].am
                  : REPORT_CATEGORY_META[manualCatKey].en}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {t.manualCategoryModalTitle} · Week: {weekStart}
              </p>
            </div>

            <form onSubmit={handleSubmitManualCategoryEntry} className="space-y-4">
              <div className="inline-flex p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setManualCatMode('existing')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                    manualCatMode === 'existing'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  {t.existingStudentChoice}
                </button>
                <button
                  type="button"
                  onClick={() => setManualCatMode('new')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                    manualCatMode === 'new'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  {t.newStudentChoice}
                </button>
              </div>

              {manualCatMode === 'existing' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.colStudent}
                  </label>
                  <select
                    value={manualStudentId}
                    onChange={(e) => setManualStudentId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="">{t.selectStudentPrompt}</option>
                    {attendanceRows.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.fullName} ({r.studentCode})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.studentNameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={manualNewName}
                      onChange={(e) => setManualNewName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={manualNewLevel}
                      onChange={(e) => setManualNewLevel(e.target.value)}
                      placeholder={t.qiraatLevelLabel}
                      className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={manualNewTime}
                      onChange={(e) => setManualNewTime(e.target.value)}
                      placeholder={t.classTimeLabel}
                      className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={manualNewUstaz}
                      onChange={(e) => setManualNewUstaz(e.target.value)}
                      placeholder={t.ustazNameLabel}
                      className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.linkStatusLabel}
                  </label>
                  <select
                    value={manualLinkStatus}
                    onChange={(e) => setManualLinkStatus(e.target.value as LinkStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="not_sent">{LINK_STATUS_LABELS[lang].not_sent}</option>
                    <option value="sent">{LINK_STATUS_LABELS[lang].sent}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.followupStatusLabel}
                  </label>
                  <select
                    value={manualFollowup}
                    onChange={(e) => setManualFollowup(e.target.value as FollowupStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="pending">{FOLLOWUP_LABELS[lang].pending}</option>
                    <option value="visited">{FOLLOWUP_LABELS[lang].visited}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.colDays15}
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {([0, 1, 2, 3, 4] as const).map((idx) => (
                    <select
                      key={idx}
                      value={manualDays[idx]}
                      onChange={(e) => {
                        const next = [...manualDays] as typeof manualDays;
                        next[idx] = e.target.value as AttendanceCode;
                        setManualDays(next);
                      }}
                      className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg font-mono-num"
                    >
                      <option value="">D{idx + 1}</option>
                      <option value="P">P</option>
                      <option value="A">A</option>
                      <option value="NL">NL</option>
                      <option value="L">L</option>
                    </select>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.followupReasonLabel}
                </label>
                <input
                  type="text"
                  value={manualReason}
                  onChange={(e) => setManualReason(e.target.value)}
                  placeholder={t.followupReasonPlaceholder}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.followupNotesLabel}
                </label>
                <textarea
                  rows={2}
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              {manualCatError && (
                <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {manualCatError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setManualCatKey(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingManualCat}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  {t.saveChanges}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Student Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 no-print">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-sm p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900">
              {deleteTarget.fullName} ({deleteTarget.studentCode})
            </h3>
            <p className="text-sm text-slate-600">{t.deleteStudentConfirm}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteStudent}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg"
              >
                {t.confirmDelete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
