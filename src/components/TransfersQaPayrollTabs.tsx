import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  PauseCircle,
  PlayCircle,
  Printer,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import {
  buildInviteMessage,
  buildStaffDirectUrl,
  COPY,
  FOLLOWUP_LABELS,
  ROLE_LABELS,
} from '../i18n/translations';
import { api, ApiError } from '../lib/api';
import { downloadCsv } from '../lib/csv';
import type {
  AuditLogEntry,
  Lang,
  PayrollMemberMetric,
  PayrollRates,
  StaffMember,
  StaffRole,
  StudentRow,
  TransferLog,
} from '../types/app';

export function TransfersTab({
  lang,
  transfers,
  loading,
  canTransfer,
  onOpenNewTransfer,
}: {
  lang: Lang;
  transfers: TransferLog[];
  loading: boolean;
  canTransfer: boolean;
  onOpenNewTransfer: () => void;
}) {
  const t = COPY[lang];

  function handleExport() {
    downloadCsv(
      'alfewz-transfers.csv',
      ['Date', 'Week', 'Student ID', 'Student Name', 'From Supervisor', 'To Supervisor', 'Reason', 'Recorded By'],
      transfers.map((trf) => [
        trf.transferDate,
        trf.weekStart,
        trf.studentCode,
        trf.studentName,
        trf.fromSupervisorName,
        trf.toSupervisorName,
        trf.reason,
        trf.recordedBy,
      ]),
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">{t.transferTitle}</h2>
          <p className="text-sm text-slate-500 mt-0.5">{t.transferDesc}</p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.exportCsv}</span>
          </button>
          {canTransfer && (
            <button
              type="button"
              onClick={onOpenNewTransfer}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{t.transferStudent}</span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">{t.transferDate}</th>
                <th className="py-3 px-3">{t.colStudent}</th>
                <th className="py-3 px-3">{t.fromSupervisor}</th>
                <th className="py-3 px-3">{t.toSupervisor}</th>
                <th className="py-3 px-3">{t.transferReason}</th>
                <th className="py-3 px-3">{t.recordedBy}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Loading...
                  </td>
                </tr>
              ) : transfers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    {t.noTransfersYet}
                  </td>
                </tr>
              ) : (
                transfers.map((trf) => (
                  <tr key={trf.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono-num text-xs text-slate-700">
                      <div>{trf.transferDate}</div>
                      <div className="text-slate-400">W: {trf.weekStart}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900">{trf.studentName}</div>
                      <div className="text-xs text-slate-500 font-mono-num">{trf.studentCode}</div>
                    </td>
                    <td className="py-3 px-3 text-slate-700">{trf.fromSupervisorName}</td>
                    <td className="py-3 px-3 font-medium text-teal-800">{trf.toSupervisorName}</td>
                    <td className="py-3 px-3 text-slate-600">{trf.reason || '—'}</td>
                    <td className="py-3 px-3 text-xs text-slate-500">{trf.recordedBy}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function QaAuditTab({
  lang,
  actorRole,
  rows,
  auditLogs,
  onOpenZiyaraModal,
  onQuickQaAction,
}: {
  lang: Lang;
  actorRole: StaffRole;
  rows: StudentRow[];
  auditLogs: AuditLogEntry[];
  onOpenZiyaraModal: (row: StudentRow) => void;
  onQuickQaAction: (row: StudentRow, nextStatus: 'approved' | 'flagged') => void;
}) {
  const t = COPY[lang];
  const flaggedRows = rows.filter(
    (r) => r.hasUnaddressedNl || r.hasUnvisitedAbsent || r.qaStatus === 'flagged',
  );
  const canQaApprove =
    actorRole === 'owner' ||
    actorRole === 'admin' ||
    actorRole === 'qa' ||
    actorRole === 'supervisor';

  return (
    <div className="space-y-6">
      {/* QA Alerts Queue */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <h2 className="font-display text-base font-bold text-slate-900">
              {t.qaQueueTitle}
            </h2>
          </div>
          <span className="text-sm font-bold text-amber-700 font-mono-num">
            {flaggedRows.length}
          </span>
        </div>

        {flaggedRows.length === 0 ? (
          <div className="px-5 py-8 text-sm text-slate-500 text-center">{t.qaQueueEmpty}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">{t.colStudent}</th>
                  <th className="py-2.5 px-3">{t.colUstazSup}</th>
                  <th className="py-2.5 px-3">Alert</th>
                  <th className="py-2.5 px-3">{t.colZiyara}</th>
                  <th className="py-2.5 px-3 text-right no-print">{t.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {flaggedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{row.fullName}</div>
                      <div className="text-xs text-slate-500 font-mono-num">{row.studentCode}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="text-slate-800">{row.ustazName || '—'}</div>
                      <div className="text-xs text-slate-500">{row.supervisorName}</div>
                    </td>
                    <td className="py-3 px-3 text-xs font-medium text-amber-800 space-y-0.5">
                      {row.hasUnaddressedNl && <div>· {t.badgeUnaddressedNl}</div>}
                      {row.hasUnvisitedAbsent && <div>· {t.badgeUnvisitedA}</div>}
                      {row.qaStatus === 'flagged' && (
                        <div className="text-rose-700">· QA Flagged</div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700">
                      {FOLLOWUP_LABELS[lang][row.followupStatus]}
                      {row.followupReason && (
                        <div className="text-slate-500">{row.followupReason}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right no-print">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenZiyaraModal(row)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
                        >
                          {t.editZiyaraBtn}
                        </button>
                        {canQaApprove && (
                          <button
                            type="button"
                            onClick={() => onQuickQaAction(row, 'approved')}
                            className="px-2.5 py-1 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-md"
                          >
                            {t.approveBtn}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Immutable Audit Log */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="font-display text-base font-bold text-slate-900">{t.auditLogTitle}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{t.auditLogDesc}</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-3">User / Role</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-500">
                    No audit entries yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono-num text-xs text-slate-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-xs">
                      <span className="font-semibold text-slate-900">{log.actorName}</span>{' '}
                      <span className="text-slate-500">· {log.actorRole}</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-xs text-teal-800">
                      {log.actionType}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-700">{log.summary}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function PayrollTab({
  lang,
  period,
  onChangePeriod,
  weekStart,
  onChangeWeek,
  month,
  onChangeMonth,
  rates,
  ustazMetrics,
  supervisorMetrics,
  loading,
  onSaveRates,
}: {
  lang: Lang;
  period: 'week' | 'month';
  onChangePeriod: (p: 'week' | 'month') => void;
  weekStart: string;
  onChangeWeek: (w: string) => void;
  month: string;
  onChangeMonth: (m: string) => void;
  rates: PayrollRates;
  ustazMetrics: PayrollMemberMetric[];
  supervisorMetrics: PayrollMemberMetric[];
  loading: boolean;
  onSaveRates: (next: PayrollRates) => Promise<void>;
}) {
  const t = COPY[lang];
  const [draftRates, setDraftRates] = useState<PayrollRates>(rates);
  const [savingRates, setSavingRates] = useState(false);

  // Sync draft when rates refresh from server
  const [lastRatesJson, setLastRatesJson] = useState(JSON.stringify(rates));
  const currentRatesJson = JSON.stringify(rates);
  if (currentRatesJson !== lastRatesJson) {
    setLastRatesJson(currentRatesJson);
    setDraftRates(rates);
  }

  async function handleRatesSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSavingRates(true);
    try {
      await onSaveRates(draftRates);
    } finally {
      setSavingRates(false);
    }
  }

  function handleExportPayroll() {
    const headers = [
      'Period',
      'Role',
      'Name',
      'Students',
      'Approved Present Days',
      'Khatm',
      'Qaida',
      'Returned',
      'QA Alerts',
      'Estimated Total',
    ];
    const all = [...ustazMetrics, ...supervisorMetrics].map((m) => [
      period === 'week' ? weekStart : month,
      m.role,
      m.name,
      m.studentCount,
      m.verifiedPresentDays,
      m.khatmCount,
      m.qaidaCount,
      m.returnedCount,
      m.qaAlertsCount,
      m.estimatedPay,
    ]);
    downloadCsv(`alfewz-payroll-${period === 'week' ? weekStart : month}.csv`, headers, all);
  }

  const renderTable = (title: string, items: PayrollMemberMetric[]) => (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
        <h3 className="font-display text-base font-bold text-slate-900">{title}</h3>
        <span className="text-xs font-mono-num text-slate-500">{items.length}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[700px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th className="py-2.5 px-4">Name</th>
              <th className="py-2.5 px-3">{t.studentsCountLabel}</th>
              <th className="py-2.5 px-3">{t.colVerifiedDays}</th>
              <th className="py-2.5 px-3">{t.colKhatm}</th>
              <th className="py-2.5 px-3">{t.colQaida}</th>
              <th className="py-2.5 px-3">{t.colReturned}</th>
              <th className="py-2.5 px-3">{t.colQaAlerts}</th>
              <th className="py-2.5 px-4 text-right">{t.colEstimatedPay}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {loading ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-500">
                  Loading...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-500">
                  No records for this period.
                </td>
              </tr>
            ) : (
              items.map((m) => (
                <tr key={`${m.role}-${m.name}`} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-semibold text-slate-900">{m.name}</td>
                  <td className="py-3 px-3 font-mono-num">{m.studentCount}</td>
                  <td className="py-3 px-3 font-mono-num text-emerald-700 font-semibold">
                    {m.verifiedPresentDays}
                  </td>
                  <td className="py-3 px-3 font-mono-num">{m.khatmCount}</td>
                  <td className="py-3 px-3 font-mono-num">{m.qaidaCount}</td>
                  <td className="py-3 px-3 font-mono-num">{m.returnedCount}</td>
                  <td
                    className={`py-3 px-3 font-mono-num ${
                      m.qaAlertsCount > 0 ? 'text-rose-700 font-semibold' : 'text-slate-500'
                    }`}
                  >
                    {m.qaAlertsCount}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-num font-bold text-slate-900">
                    {m.estimatedPay.toLocaleString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">{t.payrollTitle}</h2>
            <p className="text-sm text-slate-500 mt-0.5">{t.payrollDesc}</p>
          </div>
          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleExportPayroll}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t.printExport}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100 no-print">
          <div className="inline-flex p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onChangePeriod('week')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                period === 'week' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {t.weeklyMode}
            </button>
            <button
              type="button"
              onClick={() => onChangePeriod('month')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                period === 'month' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {t.monthlyMode}
            </button>
          </div>
          {period === 'week' ? (
            <input
              type="date"
              value={weekStart}
              onChange={(e) => e.target.value && onChangeWeek(e.target.value)}
              className="px-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg font-mono-num"
            />
          ) : (
            <input
              type="month"
              value={month}
              onChange={(e) => e.target.value && onChangeMonth(e.target.value)}
              className="px-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg font-mono-num"
            />
          )}
        </div>
      </div>

      {/* Commission / Penalty Rate Config */}
      <form
        onSubmit={handleRatesSubmit}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 no-print"
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-sm font-bold text-slate-900">
            {t.ratesSettingsTitle}
          </h3>
          <button
            type="submit"
            disabled={savingRates}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-60"
          >
            {t.saveRatesBtn}
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {t.ratePerPresentDay}
            </label>
            <input
              type="number"
              min={0}
              value={draftRates.perPresentDay}
              onChange={(e) =>
                setDraftRates({ ...draftRates, perPresentDay: Number(e.target.value) || 0 })
              }
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {t.rateKhatmBonus}
            </label>
            <input
              type="number"
              min={0}
              value={draftRates.khatmBonus}
              onChange={(e) =>
                setDraftRates({ ...draftRates, khatmBonus: Number(e.target.value) || 0 })
              }
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {t.rateQaidaBonus}
            </label>
            <input
              type="number"
              min={0}
              value={draftRates.qaidaBonus}
              onChange={(e) =>
                setDraftRates({ ...draftRates, qaidaBonus: Number(e.target.value) || 0 })
              }
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {t.rateReturnBonus}
            </label>
            <input
              type="number"
              min={0}
              value={draftRates.returnBonus}
              onChange={(e) =>
                setDraftRates({ ...draftRates, returnBonus: Number(e.target.value) || 0 })
              }
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {t.rateQaPenalty}
            </label>
            <input
              type="number"
              min={0}
              value={draftRates.qaPenalty}
              onChange={(e) =>
                setDraftRates({ ...draftRates, qaPenalty: Number(e.target.value) || 0 })
              }
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg font-mono-num"
            />
          </div>
        </div>
      </form>

      {renderTable(t.ustazPayrollTitle, ustazMetrics)}
      {renderTable(t.supervisorPayrollTitle, supervisorMetrics)}
    </div>
  );
}

const ASSIGNABLE_ROLES: StaffRole[] = [
  'supervisor',
  'ustaz',
  'qa',
  'operator',
  'finance',
  'media',
  'admin',
];

export function StaffTab({
  lang,
  sessionToken,
  staffList,
  onReload,
  onPreviewStaffLink,
  onNotify,
}: {
  lang: Lang;
  sessionToken: string;
  staffList: StaffMember[];
  onReload: () => void;
  onPreviewStaffLink: (token: string) => void;
  onNotify: (msg: string) => void;
}) {
  const t = COPY[lang];
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [name, setName] = useState('');
  const [role, setRole] = useState<StaffRole>('supervisor');
  const [branch, setBranch] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [freshStaff, setFreshStaff] = useState<StaffMember | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  function openAdd() {
    setEditing(null);
    setName('');
    setRole('supervisor');
    setBranch('');
    setPhone('');
    setError('');
    setShowModal(true);
  }

  function openEdit(member: StaffMember) {
    setEditing(member);
    setName(member.name);
    setRole(member.role);
    setBranch(member.branch);
    setPhone(member.phone);
    setError('');
    setShowModal(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      if (editing) {
        await api.updateStaff(sessionToken, editing.id, {
          name: name.trim(),
          role,
          branch: branch.trim(),
          phone: phone.trim(),
        });
      } else {
        const res = await api.createStaff(sessionToken, {
          name: name.trim(),
          role,
          branch: branch.trim(),
          phone: phone.trim(),
        });
        setFreshStaff(res.staff);
      }
      setShowModal(false);
      onReload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save staff member');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopy(text: string, label: string, id: string) {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    onNotify(label);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  }

  async function handleToggleActive(member: StaffMember) {
    await api.updateStaff(sessionToken, member.id, { isActive: !member.isActive });
    onReload();
  }

  async function handleRotateLink(member: StaffMember) {
    const res = await api.rotateStaffLink(sessionToken, member.id);
    onNotify(t.inviteCopied);
    await navigator.clipboard
      .writeText(buildInviteMessage(member.name, member.role, res.accessToken, lang))
      .catch(() => {});
    if (freshStaff?.id === member.id) {
      setFreshStaff({ ...freshStaff, accessToken: res.accessToken });
    }
    onReload();
  }

  async function handleDelete(id: string) {
    await api.deleteStaff(sessionToken, id);
    setConfirmDeleteId(null);
    if (freshStaff?.id === id) setFreshStaff(null);
    onReload();
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            {t.staffRegistryTitle}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">{t.staffRegistryDesc}</p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
        >
          <UserPlus className="w-4 h-4" />
          <span>{t.addStaffBtn}</span>
        </button>
      </div>

      {freshStaff && freshStaff.accessToken && (
        <div className="bg-teal-50 border border-teal-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-sm font-bold text-teal-900">
              {freshStaff.name} ({ROLE_LABELS[lang][freshStaff.role]})
            </div>
            <div className="text-xs font-mono-num text-teal-800 break-all mt-1">
              {buildStaffDirectUrl(freshStaff.accessToken)}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  buildInviteMessage(freshStaff.name, freshStaff.role, freshStaff.accessToken!, lang),
                  t.inviteCopied,
                  `fresh-msg`,
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              {copiedId === 'fresh-msg' ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{t.copyInvite}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  buildStaffDirectUrl(freshStaff.accessToken!),
                  t.linkCopied,
                  `fresh-link`,
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-900 bg-white border border-teal-300 hover:bg-teal-100 rounded-lg"
            >
              <span>{t.copyLink}</span>
            </button>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">{t.staffNameLabel.replace(' *', '')}</th>
                <th className="py-3 px-3">{t.staffRoleLabel}</th>
                <th className="py-3 px-3">{t.staffBranchLabel}</th>
                <th className="py-3 px-3">{t.studentsCountLabel}</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">{t.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {staffList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No staff registered yet.
                  </td>
                </tr>
              ) : (
                staffList.map((member) => {
                  const token = member.accessToken;
                  const directUrl = token ? buildStaffDirectUrl(token) : '';
                  return (
                    <tr key={member.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{member.name}</div>
                        <div className="text-xs text-slate-500 font-mono-num">
                          {member.phone || '—'} ·{' '}
                          {member.lastActiveAt
                            ? new Date(member.lastActiveAt).toLocaleDateString()
                            : t.neverActive}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs font-medium text-slate-800">
                        {ROLE_LABELS[lang][member.role]}
                      </td>
                      <td className="py-3 px-3 text-slate-600 text-xs">
                        {member.branch || '—'}
                      </td>
                      <td className="py-3 px-3 font-mono-num text-slate-800">
                        {member.studentCount ?? 0}
                      </td>
                      <td className="py-3 px-3 text-xs font-semibold">
                        <span
                          className={member.isActive ? 'text-emerald-700' : 'text-rose-700'}
                        >
                          {member.isActive ? t.active : t.paused}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {token && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(
                                    buildInviteMessage(member.name, member.role, token, lang),
                                    t.inviteCopied,
                                    `inv-${member.id}`,
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-md"
                              >
                                {copiedId === `inv-${member.id}` ? (
                                  <Check className="w-3 h-3" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>{t.copyInvite}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(directUrl, t.linkCopied, `copy-${member.id}`)
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
                              >
                                {copiedId === `copy-${member.id}` && (
                                  <Check className="w-3 h-3 text-emerald-700" />
                                )}
                                <span>{t.copyLink}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onPreviewStaffLink(token)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
                                title={t.openLink}
                              >
                                <ExternalLink className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRotateLink(member)}
                                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                                title={t.rotateLink}
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(member)}
                            className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                          >
                            {t.edit}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(member)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                            title={member.isActive ? t.pauseAccess : t.resumeAccess}
                          >
                            {member.isActive ? (
                              <PauseCircle className="w-4 h-4" />
                            ) : (
                              <PlayCircle className="w-4 h-4 text-emerald-700" />
                            )}
                          </button>
                          {confirmDeleteId === member.id ? (
                            <button
                              type="button"
                              onClick={() => handleDelete(member.id)}
                              className="px-2 py-1 text-xs font-semibold text-white bg-rose-600 rounded-md"
                            >
                              {t.confirmDelete}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(member.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-md"
                              title={t.delete}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-slate-900">
              {editing ? t.editStaffTitle : t.addStaffBtn}
            </h3>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.staffNameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.staffRoleLabel}
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as StaffRole)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  {ASSIGNABLE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[lang][r]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.staffBranchLabel}
                  </label>
                  <input
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.staffPhoneLabel}
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              {error && (
                <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {error}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  {editing ? t.saveChanges : t.saveStaffAndLink}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function SettingsTab({
  lang,
  sessionToken,
  onRestored,
}: {
  lang: Lang;
  sessionToken: string;
  onRestored: () => void;
}) {
  const t = COPY[lang];
  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [backupMsg, setBackupMsg] = useState('');
  const [backupErr, setBackupErr] = useState('');
  const [busyBackup, setBusyBackup] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await api.changeOwnerPasscode(sessionToken, currentPasscode, newPasscode);
      setMsg(t.passcodeUpdated);
      setCurrentPasscode('');
      setNewPasscode('');
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : 'Update failed');
    }
  }

  async function handleDownloadBackup() {
    setBackupMsg('');
    setBackupErr('');
    setBusyBackup(true);
    try {
      const data = await api.getBackup(sessionToken);
      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `alfewz-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      setBackupErr(error instanceof ApiError ? error.message : 'Backup failed');
    } finally {
      setBusyBackup(false);
    }
  }

  async function handleRestoreFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupMsg('');
    setBackupErr('');
    setBusyBackup(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const res = await api.restoreBackup(sessionToken, parsed);
      setBackupMsg(
        `${t.backupRestoredMsg} (${res.counts.staff} staff · ${res.counts.students} students)`,
      );
      onRestored();
    } catch (error) {
      setBackupErr(
        error instanceof ApiError
          ? error.message
          : 'Invalid JSON backup file.',
      );
    } finally {
      setBusyBackup(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <KeyRound className="w-5 h-5 text-teal-700" />
          <h3 className="font-display text-base font-bold text-slate-900">
            {t.changePasscodeTitle}
          </h3>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {t.currentPasscode}
            </label>
            <input
              type="password"
              required
              value={currentPasscode}
              onChange={(e) => setCurrentPasscode(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {t.newPasscode}
            </label>
            <input
              type="password"
              required
              minLength={4}
              value={newPasscode}
              onChange={(e) => setNewPasscode(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          {msg && (
            <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              {msg}
            </div>
          )}
          {err && (
            <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {err}
            </div>
          )}
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
          >
            {t.updatePasscodeBtn}
          </button>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Download className="w-5 h-5 text-teal-700" />
          <h3 className="font-display text-base font-bold text-slate-900">
            {t.backupTitle}
          </h3>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">{t.backupDesc}</p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busyBackup}
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.downloadBackupBtn}</span>
          </button>
          <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>{t.restoreBackupBtn}</span>
            <input
              type="file"
              accept="application/json,.json"
              disabled={busyBackup}
              onChange={handleRestoreFile}
              className="hidden"
            />
          </label>
        </div>
        {backupMsg && (
          <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            {backupMsg}
          </div>
        )}
        {backupErr && (
          <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            {backupErr}
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-teal-700" />
          <h3 className="font-display text-base font-bold text-slate-900">
            {t.isolationSummaryTitle}
          </h3>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">{t.isolationSummaryDesc}</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
        <h3 className="font-display text-base font-bold text-slate-900">
          {t.freeHostingTitle}
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          {t.freeHostingStep1}
        </p>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          {t.freeHostingStep2}
        </p>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          {t.freeHostingStep3}
        </p>
      </div>
    </div>
  );
}
