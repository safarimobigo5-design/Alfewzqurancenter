import {
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Link2,
  MessageSquare,
  Plus,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
import {
  ATTENDANCE_CODE_DESC,
  COPY,
  FOLLOWUP_LABELS,
  LIFECYCLE_TAG_LABELS,
  LINK_STATUS_LABELS,
  QA_STATUS_LABELS,
} from '../i18n/translations';
import { downloadCsv, shiftWeek } from '../lib/csv';
import type {
  AttendanceCode,
  Lang,
  StaffMember,
  StaffRole,
  StudentRow,
} from '../types/app';

interface AttendanceTabProps {
  lang: Lang;
  actorRole: StaffRole;
  weekStart: string;
  onChangeWeek: (nextWeek: string) => void;
  rows: StudentRow[];
  loading: boolean;
  supervisors: StaffMember[];
  supervisorFilter: string;
  onChangeSupervisorFilter: (val: string) => void;
  qaFilter: string;
  onChangeQaFilter: (val: string) => void;
  search: string;
  onChangeSearch: (val: string) => void;
  onOpenAddStudent: () => void;
  onOpenEditStudent: (row: StudentRow) => void;
  onOpenZiyaraModal: (row: StudentRow) => void;
  onOpenTransferModal: (row: StudentRow) => void;
  onDeleteStudent: (row: StudentRow) => void;
  onQuickToggleLink: (row: StudentRow) => void;
  onQuickSelectDay: (row: StudentRow, dayIndex: 1 | 2 | 3 | 4 | 5, code: AttendanceCode) => void;
  onQuickToggleZiyara: (row: StudentRow) => void;
  onQuickQaAction: (row: StudentRow, nextStatus: 'approved' | 'flagged') => void;
}

const DAY_CYCLE: AttendanceCode[] = ['', 'P', 'A', 'NL', 'L'];

export function nextAttendanceCode(current: AttendanceCode): AttendanceCode {
  const idx = DAY_CYCLE.indexOf(current);
  return DAY_CYCLE[(idx + 1) % DAY_CYCLE.length];
}

function dayButtonStyle(code: AttendanceCode): string {
  switch (code) {
    case 'P':
      return 'bg-emerald-50 text-emerald-800 border-emerald-300 font-semibold';
    case 'A':
      return 'bg-rose-50 text-rose-800 border-rose-300 font-semibold';
    case 'NL':
      return 'bg-amber-50 text-amber-800 border-amber-300 font-semibold';
    case 'L':
      return 'bg-sky-50 text-sky-800 border-sky-300 font-semibold';
    default:
      return 'bg-slate-50 text-slate-400 border-slate-200 hover:border-slate-300';
  }
}

export function AttendanceTab({
  lang,
  actorRole,
  weekStart,
  onChangeWeek,
  rows,
  loading,
  supervisors,
  supervisorFilter,
  onChangeSupervisorFilter,
  qaFilter,
  onChangeQaFilter,
  search,
  onChangeSearch,
  onOpenAddStudent,
  onOpenEditStudent,
  onOpenZiyaraModal,
  onOpenTransferModal,
  onDeleteStudent,
  onQuickToggleLink,
  onQuickSelectDay,
  onQuickToggleZiyara,
  onQuickQaAction,
}: AttendanceTabProps) {
  const t = COPY[lang];
  const canManageStudents =
    actorRole === 'owner' ||
    actorRole === 'admin' ||
    actorRole === 'operator' ||
    actorRole === 'supervisor';
  const canEditZiyaraAndTags = canManageStudents;
  const canQaApprove =
    actorRole === 'owner' ||
    actorRole === 'admin' ||
    actorRole === 'qa' ||
    actorRole === 'supervisor';
  const canDeleteStudent =
    actorRole === 'owner' || actorRole === 'admin' || actorRole === 'supervisor';
  const canFilterBySupervisor = actorRole !== 'supervisor' && actorRole !== 'ustaz';

  const totalStudents = rows.length;
  const linkSentCount = rows.filter((r) => r.linkStatus === 'sent').length;
  const visitedCount = rows.filter((r) => r.followupStatus === 'visited').length;
  const qaApprovedCount = rows.filter((r) => r.qaStatus === 'approved').length;
  const alertCount = rows.filter((r) => r.hasUnaddressedNl || r.hasUnvisitedAbsent).length;

  function handleExportCsv() {
    const headers = [
      'Week Start',
      'Student ID',
      'Student Name',
      'Qiraat Level',
      'Class Time',
      'Ustaz',
      'Supervisor',
      'Class Link Status',
      'Day 1',
      'Day 2',
      'Day 3',
      'Day 4',
      'Day 5',
      'Lifecycle Tags',
      'Ziyara Status',
      'Ziyara Reason',
      'Ziyara Notes',
      'QA Status',
    ];
    const data = rows.map((r) => [
      r.weekStart,
      r.studentCode,
      r.fullName,
      r.qiraatLevel,
      r.classTime,
      r.ustazName,
      r.supervisorName,
      LINK_STATUS_LABELS[lang][r.linkStatus],
      r.day1 || '-',
      r.day2 || '-',
      r.day3 || '-',
      r.day4 || '-',
      r.day5 || '-',
      r.lifecycleTags.map((tag) => LIFECYCLE_TAG_LABELS[lang][tag]).join(' | '),
      FOLLOWUP_LABELS[lang][r.followupStatus],
      r.followupReason,
      r.followupNotes,
      QA_STATUS_LABELS[lang][r.qaStatus],
    ]);
    downloadCsv(`alfewz-attendance-${weekStart}.csv`, headers, data);
  }

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
          <p className="text-xs font-medium text-slate-500">{t.studentsCountLabel}</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 font-mono-num">{totalStudents}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
          <p className="text-xs font-medium text-slate-500">{t.colLinkStatus}</p>
          <p className="mt-1 text-2xl font-bold text-teal-700 font-mono-num">
            {linkSentCount}
            <span className="text-sm font-normal text-slate-400">/{totalStudents}</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
          <p className="text-xs font-medium text-slate-500">{FOLLOWUP_LABELS[lang].visited}</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 font-mono-num">{visitedCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
          <p className="text-xs font-medium text-slate-500">{QA_STATUS_LABELS[lang].approved}</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700 font-mono-num">{qaApprovedCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
          <p className="text-xs font-medium text-slate-500">QA Alerts (NL / A)</p>
          <p
            className={`mt-1 text-2xl font-bold font-mono-num ${
              alertCount > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {alertCount}
          </p>
        </div>
      </div>

      {/* Filter & Action Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeWeek(shiftWeek(weekStart, -1))}
              className="p-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50"
              title={t.prevWeek}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg">
              <Calendar className="w-4 h-4 text-teal-700 shrink-0" />
              <span className="text-xs text-slate-500 whitespace-nowrap">{t.weekLabel}:</span>
              <input
                type="date"
                value={weekStart}
                onChange={(e) => {
                  if (e.target.value) onChangeWeek(e.target.value);
                }}
                className="text-sm font-semibold text-slate-900 bg-transparent focus:outline-none font-mono-num"
              />
            </div>
            <button
              type="button"
              onClick={() => onChangeWeek(shiftWeek(weekStart, 1))}
              className="p-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50"
              title={t.nextWeek}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t.printExport}</span>
            </button>
            {canManageStudents && (
              <button
                type="button"
                onClick={onOpenAddStudent}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>{t.addStudent}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          {canFilterBySupervisor && (
            <select
              value={supervisorFilter}
              onChange={(e) => onChangeSupervisorFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-teal-700"
            >
              <option value="all">{t.allSupervisors}</option>
              {supervisors
                .filter((s) => s.role === 'supervisor')
                .map((sup) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.name}
                  </option>
                ))}
            </select>
          )}

          <select
            value={qaFilter}
            onChange={(e) => onChangeQaFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-teal-700"
          >
            <option value="all">{t.allQaStatuses}</option>
            <option value="pending">{QA_STATUS_LABELS[lang].pending}</option>
            <option value="approved">{QA_STATUS_LABELS[lang].approved}</option>
            <option value="flagged">{QA_STATUS_LABELS[lang].flagged}</option>
          </select>
        </div>

        {/* Attendance Code Key Legend */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500 pt-1">
          <span>{ATTENDANCE_CODE_DESC[lang].P}</span>
          <span>·</span>
          <span>{ATTENDANCE_CODE_DESC[lang].A}</span>
          <span>·</span>
          <span>{ATTENDANCE_CODE_DESC[lang].NL}</span>
          <span>·</span>
          <span>{ATTENDANCE_CODE_DESC[lang].L}</span>
        </div>
      </div>

      {/* Main Weekly Attendance Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1120px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">{t.colStudent}</th>
                <th className="py-3 px-3">{t.colQiraatTime}</th>
                <th className="py-3 px-3">{t.colUstazSup}</th>
                <th className="py-3 px-3">{t.colLinkStatus}</th>
                <th className="py-3 px-3">{t.colDays15}</th>
                <th className="py-3 px-3">{t.colLifecycle}</th>
                <th className="py-3 px-3">{t.colZiyara}</th>
                <th className="py-3 px-3">{t.colQaApproval}</th>
                <th className="py-3 px-3 text-right no-print">{t.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    Loading...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    {t.noStudentsFound}
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const days: Array<{ idx: 1 | 2 | 3 | 4 | 5; val: AttendanceCode }> = [
                    { idx: 1, val: row.day1 },
                    { idx: 2, val: row.day2 },
                    { idx: 3, val: row.day3 },
                    { idx: 4, val: row.day4 },
                    { idx: 5, val: row.day5 },
                  ];

                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70 align-top">
                      {/* Student Name & ID */}
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{row.fullName}</div>
                        <div className="text-xs text-slate-500 font-mono-num mt-0.5">
                          {row.studentCode}
                          {row.parentPhone ? ` · ${row.parentPhone}` : ''}
                        </div>
                        {(row.hasUnaddressedNl || row.hasUnvisitedAbsent) && (
                          <div className="mt-1 flex items-center gap-1.5 text-xs text-amber-700 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {row.hasUnaddressedNl ? t.badgeUnaddressedNl : t.badgeUnvisitedA}
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Qiraat Level & Class Time */}
                      <td className="py-3 px-3">
                        <div className="text-slate-800 font-medium">{row.qiraatLevel}</div>
                        <div className="text-xs text-slate-500 font-mono-num mt-0.5">
                          {row.classTime || '—'}
                        </div>
                      </td>

                      {/* Assigned Ustaz & Supervisor */}
                      <td className="py-3 px-3">
                        <div className="text-slate-800 font-medium">
                          {row.ustazName || '—'}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {row.supervisorName}
                        </div>
                      </td>

                      {/* Class Link Status */}
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => onQuickToggleLink(row)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                            row.linkStatus === 'sent'
                              ? 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100'
                              : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          <Link2 className="w-3 h-3 shrink-0" />
                          <span>{LINK_STATUS_LABELS[lang][row.linkStatus]}</span>
                        </button>
                      </td>

                      {/* Days 1 to 5 (Direct Manual Select) */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1">
                          {days.map((d) => (
                            <select
                              key={d.idx}
                              aria-label={`Day ${d.idx}`}
                              value={d.val}
                              onChange={(e) =>
                                onQuickSelectDay(row, d.idx, e.target.value as AttendanceCode)
                              }
                              className={`w-11 h-8 text-xs text-center rounded-md border transition-colors font-mono-num cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-700/20 ${dayButtonStyle(
                                d.val,
                              )}`}
                            >
                              <option value="">D{d.idx}</option>
                              <option value="P">P</option>
                              <option value="A">A</option>
                              <option value="NL">NL</option>
                              <option value="L">L</option>
                            </select>
                          ))}
                        </div>
                      </td>

                      {/* Lifecycle Tags */}
                      <td className="py-3 px-3 max-w-[190px]">
                        <div className="space-y-1">
                          {row.lifecycleTags.map((tag) => (
                            <div
                              key={tag}
                              className={`text-xs leading-snug ${
                                tag === 'dropped_out'
                                  ? 'text-rose-700 font-medium'
                                  : tag === 'completed_quran' || tag === 'completed_qaida'
                                    ? 'text-teal-700 font-medium'
                                    : 'text-slate-700'
                              }`}
                            >
                              · {LIFECYCLE_TAG_LABELS[lang][tag]}
                            </div>
                          ))}
                          {canEditZiyaraAndTags && (
                            <button
                              type="button"
                              onClick={() => onOpenZiyaraModal(row)}
                              className="text-xs font-medium text-teal-700 hover:text-teal-900 underline no-print"
                            >
                              {t.editZiyaraBtn}
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Ziyara / Follow-up Status */}
                      <td className="py-3 px-3 max-w-[200px]">
                        {canEditZiyaraAndTags ? (
                          <button
                            type="button"
                            onClick={() => onQuickToggleZiyara(row)}
                            className={`text-xs font-semibold px-2 py-0.5 rounded border transition-colors ${
                              row.followupStatus === 'visited'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {FOLLOWUP_LABELS[lang][row.followupStatus]}
                          </button>
                        ) : (
                          <div
                            className={`text-xs font-semibold ${
                              row.followupStatus === 'visited'
                                ? 'text-emerald-700'
                                : 'text-slate-600'
                            }`}
                          >
                            {FOLLOWUP_LABELS[lang][row.followupStatus]}
                          </div>
                        )}
                        {row.followupReason && (
                          <div className="text-xs text-slate-600 mt-1 line-clamp-2">
                            {row.followupReason}
                          </div>
                        )}
                        {row.followupNotes && (
                          <div className="text-xs text-slate-400 mt-0.5 line-clamp-2">
                            {row.followupNotes}
                          </div>
                        )}
                        {canEditZiyaraAndTags && (
                          <button
                            type="button"
                            onClick={() => onOpenZiyaraModal(row)}
                            className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-teal-700 no-print"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>{t.edit}</span>
                          </button>
                        )}
                      </td>

                      {/* QA / Supervisor Approval */}
                      <td className="py-3 px-3">
                        <div
                          className={`text-xs font-semibold ${
                            row.qaStatus === 'approved'
                              ? 'text-emerald-700'
                              : row.qaStatus === 'flagged'
                                ? 'text-rose-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {QA_STATUS_LABELS[lang][row.qaStatus]}
                        </div>
                        {row.qaReviewedBy && (
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {row.qaReviewedBy}
                          </div>
                        )}
                        {canQaApprove && (
                          <div className="mt-1.5 flex items-center gap-1.5 no-print">
                            <button
                              type="button"
                              onClick={() => onQuickQaAction(row, 'approved')}
                              className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                                row.qaStatus === 'approved'
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-500 hover:text-emerald-700'
                              }`}
                            >
                              {t.approveBtn}
                            </button>
                            <button
                              type="button"
                              onClick={() => onQuickQaAction(row, 'flagged')}
                              className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                                row.qaStatus === 'flagged'
                                  ? 'bg-rose-600 text-white border-rose-600'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-rose-500 hover:text-rose-700'
                              }`}
                            >
                              {t.flagBtn}
                            </button>
                          </div>
                        )}
                      </td>

                      {/* Row Actions */}
                      <td className="py-3 px-3 text-right no-print">
                        <div className="inline-flex items-center gap-1">
                          {canManageStudents && (
                            <button
                              type="button"
                              onClick={() => onOpenEditStudent(row)}
                              title={t.editStudent}
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                          {canManageStudents && (
                            <button
                              type="button"
                              onClick={() => onOpenTransferModal(row)}
                              title={t.transferBtn}
                              className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-md"
                            >
                              <ArrowLeftRight className="w-4 h-4" />
                            </button>
                          )}
                          {canDeleteStudent && (
                            <button
                              type="button"
                              onClick={() => onDeleteStudent(row)}
                              title={t.delete}
                              className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-md"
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
    </div>
  );
}
