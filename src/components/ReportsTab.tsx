import { useState } from 'react';
import { Download, Plus, Printer } from 'lucide-react';
import {
  COPY,
  FOLLOWUP_LABELS,
  LINK_STATUS_LABELS,
  QA_STATUS_LABELS,
  REPORT_CATEGORY_META,
} from '../i18n/translations';
import { downloadCsv } from '../lib/csv';
import type {
  CategorizedReportBucket,
  Lang,
  ReportCategoryKey,
  StaffMember,
  StaffRole,
} from '../types/app';

interface ReportsTabProps {
  lang: Lang;
  actorRole: StaffRole;
  period: 'week' | 'month';
  onChangePeriod: (p: 'week' | 'month') => void;
  weekStart: string;
  onChangeWeek: (w: string) => void;
  month: string;
  onChangeMonth: (m: string) => void;
  supervisorFilter: string;
  onChangeSupervisorFilter: (s: string) => void;
  supervisors: StaffMember[];
  categories: CategorizedReportBucket[];
  loading: boolean;
  onOpenManualCategoryEntry?: (categoryKey: ReportCategoryKey) => void;
}

export function ReportsTab({
  lang,
  actorRole,
  period,
  onChangePeriod,
  weekStart,
  onChangeWeek,
  month,
  onChangeMonth,
  supervisorFilter,
  onChangeSupervisorFilter,
  supervisors,
  categories,
  loading,
  onOpenManualCategoryEntry,
}: ReportsTabProps) {
  const t = COPY[lang];
  const [selectedKey, setSelectedKey] = useState<ReportCategoryKey>('not_sent_link');
  const canFilterBySupervisor = actorRole !== 'supervisor' && actorRole !== 'ustaz';
  const canManualWrite =
    actorRole === 'owner' ||
    actorRole === 'admin' ||
    actorRole === 'operator' ||
    actorRole === 'supervisor';

  const activeBucket =
    categories.find((c) => c.key === selectedKey) ?? categories[0] ?? null;

  function handleExportSingleCategory(bucket: CategorizedReportBucket) {
    const meta = REPORT_CATEGORY_META[bucket.key];
    const headers = [
      'Category #',
      'Category Name',
      'Period',
      'Student ID',
      'Student Name',
      'Qiraat Level',
      'Class Time',
      'Ustaz',
      'Supervisor',
      'Link Status',
      'Days (D1-D5)',
      'Ziyara Status',
      'Reason / Notes',
      'QA Status',
      'Transfer From -> To (Date)',
    ];
    const rows = bucket.items.map((item) => [
      meta.number,
      lang === 'am' ? meta.am : meta.en,
      item.weekStart,
      item.studentCode,
      item.fullName,
      item.qiraatLevel,
      item.classTime,
      item.ustazName,
      item.supervisorName,
      LINK_STATUS_LABELS[lang][item.linkStatus],
      item.days.map((d) => d || '-').join(' '),
      FOLLOWUP_LABELS[lang][item.followupStatus],
      [item.followupReason, item.followupNotes].filter(Boolean).join(' · '),
      QA_STATUS_LABELS[lang][item.qaStatus],
      item.transferInfo
        ? `${item.transferInfo.fromSupervisorName} -> ${item.transferInfo.toSupervisorName} (${item.transferInfo.transferDate})`
        : '',
    ]);
    downloadCsv(
      `alfewz-cat-${meta.number}-${period === 'week' ? weekStart : month}.csv`,
      headers,
      rows,
    );
  }

  function handleExportAllCategories() {
    const headers = [
      'Category #',
      'Category (Amharic)',
      'Category (English)',
      'Week Start',
      'Student ID',
      'Student Name',
      'Qiraat Level',
      'Class Time',
      'Ustaz',
      'Supervisor',
      'Link Status',
      'Days 1-5',
      'Ziyara Status',
      'Reason / Notes',
      'QA Status',
      'Transfer Info',
    ];
    const rows: Array<Array<string | number>> = [];
    for (const bucket of categories) {
      const meta = REPORT_CATEGORY_META[bucket.key];
      for (const item of bucket.items) {
        rows.push([
          meta.number,
          meta.am,
          meta.en,
          item.weekStart,
          item.studentCode,
          item.fullName,
          item.qiraatLevel,
          item.classTime,
          item.ustazName,
          item.supervisorName,
          LINK_STATUS_LABELS[lang][item.linkStatus],
          item.days.map((d) => d || '-').join(' '),
          FOLLOWUP_LABELS[lang][item.followupStatus],
          [item.followupReason, item.followupNotes].filter(Boolean).join(' · '),
          QA_STATUS_LABELS[lang][item.qaStatus],
          item.transferInfo
            ? `${item.transferInfo.fromSupervisorName} -> ${item.transferInfo.toSupervisorName} (${item.transferInfo.transferDate}) - ${item.transferInfo.reason}`
            : '',
        ]);
      }
    }
    downloadCsv(
      `alfewz-all-11-reports-${period === 'week' ? weekStart : month}.csv`,
      headers,
      rows,
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              {t.reportsDashboardTitle}
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">{t.reportsDashboardDesc}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleExportAllCategories}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.exportAllCategoriesCsv}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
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
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                period === 'week'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.weeklyMode}
            </button>
            <button
              type="button"
              onClick={() => onChangePeriod('month')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                period === 'month'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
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

          {canFilterBySupervisor && (
            <select
              value={supervisorFilter}
              onChange={(e) => onChangeSupervisorFilter(e.target.value)}
              className="px-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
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
        </div>
      </div>

      {/* 11 Categories Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {categories.map((bucket) => {
          const meta = REPORT_CATEGORY_META[bucket.key];
          const isSelected = activeBucket?.key === bucket.key;
          return (
            <button
              key={bucket.key}
              type="button"
              onClick={() => setSelectedKey(bucket.key)}
              className={`text-left p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                isSelected
                  ? 'bg-teal-50/60 border-teal-600'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-teal-700 font-mono-num">
                  #{meta.number}
                </span>
                <span className="text-2xl font-bold text-slate-900 font-mono-num leading-none">
                  {bucket.items.length}
                </span>
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900 leading-snug">
                  {lang === 'am' ? meta.am : meta.en}
                </div>
                <div className="text-xs text-slate-500 mt-0.5 leading-snug">
                  {lang === 'am' ? meta.en : meta.am}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Category Detail Table */}
      {activeBucket && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                #{REPORT_CATEGORY_META[activeBucket.key].number}{' '}
                {lang === 'am'
                  ? REPORT_CATEGORY_META[activeBucket.key].am
                  : REPORT_CATEGORY_META[activeBucket.key].en}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'am'
                  ? REPORT_CATEGORY_META[activeBucket.key].en
                  : REPORT_CATEGORY_META[activeBucket.key].am}{' '}
                · <span className="font-mono-num">{activeBucket.items.length}</span>{' '}
                {t.studentsCountLabel}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 no-print">
              {canManualWrite &&
                onOpenManualCategoryEntry &&
                REPORT_CATEGORY_META[activeBucket.key].number <= 9 && (
                  <button
                    type="button"
                    onClick={() => onOpenManualCategoryEntry(activeBucket.key)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.manualReportEntryBtn}</span>
                  </button>
                )}
              <button
                type="button"
                onClick={() => handleExportSingleCategory(activeBucket)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.exportCsv}</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">{t.colStudent}</th>
                  <th className="py-2.5 px-3">{t.colQiraatTime}</th>
                  <th className="py-2.5 px-3">{t.colUstazSup}</th>
                  <th className="py-2.5 px-3">{t.colDays15}</th>
                  <th className="py-2.5 px-3">{t.colZiyara}</th>
                  <th className="py-2.5 px-3">{t.colQaApproval}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      Loading...
                    </td>
                  </tr>
                ) : activeBucket.items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      {t.noStudentsInCategory}
                    </td>
                  </tr>
                ) : (
                  activeBucket.items.map((item, idx) => (
                    <tr key={`${item.studentId}-${item.weekStart}-${idx}`} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{item.fullName}</div>
                        <div className="text-xs text-slate-500 font-mono-num">
                          {item.studentCode} · {item.weekStart}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-800">{item.qiraatLevel || '—'}</div>
                        <div className="text-xs text-slate-500 font-mono-num">
                          {item.classTime || '—'}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-800">{item.ustazName || '—'}</div>
                        <div className="text-xs text-slate-500">{item.supervisorName}</div>
                        {item.transferInfo && (
                          <div className="text-xs text-teal-700 mt-0.5 font-medium">
                            {item.transferInfo.fromSupervisorName} → {item.transferInfo.toSupervisorName} ({item.transferInfo.transferDate})
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono-num text-xs text-slate-700">
                        {item.days.map((d) => d || '-').join(' / ')}
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {LINK_STATUS_LABELS[lang][item.linkStatus]}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <div className="font-medium text-slate-800">
                          {FOLLOWUP_LABELS[lang][item.followupStatus]}
                        </div>
                        {(item.followupReason || item.transferInfo?.reason) && (
                          <div className="text-slate-500 mt-0.5">
                            {item.followupReason || item.transferInfo?.reason}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs font-medium text-slate-700">
                        {QA_STATUS_LABELS[lang][item.qaStatus]}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
