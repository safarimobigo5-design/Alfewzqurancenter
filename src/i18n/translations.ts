import type {
  AttendanceCode,
  FollowupStatus,
  Lang,
  LifecycleTag,
  LinkStatus,
  QaStatus,
  ReportCategoryKey,
  StaffRole,
} from '../types/app';

export const ROLE_LABELS: Record<Lang, Record<StaffRole, string>> = {
  am: {
    owner: 'ባለቤት (Owner)',
    admin: 'አስተዳዳሪ (Admin)',
    finance: 'ፋይናንስ (Finance)',
    supervisor: 'ተቆጣጣሪ (Supervisor)',
    operator: 'ኦፕሬተር (Operator)',
    qa: 'የጥራት ቁጥጥር (QA)',
    media: 'ሚዲያ ባለሙያ (Media Officer)',
    ustaz: 'ኡስታዝ (Ustaz)',
  },
  en: {
    owner: 'Owner',
    admin: 'Admin',
    finance: 'Finance',
    supervisor: 'Supervisor',
    operator: 'Operator',
    qa: 'QA',
    media: 'Media Officer',
    ustaz: 'Ustaz',
  },
};

export const LIFECYCLE_TAG_LABELS: Record<Lang, Record<LifecycleTag, string>> = {
  am: {
    active: 'በመማር ላይ',
    completed_quran: 'ቁርአን ያኸተሙ',
    completed_qaida: 'ቃኢዳ የጨረሱ',
    dropped_out: 'ያቋረጡ',
    returned: 'የተመለሱ',
    changed_time: 'ሰዓት የቀየሩ',
    changed_ustaz: 'ኡስታዝ የቀየሩ',
    transferred_out: 'ለሌላ ተቆጣጣሪ የተሰጡ',
    transferred_in: 'ከሌላ ተቆጣጣሪ የተቀበልኳቸው',
  },
  en: {
    active: 'Active (በመማር ላይ)',
    completed_quran: 'Completed Quran / Khatm (ቁርአን ያኸተሙ)',
    completed_qaida: 'Completed Qaida (ቃኢዳ የጨረሱ)',
    dropped_out: 'Dropped Out (ያቋረጡ)',
    returned: 'Returned / Re-enrolled (የተመለሱ)',
    changed_time: 'Changed Class Time (ሰዓት የቀየሩ)',
    changed_ustaz: 'Changed Ustaz (ኡስታዝ የቀየሩ)',
    transferred_out: 'Transferred Out (ለሌላ ተቆጣጣሪ የተሰጡ)',
    transferred_in: 'Transferred In (ከሌላ ተቆጣጣሪ የተቀበልኳቸው)',
  },
};

export const REPORT_CATEGORY_META: Record<
  ReportCategoryKey,
  { number: number; am: string; en: string }
> = {
  not_sent_link: {
    number: 1,
    am: 'የክፍል ሊንክ ያልተላከላቸው ተማሪዎች',
    en: 'Students not sent class link',
  },
  sent_not_joined: {
    number: 2,
    am: 'ሊንክ ተልኮ ያልገቡ ተማሪዎች',
    en: 'Students sent link but did not join',
  },
  visited: {
    number: 3,
    am: 'የተዘየሩ ተማሪዎች',
    en: 'Visited / followed-up students',
  },
  completed_quran: {
    number: 4,
    am: 'ቁርአን ያኸተሙ ተማሪዎች',
    en: 'Students who completed Quran / Khatm',
  },
  completed_qaida: {
    number: 5,
    am: 'ቃኢዳ የጨረሱ ተማሪዎች',
    en: 'Students who completed Qaida',
  },
  dropped_out: {
    number: 6,
    am: 'ያቋረጡ ተማሪዎች',
    en: 'Dropped out students',
  },
  returned: {
    number: 7,
    am: 'የተመለሱ ተማሪዎች',
    en: 'Returned students',
  },
  changed_time: {
    number: 8,
    am: 'ሰዓት የቀየሩ ተማሪዎች',
    en: 'Students who changed class time',
  },
  changed_ustaz: {
    number: 9,
    am: 'ኡስታዝ የቀየሩ ተማሪዎች',
    en: 'Students who changed Ustaz',
  },
  transferred_out: {
    number: 10,
    am: 'ለሌላ ተቆጣጣሪ የተሰጡ ተማሪዎች',
    en: 'Students transferred out to another supervisor',
  },
  transferred_in: {
    number: 11,
    am: 'ከሌላ ተቆጣጣሪ የተቀበልኳቸው ተማሪዎች',
    en: 'Students transferred in from another supervisor',
  },
};

export const LINK_STATUS_LABELS: Record<Lang, Record<LinkStatus, string>> = {
  am: {
    sent: 'ተልኳል (Sent)',
    not_sent: 'አልተላከም (Not Sent)',
  },
  en: {
    sent: 'Sent',
    not_sent: 'Not Sent',
  },
};

export const FOLLOWUP_LABELS: Record<Lang, Record<FollowupStatus, string>> = {
  am: {
    visited: 'ተዘይሯል (Visited)',
    pending: 'አልተዘየረም (Pending)',
  },
  en: {
    visited: 'Visited (ተዘይሯል)',
    pending: 'Pending Follow-up (አልተዘየረም)',
  },
};

export const QA_STATUS_LABELS: Record<Lang, Record<QaStatus, string>> = {
  am: {
    pending: 'በመጠባበቅ ላይ',
    approved: 'ጸድቋል (Approved)',
    flagged: 'ችግር ተጠቁሟል (Flagged)',
  },
  en: {
    pending: 'Pending QA',
    approved: 'Approved',
    flagged: 'Flag Issue',
  },
};

export const ATTENDANCE_CODE_DESC: Record<Lang, Record<Exclude<AttendanceCode, ''>, string>> = {
  am: {
    P: 'P — ተገኝቷል (Present)',
    A: 'A — ቀሪ (Absent / No-Show)',
    NL: 'NL — ሊንክ አልተላከም (No Link Sent)',
    L: 'L — ዘግይቷል / ፈቃድ (Late / Excused)',
  },
  en: {
    P: 'P — Present',
    A: 'A — Absent / No-Show',
    NL: 'NL — No Link Sent',
    L: 'L — Late / Excused',
  },
};

export const COPY = {
  am: {
    brandName: 'አልፈውዝ ቁርአን ማዕከል (Alfewz Quran Center)',
    portalSubtitle: 'ሳምንታዊ የክትትል፣ የዚያራ እና የሰራተኞች ሪፖርት ፖርታል',
    ownerControlTitle: 'የባለቤት ሙሉ መቆጣጠሪያ',
    ownerSubtitle:
      'ተቆጣጣሪዎችን እና ባለሙያዎችን ይመዝግቡ፣ የየግል መግቢያ ሊንክ ይላኩ፣ እና ሳምንታዊ ክትትልን፣ 11ዱን ሪፖርቶች እና ፔይሮልን በአንድ ቦታ ይቆጣጠሩ።',
    setupPasscodeTitle: 'አዲስ የባለቤት ሚስጥር ቁጥር ይፍጠሩ',
    setupPasscodeDesc:
      'ከየትም ማምጣት አያስፈልግም — የባለቤት ገጽዎን ለመጠበቅ የሚፈልጉትን 4+ ቁምፊ እዚህ እራስዎ ይጻፉ።',
    ownerLoginTitle: 'የባለቤት መግቢያ',
    ownerLoginDesc: 'ሁሉንም ተቆጣጣሪዎች እና ሪፖርቶች ለመቆጣጠር የመረጡትን ሚስጥር ቁጥር ያስገቡ።',
    passcodeLabel: 'የመረጡት ሚስጥር ቁጥር (ቢያንስ 4 ቁምፊ)',
    confirmPasscodeLabel: 'ሚስጥር ቁጥሩን ደግመው ይጻፉ',
    passcodeMismatch: 'ሚስጥር ቁጥሮቹ አይመሳሰሉም።',
    passcodeTooShort: 'ሚስጥር ቁጥሩ ቢያንስ 4 ቁምፊ መሆን አለበት።',
    setupAndEnter: 'ሚስጥር ቁጥር አስቀምጥ እና ግባ',
    loginBtn: 'ወደ ባለቤት ገጽ ግባ',
    controllerTokenBoxTitle: 'ተቆጣጣሪ ወይም ሰራተኛ ነዎት? የግል መግቢያ ሊንክዎን እዚህ ያስገቡ',
    controllerTokenPlaceholder: 'የተላከልዎትን ሊንክ ወይም ኮድ ይለጥፉ...',
    enterDirectly: 'ቀጥታ ግባ',

    // Navigation Tabs
    navAttendance: 'ሳምንታዊ ክትትል',
    navReports: '11ዱ ሪፖርቶች',
    navTransfers: 'የተማሪ ርክክብ (Transfer)',
    navQaAudit: 'QA እና Audit Log',
    navPayroll: 'ፋይናንስ እና ኮሚሽን',
    navStaff: 'ተቆጣጣሪዎች እና ሊንኮች',
    navSettings: 'ቅንብሮች',
    logout: 'ውጣ',

    // Isolation Banner
    supervisorIsolationNotice:
      'የእርስዎ የግል ተቆጣጣሪ ገጽ · የእርስዎ ተማሪዎች፣ ሪፖርቶች እና ርክክቦች ብቻ ይታያሉ (ከሌላ ተቆጣጣሪ ጋር አይደባለቁም)።',
    ustazIsolationNotice: 'የእርስዎ የኡስታዝ ክትትል ገጽ · በስምዎ የተመደቡ ተማሪዎች ብቻ ይታያሉ።',

    // Toolbar & Actions
    weekLabel: 'ሳምንት (ሰኞ ጀምሮ)',
    monthLabel: 'ወር',
    prevWeek: 'ያለፈው ሳምንት',
    nextWeek: 'ቀጣይ ሳምንት',
    addStudent: 'አዲስ ተማሪ መዝግብ',
    editStudent: 'ተማሪ አስተካክል',
    transferStudent: 'ለሌላ ተቆጣጣሪ አስተላልፍ',
    printExport: 'አትም / PDF Export',
    exportCsv: 'Excel / CSV አውርድ',
    exportAllCategoriesCsv: '11ዱንም ምድቦች በ CSV አውርድ',
    searchPlaceholder: 'ተማሪ፣ መለያ (ALF-)፣ ኡስታዝ ወይም ቅርዓት ይፈልጉ...',
    allSupervisors: 'ሁሉም ተቆጣጣሪዎች',
    allQaStatuses: 'ሁሉም QA ሁኔታዎች',
    weeklyMode: 'ሳምንታዊ (Weekly)',
    monthlyMode: 'ወርሃዊ (Monthly)',

    // Table Columns
    colStudent: 'ተማሪ እና መለያ (ID)',
    colQiraatTime: 'ቅርዓት ደረጃ እና ሰዓት',
    colUstazSup: 'ኡስታዝ እና ተቆጣጣሪ',
    colLinkStatus: 'የክፍል ሊንክ',
    colDays15: 'ሳምንታዊ ክትትል (ቀን 1 - 5)',
    colLifecycle: 'የተማሪ ሁኔታ (Status)',
    colZiyara: 'ዚያራ / ክትትል',
    colQaApproval: 'QA / ተቆጣጣሪ ማረጋገጫ',
    colActions: 'ተግባር',

    // Student / Weekly Form Fields
    studentNameLabel: 'የተማሪ ሙሉ ስም *',
    studentCodeLabel: 'የተማሪ መለያ ቁጥር (ID)',
    studentCodePlaceholder: 'ባዶ ከተተወ በራሱ ALF-... ይሰጣል',
    qiraatLevelLabel: 'የቅርዓት ደረጃ (Qira’at Level)',
    classTimeLabel: 'የክፍል ሰዓት (Class Time)',
    ustazNameLabel: 'የኡስታዝ ስም (Assigned Ustaz)',
    supervisorLabel: 'ተቆጣጣሪ (Supervisor)',
    parentPhoneLabel: 'የወላጅ / ተማሪ ስልክ',
    saveStudentBtn: 'ተማሪውን መዝግብ',
    updateStudentBtn: 'ለውጡን አስቀምጥ',
    editZiyaraTitle: 'ዚያራ እና የህይወት ዑደት ሁኔታ (Follow-up & Status)',
    followupStatusLabel: 'የዚያራ ሁኔታ',
    followupReasonLabel: 'ምክንያት (Reason)',
    followupReasonPlaceholder: 'ለምሳሌ፡ የኔትወርክ ችግር፣ ቤተሰብ ጉዞ...',
    followupNotesLabel: 'ተጨማሪ የዚያራ ማስታወሻ',
    lifecycleTagsLabel: 'የተማሪ ሁኔታ መለያዎች (ብዙ መምረጥ ይቻላል)',
    qaNoteLabel: 'የ QA / ተቆጣጣሪ ማስታወሻ',
    approveBtn: 'አጽድቅ (Approve)',
    flagBtn: 'ችግር ጠቁም (Flag)',
    editZiyaraBtn: 'ዚያራ / 9ኙን ሁኔታ ጻፍ',
    transferBtn: 'አስተላልፍ',
    deleteStudentConfirm: 'ይህን ተማሪ እና ሳምንታዊ ሪከርዱን መሰረዝ ይፈልጋሉ?',
    manualWeeklySectionTitle: 'ሳምንታዊ ክትትል፣ 9ኙ ሁኔታዎች እና ዚያራ (በእጅ መሙያ)',
    manualReportEntryBtn: 'በእጅ መዝግብ / ጻፍ',
    manualCategoryModalTitle: 'በዚህ ምድብ ውስጥ በተቆጣጣሪ እጅ መመዝገብ',
    existingStudentChoice: 'ካሉት ተማሪዎች ምረጥ',
    newStudentChoice: 'አዲስ ተማሪ በስም ጻፍ',
    selectStudentPrompt: 'ተማሪ ይምረጡ...',
    linkStatusLabel: 'የክፍል ሊንክ ሁኔታ',

    // 11 Categorized Reports
    reportsDashboardTitle: 'በምድብ የተደራጁ 11 የክትትል ሪፖርቶች',
    reportsDashboardDesc:
      'ሳምንታዊ ወይም ወርሃዊ መረጃዎች በራስ-ሰር በ 11ዱ ምድቦች ተከፋፍለው (ከ1–9 በተቆጣጣሪ እጅ የሚጻፉ ጨምሮ) ለህትመት እና ለ Excel/CSV ዝግጁ ናቸው።',
    noStudentsInCategory: 'በዚህ ምድብ ውስጥ ለተመረጠው ጊዜ ተማሪ የለም።',
    studentsCountLabel: 'ተማሪዎች',

    // Transfers
    transferTitle: 'የተቆጣጣሪ ርክክብ (Handover & Transfer Log)',
    transferDesc:
      'ተማሪ ከአንድ ተቆጣጣሪ ወደ ሌላ ሲተላለፍ ከማን ወደ ማን፣ ቀን እና ምክንያት ይመዘገባል፤ የተቀባዩ ተቆጣጣሪ ገጽ ወዲያውኑ ይዘምናል።',
    fromSupervisor: 'ከተቆጣጣሪ (From)',
    toSupervisor: 'ወደ ተቆጣጣሪ (To)',
    transferDate: 'የርክክብ ቀን',
    transferReason: 'የዝውውር ምክንያት',
    recordedBy: 'የመዘገበው',
    confirmTransferBtn: 'ርክክቡን አስቀምጥ እና አዘዋውር',
    noTransfersYet: 'ለተመረጠው ጊዜ የተመዘገበ የርክክብ ዝውውር የለም።',

    // QA Alerts & Audit Log
    qaQueueTitle: 'የ QA ክትትል ማስጠንቀቂያዎች (ያልተላከ ሊንክ NL / ያልተዘየረ ቀሪ A)',
    qaQueueEmpty: 'ምንም ያልተፈታ የ NL ወይም ያልተዘየረ የ A ማስጠንቀቂያ የለም።',
    auditLogTitle: 'የማይቀየር የለውጥ መዝገብ (Immutable Audit Log)',
    auditLogDesc: 'ሁሉም የሰዓት ለውጥ፣ የኡስታዝ ለውጥ፣ የተቆጣጣሪ ዝውውር እና የ QA ማረጋገጫ በጊዜ እና በሰራተኛ ስም ይመዘገባሉ።',
    badgeUnaddressedNl: 'NL — ሊንክ አልተላከም',
    badgeUnvisitedA: 'A — አልተዘየረም',

    // Finance & Payroll
    payrollTitle: 'የፋይናንስ ፔይሮል፣ ኮሚሽን እና ቅጣት ስሌት',
    payrollDesc:
      'በ QA የጸደቁ የመገኛ ቀናት (P)፣ የቁርአን ኸትም፣ የቃኢዳ ማጠናቀቅ፣ የተመለሱ ተማሪዎች እና የ QA ማስጠንቀቂያዎች ለኡስታዝ እና ለተቆጣጣሪ ስሌት ይውላሉ።',
    ratesSettingsTitle: 'የክፍያ እና ቅጣት ተመኖች (በብር)',
    ratePerPresentDay: 'በጸደቀ የክፍል ቀን (P)',
    rateKhatmBonus: 'የቁርአን ኸትም ቦነስ',
    rateQaidaBonus: 'የቃኢዳ ማጠናቀቅ ቦነስ',
    rateReturnBonus: 'የተመለሰ ተማሪ ማበረታቻ',
    rateQaPenalty: 'የ QA ችግር / NL ቅጣት',
    saveRatesBtn: 'ተመኖችን አስቀምጥ',
    ustazPayrollTitle: 'የኡስታዞች ሳምንታዊ/ወርሃዊ ስሌት',
    supervisorPayrollTitle: 'የተቆጣጣሪዎች ሳምንታዊ/ወርሃዊ ስሌት',
    colVerifiedDays: 'የጸደቁ ቀናት (P)',
    colKhatm: 'ኸትም',
    colQaida: 'ቃኢዳ',
    colReturned: 'የተመለሱ',
    colQaAlerts: 'QA ማስጠንቀቂያ',
    colEstimatedPay: 'የተሰላ ክፍያ',

    // Staff & Links
    staffRegistryTitle: 'የሰራተኞች እና ተቆጣጣሪዎች ምዝገባ + ቀጥታ ሊንኮች',
    staffRegistryDesc:
      'ለእያንዳንዱ ተቆጣጣሪ ወይም ባለሙያ በስም መዝግበው የግል ሊንክ ይላኩ፤ ያለ ፓስዎርድ ቀጥታ ይገባሉ።',
    addStaffBtn: 'አዲስ ሰራተኛ / ተቆጣጣሪ መዝግብ',
    editStaffTitle: 'የሰራተኛ መረጃ አስተካክል',
    staffNameLabel: 'ሙሉ ስም *',
    staffRoleLabel: 'የስራ ድርሻ (Role)',
    staffBranchLabel: 'ክፍል / ቅርንጫፍ',
    staffPhoneLabel: 'ስልክ ቁጥር',
    saveStaffAndLink: 'መዝግብ እና ሊንክ ፍጠር',
    copyLink: 'ሊንክ ብቻ',
    copyInvite: 'ስም እና ሊንክ ቅዳ',
    openLink: 'ክፈት',
    rotateLink: 'ሊንክ ቀይር',
    rotateLinkConfirm: 'አዲስ ሊንክ ከተፈጠረ የቀድሞው ሊንክ ወዲያውኑ ይቋረጣል። ይቀጥሉ?',
    linkCopied: 'የግል መግቢያ ሊንኩ ተቀድቷል።',
    inviteCopied: 'የሰራተኛው ስም እና መግቢያ ሊንክ ተቀድቷል።',
    pauseAccess: 'አግድ',
    resumeAccess: 'ክፈት',
    active: 'ንቁ',
    paused: 'ታግዷል',
    neverActive: 'ገና አልገባም',
    deleteStaffConfirm: 'ይህን ሰራተኛ ከዝርዝሩ መሰረዝ ይፈልጋሉ?',

    // Settings / Shared
    settingsTitle: 'የባለቤት ቅንብሮች',
    changePasscodeTitle: 'የባለቤት ሚስጥር ቁጥር ቀይር',
    currentPasscode: 'የአሁኑ ሚስጥር ቁጥር',
    newPasscode: 'አዲስ ሚስጥር ቁጥር',
    updatePasscodeBtn: 'ሚስጥር ቁጥር ቀይር',
    passcodeUpdated: 'የባለቤት ሚስጥር ቁጥር ተቀይሯል።',
    isolationSummaryTitle: 'የመረጃ መለያየት እና ደህንነት',
    isolationSummaryDesc:
      'እያንዳንዱ ተቆጣጣሪ በራሱ ልዩ ቶከን ሊንክ ብቻ ይገባል፤ በአገልጋዩ ደረጃ የራሱን ተማሪዎች እና ሪፖርቶች ብቻ እንዲያይ ተገድቧል።',
    backupTitle: 'ሙሉ ዳታ Backup እና Restore (JSON)',
    backupDesc:
      'ሁሉንም ተቆጣጣሪዎች (ከሊንኮቻቸው ጋር)፣ ተማሪዎች፣ ሳምንታዊ ክትትል፣ ዝውውሮች እና Audit Log በአንድ ፋይል ያስቀምጡ ወይም ይመልሱ።',
    downloadBackupBtn: 'ሙሉ Backup አውርድ (.json)',
    restoreBackupBtn: 'ከ Backup ፋይል መልስ (.json)',
    backupRestoredMsg: 'ሙሉ ዳታው በተሳካ ሁኔታ ተመልሷል።',
    freeHostingTitle: 'ያለ ዶላር ካርድ በነጻ ማውጣት (Free Hosting)',
    freeHostingStep1:
      '1. ከዚህ AI Studio ውስጥ ኮዱን Download (ወይም Export to GitHub) ያድርጉ — የrender.yaml እና .node-version ፋይሎች አብረው ተዘጋጅተዋል።',
    freeHostingStep2:
      '2. Render.com ላይ በነጻ (Free Plan — ካርድ አይጠይቅም!) New Web Service / Blueprint ብለው ሲያገናኙት ቀጥታ የራስዎ የሆነ ሊንክ ይሰጥዎታል።',
    freeHostingStep3:
      '3. በየሳምንቱ "ሙሉ Backup አውርድ" በመጫን ዳታዎን በስልክዎ ወይም በኮምፒውተርዎ ላይ በደህና ማስቀመጥ ይችላሉ።',
    invalidLinkTitle: 'የመግቢያ ሊንኩ ልክ አይደለም ወይም ታግዷል',
    invalidLinkDesc: 'እባክዎ ከአልፈውዝ ቁርአን ማዕከል ባለቤት ወይም አስተዳዳሪ አዲስ የግል ሊንክ ይጠይቁ።',
    backToHome: 'ወደ መነሻ ተመለስ',
    cancel: 'ሰርዝ',
    saveChanges: 'አስቀምጥ',
    edit: 'አስተካክል',
    delete: 'ሰርዝ',
    confirmDelete: 'አዎ፣ ሰርዝ',
    noStudentsFound: 'ለዚህ ሳምንት ወይም ማጣሪያ ተማሪ አልተገኘም።',
    loadingWorkspace: 'የአልፈውዝ ቁርአን ማዕከል የግል ገጽ በመከፈት ላይ...',
  },
  en: {
    brandName: 'Alfewz Quran Center',
    portalSubtitle: 'Weekly Student Attendance, Ziyara & Staff Reporting Portal',
    ownerControlTitle: 'Owner Control Center',
    ownerSubtitle:
      'Register supervisors and staff by name, issue direct access links, and oversee weekly attendance, all 11 reports, handovers, and payroll.',
    setupPasscodeTitle: 'Create Your Owner Passcode',
    setupPasscodeDesc:
      'No external code needed — choose any 4+ character PIN or password here to protect the Owner console.',
    ownerLoginTitle: 'Owner Sign In',
    ownerLoginDesc: 'Enter your chosen owner passcode to manage all staff and academy records.',
    passcodeLabel: 'Passcode (min 4 chars)',
    confirmPasscodeLabel: 'Confirm Passcode',
    passcodeMismatch: 'Passcodes do not match.',
    passcodeTooShort: 'Passcode must be at least 4 characters.',
    setupAndEnter: 'Save Passcode & Enter',
    loginBtn: 'Open Owner Portal',
    controllerTokenBoxTitle: 'Supervisor or Staff? Paste your personal access link or token',
    controllerTokenPlaceholder: 'Paste your access link or token...',
    enterDirectly: 'Enter Directly',

    navAttendance: 'Weekly Attendance',
    navReports: '11-Category Reports',
    navTransfers: 'Handover & Transfers',
    navQaAudit: 'QA Alerts & Audit Log',
    navPayroll: 'Payroll & Commission',
    navStaff: 'Staff & Direct Links',
    navSettings: 'Settings',
    logout: 'Sign Out',

    supervisorIsolationNotice:
      'Isolated Supervisor Workspace · Only your assigned students, reports, and handovers are visible here.',
    ustazIsolationNotice: 'Ustaz Workspace · Only students assigned to your classes are shown here.',

    weekLabel: 'Week Starting (Mon)',
    monthLabel: 'Month',
    prevWeek: 'Prev Week',
    nextWeek: 'Next Week',
    addStudent: 'Add Student',
    editStudent: 'Edit Student',
    transferStudent: 'Transfer Supervisor',
    printExport: 'Print / Export Report',
    exportCsv: 'Export CSV',
    exportAllCategoriesCsv: 'Export All 11 Categories CSV',
    searchPlaceholder: 'Search student, ALF-ID, Ustaz, Qira’at...',
    allSupervisors: 'All Supervisors',
    allQaStatuses: 'All QA Statuses',
    weeklyMode: 'Weekly',
    monthlyMode: 'Monthly',

    colStudent: 'Student Name & ID',
    colQiraatTime: 'Qira’at Level & Time',
    colUstazSup: 'Ustaz & Supervisor',
    colLinkStatus: 'Class Link',
    colDays15: 'Weekly Attendance (Days 1–5)',
    colLifecycle: 'Status / Lifecycle Tag',
    colZiyara: 'Ziyara / Follow-up',
    colQaApproval: 'QA / Supervisor Approval',
    colActions: 'Actions',

    studentNameLabel: 'Student Full Name *',
    studentCodeLabel: 'Student ID',
    studentCodePlaceholder: 'Auto-generates ALF-... if blank',
    qiraatLevelLabel: 'Qira’at Level',
    classTimeLabel: 'Class Time',
    ustazNameLabel: 'Assigned Ustaz',
    supervisorLabel: 'Assigned Supervisor',
    parentPhoneLabel: 'Parent / Student Phone',
    saveStudentBtn: 'Register Student',
    updateStudentBtn: 'Save Changes',
    editZiyaraTitle: 'Ziyara Follow-up & Student Lifecycle Tags',
    followupStatusLabel: 'Ziyara / Follow-up Status',
    followupReasonLabel: 'Reason',
    followupReasonPlaceholder: 'e.g., Network issue, family travel, time conflict...',
    followupNotesLabel: 'Follow-up Notes',
    lifecycleTagsLabel: 'Lifecycle Tags (Select all that apply)',
    qaNoteLabel: 'QA / Supervisor Review Note',
    approveBtn: 'Approve',
    flagBtn: 'Flag Issue',
    editZiyaraBtn: 'Edit Ziyara & 9 Tags',
    transferBtn: 'Transfer',
    deleteStudentConfirm: 'Remove this student and their weekly tracking records permanently?',
    manualWeeklySectionTitle: 'Weekly Attendance, 9 Status Tags & Ziyara (Manual Entry)',
    manualReportEntryBtn: 'Write / Add Entry',
    manualCategoryModalTitle: 'Supervisor Manual Entry for Category',
    existingStudentChoice: 'Select Existing Student',
    newStudentChoice: 'Write New Student Name',
    selectStudentPrompt: 'Select a student...',
    linkStatusLabel: 'Class Link Status',

    reportsDashboardTitle: 'Automated 11-Category Weekly & Monthly Reports',
    reportsDashboardDesc:
      'Groups weekly and monthly records across all 11 Alfewz Quran Center categories (with direct supervisor manual entry for categories 1–9), ready for PDF print and CSV export.',
    noStudentsInCategory: 'No students matched this category for the selected period.',
    studentsCountLabel: 'students',

    transferTitle: 'Supervisor Handover & Transfer Log',
    transferDesc:
      'Every handover logs From Supervisor, To Supervisor, Transfer Date, and Reason, updating the receiving supervisor dashboard immediately.',
    fromSupervisor: 'From Supervisor',
    toSupervisor: 'To Supervisor',
    transferDate: 'Transfer Date',
    transferReason: 'Transfer Reason',
    recordedBy: 'Recorded By',
    confirmTransferBtn: 'Confirm Handover & Transfer',
    noTransfersYet: 'No supervisor transfers recorded for this period.',

    qaQueueTitle: 'QA Review Queue (Unaddressed NL / Unvisited Absent A)',
    qaQueueEmpty: 'All NL and Absent (A) follow-ups are currently resolved.',
    auditLogTitle: 'Immutable Audit Log',
    auditLogDesc:
      'All time changes, Ustaz changes, supervisor transfers, and QA approvals are permanently logged with timestamp and user name.',
    badgeUnaddressedNl: 'Unaddressed NL',
    badgeUnvisitedA: 'Unvisited No-Show (A)',

    payrollTitle: 'Finance Payroll, Commission & Penalty Calculation',
    payrollDesc:
      'Calculates Ustaz and Supervisor metrics from QA-approved Present (P) days, Khatm completions, Qaida completions, returned students, and QA alerts.',
    ratesSettingsTitle: 'Commission & Penalty Rates',
    ratePerPresentDay: 'Per Approved Present Day (P)',
    rateKhatmBonus: 'Quran Khatm Bonus',
    rateQaidaBonus: 'Qaida Completion Bonus',
    rateReturnBonus: 'Returned Student Bonus',
    rateQaPenalty: 'QA Flag / NL Penalty',
    saveRatesBtn: 'Save Rates',
    ustazPayrollTitle: 'Ustaz Commission & Attendance Summary',
    supervisorPayrollTitle: 'Supervisor Retention & Commission Summary',
    colVerifiedDays: 'Approved Days (P)',
    colKhatm: 'Khatm',
    colQaida: 'Qaida',
    colReturned: 'Returned',
    colQaAlerts: 'QA Alerts',
    colEstimatedPay: 'Calculated Total',

    staffRegistryTitle: 'Staff & Supervisor Registry + Direct Links',
    staffRegistryDesc:
      'Register supervisors and staff by name to issue private direct-login links (no passwords required).',
    addStaffBtn: 'Register Staff / Supervisor',
    editStaffTitle: 'Edit Staff Member',
    staffNameLabel: 'Full Name *',
    staffRoleLabel: 'Role',
    staffBranchLabel: 'Section / Branch',
    staffPhoneLabel: 'Phone',
    saveStaffAndLink: 'Register & Generate Link',
    copyLink: 'Copy URL',
    copyInvite: 'Copy Name & Link',
    openLink: 'Open',
    rotateLink: 'Rotate Link',
    rotateLinkConfirm: 'Generating a new link immediately invalidates the old one. Continue?',
    linkCopied: 'Personal direct URL copied to clipboard.',
    inviteCopied: 'Staff name and direct invite link copied to clipboard.',
    pauseAccess: 'Pause',
    resumeAccess: 'Activate',
    active: 'Active',
    paused: 'Paused',
    neverActive: 'Not yet opened',
    deleteStaffConfirm: 'Remove this staff member permanently?',

    settingsTitle: 'Owner Settings',
    changePasscodeTitle: 'Change Owner Passcode',
    currentPasscode: 'Current Passcode',
    newPasscode: 'New Passcode',
    updatePasscodeBtn: 'Update Passcode',
    passcodeUpdated: 'Owner passcode updated successfully.',
    isolationSummaryTitle: 'Role Isolation & Data Security',
    isolationSummaryDesc:
      'Each supervisor authenticates via their unique token link and is strictly scoped server-side to view and update only their own assigned students.',
    backupTitle: 'Full Data Backup & Restore (JSON)',
    backupDesc:
      'Save or restore all supervisors (with their existing invite links), students, weekly records, handovers, and audit logs in one portable file.',
    downloadBackupBtn: 'Download Full Backup (.json)',
    restoreBackupBtn: 'Restore Backup (.json)',
    backupRestoredMsg: 'Full backup restored successfully.',
    freeHostingTitle: 'Deploy 100% Free Without a Dollar Card',
    freeHostingStep1:
      '1. Export/Download this project (render.yaml and .node-version are already preconfigured for Node 22).',
    freeHostingStep2:
      '2. Connect it to Render.com Free Plan (no credit/dollar card required) to get your permanent public center URL.',
    freeHostingStep3:
      '3. Click "Download Full Backup (.json)" regularly so your student records and supervisor links are always safely backed up.',
    invalidLinkTitle: 'Access Link Invalid or Paused',
    invalidLinkDesc: 'Please request a fresh direct access link from the Alfewz Quran Center Owner or Admin.',
    backToHome: 'Back to Portal Home',
    cancel: 'Cancel',
    saveChanges: 'Save Changes',
    edit: 'Edit',
    delete: 'Delete',
    confirmDelete: 'Yes, Delete',
    noStudentsFound: 'No students found for this week or filter.',
    loadingWorkspace: 'Loading Alfewz Quran Center workspace...',
  },
} as const;

export function buildStaffDirectUrl(accessToken: string): string {
  return `${window.location.origin}/?c=${encodeURIComponent(accessToken)}`;
}

export function buildInviteMessage(
  name: string,
  role: StaffRole,
  accessToken: string,
  lang: Lang,
): string {
  const url = buildStaffDirectUrl(accessToken);
  const roleLabel = ROLE_LABELS[lang][role];
  if (lang === 'am') {
    return `ሰላም ${name} (${roleLabel})፣ የአልፈውዝ ቁርአን ማዕከል (Alfewz Quran Center) የግል መግቢያ ሊንክዎ ይህ ነው። ያለ ምንም ፓስዎርድ ቀጥታ በመግባት የራስዎን ተማሪዎች እና ሳምንታዊ ሪፖርት መከታተል ይችላሉ (ለሌላ ሰው አያጋሩ):\n${url}`;
  }
  return `Assalamu Alaikum ${name} (${roleLabel}), here is your personal Alfewz Quran Center portal link. Open it to enter directly without a password (strictly scoped to your role; do not share):\n${url}`;
}
