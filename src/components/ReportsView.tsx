import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useHawza } from '../context/HawzaContext';
import {
  computeAttendanceSummary,
  computeStudentOverallGPA,
  computeStudentSubjectSummary,
  formatArabicDate,
  formatShortDate,
  getAppreciationGrade,
  getTodayISO,
} from '../utils/calculations';

type ReportType = 'transcript' | 'class_grades' | 'attendance_sheet';

export const ReportsView: React.FC = () => {
  const { db, currentUser, currentPermissions } = useHawza();

  const availableReportTypes = useMemo(() => {
    const list: Array<{ id: ReportType; label: string }> = [];
    if (currentPermissions?.canPrintTranscripts || currentUser?.role === 'admin') {
      list.push({ id: 'transcript', label: 'إفادة إنجاز طالب' });
    }
    if (
      currentPermissions?.canPrintClassSheets ||
      currentUser?.role === 'teacher' ||
      currentUser?.role === 'admin'
    ) {
      list.push({ id: 'class_grades', label: 'كشف علامات الصف' });
      list.push({ id: 'attendance_sheet', label: 'كشف الحضور والغياب' });
    }
    return list;
  }, [currentPermissions, currentUser]);

  const [reportType, setReportType] = useState<ReportType>(
    () => availableReportTypes[0]?.id || 'transcript',
  );

  useEffect(() => {
    if (
      availableReportTypes.length > 0 &&
      !availableReportTypes.some((r) => r.id === reportType)
    ) {
      setReportType(availableReportTypes[0].id);
    }
  }, [availableReportTypes, reportType]);

  const students = useMemo(
    () =>
      db.users
        .filter((u) => u.role === 'student')
        .sort((a, b) => a.fullName.localeCompare(b.fullName, 'ar')),
    [db.users],
  );

  const accessibleSubjects = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'teacher') {
      return db.subjects.filter((s) => s.teacherIds.includes(currentUser.id));
    }
    return db.subjects;
  }, [db.subjects, currentUser]);

  const [selectedStudentId, setSelectedStudentId] = useState<string>(() => {
    if (currentUser?.role === 'student') return currentUser.id;
    return students[0]?.id || '';
  });

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    () => accessibleSubjects[0]?.id || '',
  );
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  useEffect(() => {
    if (currentUser?.role === 'student') {
      setSelectedStudentId(currentUser.id);
    }
  }, [currentUser]);

  useEffect(() => {
    if (
      accessibleSubjects.length > 0 &&
      !accessibleSubjects.some((s) => s.id === selectedSubjectId)
    ) {
      setSelectedSubjectId(accessibleSubjects[0].id);
    }
  }, [accessibleSubjects, selectedSubjectId]);

  const handlePrint = () => {
    window.print();
  };

  const todayFormatted = formatArabicDate(getTodayISO());

  // Transcript data
  const transcriptStudent =
    db.users.find((u) => u.id === selectedStudentId) || students[0] || null;
  const transcriptLevel = transcriptStudent?.levelId
    ? db.levels.find((l) => l.id === transcriptStudent.levelId)
    : null;
  const transcriptSubjects = transcriptStudent
    ? db.subjects.filter((s) => s.levelId === transcriptStudent.levelId)
    : [];
  const transcriptGPA = transcriptStudent
    ? computeStudentOverallGPA(
        transcriptStudent.id,
        transcriptSubjects,
        db.grades,
        db.bonuses,
        db.settings.passingScore,
      )
    : null;
  const transcriptAttendance = transcriptStudent
    ? computeAttendanceSummary(
        db.attendance.filter((a) => a.studentId === transcriptStudent.id),
      )
    : null;

  // Class sheet data
  const activeSubject =
    db.subjects.find((s) => s.id === selectedSubjectId) || null;
  const activeLevel = activeSubject
    ? db.levels.find((l) => l.id === activeSubject.levelId)
    : null;
  const subjectTeachers = activeSubject
    ? activeSubject.teacherIds
        .map((tid) => db.users.find((u) => u.id === tid)?.fullName)
        .filter(Boolean)
        .join('، ')
    : '';
  const classStudents = activeSubject
    ? students.filter((s) => s.levelId === activeSubject.levelId)
    : [];

  // Attendance sheet filtered records
  const filteredAttendance = useMemo(() => {
    if (!activeSubject) return [];
    return db.attendance.filter((a) => {
      if (a.subjectId !== activeSubject.id) return false;
      if (dateFrom && a.date < dateFrom) return false;
      if (dateTo && a.date > dateTo) return false;
      return true;
    });
  }, [db.attendance, activeSubject, dateFrom, dateTo]);

  const handleExportCsv = () => {
    const escapeCell = (val: string | number) => {
      const s = String(val ?? '');
      if (s.includes(',') || s.includes('"') || s.includes('\n')) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };

    const rows: Array<Array<string | number>> = [];
    let filename = `hawza-report-${getTodayISO()}.csv`;

    if (reportType === 'transcript' && transcriptStudent) {
      filename = `transcript-${transcriptStudent.code}-${getTodayISO()}.csv`;
      rows.push(['اسم الطالب', transcriptStudent.fullName, 'المستوى', transcriptLevel?.name || '']);
      rows.push(['المادة الدراسية', 'تفاصيل الامتحانات', 'المعدل', 'الإضافي', 'النهائي', 'الحالة']);
      transcriptSubjects.forEach((sub) => {
        const sum = computeStudentSubjectSummary(
          transcriptStudent.id,
          sub.id,
          db.grades,
          db.bonuses,
          db.settings.passingScore,
        );
        const examsText = sum.entries
          .map((e) => `${e.examName?.trim() || 'تقييم'}: ${e.score}/${e.maxScore}`)
          .join(' | ');
        rows.push([
          sub.name,
          examsText || '—',
          sum.examAverage !== null ? `${sum.examAverage}%` : '—',
          sum.bonusAmount,
          sum.finalScore !== null ? `${sum.finalScore}%` : '—',
          sum.statusLabel,
        ]);
      });
    } else if (reportType === 'class_grades' && activeSubject) {
      filename = `class-grades-${activeSubject.id}-${getTodayISO()}.csv`;
      rows.push([
        'م',
        'الرقم',
        'اسم الطالب',
        'العلامات المدخلة',
        'المعدل',
        'الإضافي',
        'النهائي',
        'الحالة',
      ]);
      classStudents.forEach((st, idx) => {
        const sum = computeStudentSubjectSummary(
          st.id,
          activeSubject.id,
          db.grades,
          db.bonuses,
          db.settings.passingScore,
        );
        const examsText = sum.entries
          .map((e) => (e.examName?.trim() ? `${e.examName}: ${e.score}` : `${e.score}`))
          .join(' | ');
        rows.push([
          idx + 1,
          st.code,
          st.fullName,
          examsText || '—',
          sum.examAverage !== null ? `${sum.examAverage}%` : '—',
          sum.bonusAmount,
          sum.finalScore !== null ? `${sum.finalScore}%` : '—',
          sum.statusLabel,
        ]);
      });
    } else if (reportType === 'attendance_sheet' && activeSubject) {
      filename = `attendance-${activeSubject.id}-${getTodayISO()}.csv`;
      rows.push([
        'م',
        'الرقم',
        'اسم الطالب',
        'الحصص',
        'حاضر',
        'بعذر',
        'بدون عذر',
        'متأخر',
        'نسبة الالتزام',
      ]);
      classStudents.forEach((st, idx) => {
        const recs = filteredAttendance.filter((a) => a.studentId === st.id);
        const sum = computeAttendanceSummary(recs);
        rows.push([
          idx + 1,
          st.code,
          st.fullName,
          sum.total,
          sum.present,
          sum.excused,
          sum.unexcused,
          sum.late,
          `${sum.commitmentRate}%`,
        ]);
      });
    }

    if (rows.length === 0) return;
    const csvContent =
      '\uFEFF' + rows.map((row) => row.map(escapeCell).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!currentUser) return null;

  return (
    <div className="space-y-5">
      {/* Control Toolbar (hidden on print) */}
      <div className="no-print bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit">
            {availableReportTypes.map((rt) => (
              <button
                key={rt.id}
                type="button"
                onClick={() => setReportType(rt.id)}
                className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  reportType === rt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {rt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[46px] px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 text-emerald-800" />
              <span>تصدير Excel (CSV)</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[46px] px-5 rounded-xl bg-emerald-800 text-white text-sm font-semibold hover:bg-emerald-900 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة / حفظ PDF</span>
            </button>
          </div>
        </div>

        {/* Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {reportType === 'transcript' && currentUser.role !== 'student' && (
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                اختر الطالب لإصدار الإفادة
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                {students.map((st) => {
                  const lvl = db.levels.find((l) => l.id === st.levelId)?.name;
                  return (
                    <option key={st.id} value={st.id}>
                      {st.fullName} — {lvl || ''} ({st.code})
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {reportType !== 'transcript' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                المادة والصف
              </label>
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                {accessibleSubjects.map((sub) => {
                  const lvl = db.levels.find((l) => l.id === sub.levelId)?.name;
                  return (
                    <option key={sub.id} value={sub.id}>
                      {sub.name} ({lvl || ''})
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {reportType === 'attendance_sheet' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  من تاريخ (اختياري)
                </label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  إلى تاريخ (اختياري)
                </label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono-num"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Printable Official Document Canvas */}
      <div className="print-only-container bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 max-w-4xl mx-auto text-slate-900">
        {/* Official Hawza Header */}
        <header className="border-b-2 border-emerald-900 pb-5 mb-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-center sm:text-right">
            <img
              src="/src/assets/images/hawza_emblem_1796662401864.jpg"
              alt="شعار الحوزة العلمية"
              referrerPolicy="no-referrer"
              className="w-16 h-16 object-contain border border-slate-200 rounded-lg p-1 bg-white shrink-0"
            />
            <div>
              <div className="text-xs font-semibold text-emerald-800">
                بسم الله الرحمن الرحيم
              </div>
              <h2 className="font-serif-hawza text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
                {db.settings.institutionName}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {db.settings.branchName} · {db.settings.academicYear}
              </p>
            </div>
          </div>

          <div className="text-xs text-slate-600 text-center sm:text-left shrink-0 space-y-1">
            <div>
              تاريخ الإصدار:{' '}
              <strong className="text-slate-900 tabular-nums">
                {todayFormatted}
              </strong>
            </div>
            <div>
              نوع الوثيقة:{' '}
              <strong className="text-emerald-900">
                {reportType === 'transcript'
                  ? 'إفادة إنجاز طالب'
                  : reportType === 'class_grades'
                    ? 'كشف علامات الصف'
                    : 'كشف الحضور والغياب'}
              </strong>
            </div>
          </div>
        </header>

        {/* 1. STUDENT TRANSCRIPT */}
        {reportType === 'transcript' && transcriptStudent && (
          <div className="space-y-6">
            <div className="text-center">
              <h3 className="font-serif-hawza text-2xl font-bold text-emerald-950 underline decoration-amber-600/60 underline-offset-8">
                إفادة إنجاز أكاديمي وتحصيل علمي
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border border-slate-300 rounded-xl p-4 bg-slate-50/50 text-sm">
              <div>
                <span className="text-slate-500">اسم الطالب: </span>
                <strong className="text-slate-900">
                  {transcriptStudent.fullName}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">رقم الطالب: </span>
                <strong className="font-mono-num text-slate-900">
                  {transcriptStudent.code}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">المستوى العلمي: </span>
                <strong className="text-slate-900">
                  {transcriptLevel?.name || 'غير محدد'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">تاريخ الانتساب: </span>
                <strong className="tabular-nums text-slate-900">
                  {formatArabicDate(transcriptStudent.joinDate)}
                </strong>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-slate-700">
              تشهد إدارة {db.settings.institutionName} بأن الطالب المذكور أعلاه منتظم في الدراسة الحوزوية للعام الدراسي {db.settings.academicYear}، وقد أتمّ المواد المقررة في مستواه العلمي وفق التفصيل الآتي:
            </p>

            {/* Grades Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs sm:text-sm border border-slate-300 border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300">
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      المادة الدراسية
                    </th>
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      تفاصيل الامتحانات
                    </th>
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      المعدل
                    </th>
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      إضافي
                    </th>
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      النتيجة النهائية
                    </th>
                    <th className="p-2.5 font-bold">التقدير / الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {transcriptSubjects.map((sub) => {
                    const sum = computeStudentSubjectSummary(
                      transcriptStudent.id,
                      sub.id,
                      db.grades,
                      db.bonuses,
                      db.settings.passingScore,
                    );
                    const examsText =
                      sum.entries.length > 0
                        ? sum.entries
                            .map(
                              (e) =>
                                `${e.examName?.trim() || 'تقييم'}: ${e.score}/${e.maxScore}`,
                            )
                            .join(' | ')
                        : 'لم ترصد بعد';

                    return (
                      <tr key={sub.id} className="border-b border-slate-200">
                        <td className="p-2.5 border-l border-slate-300 font-semibold">
                          {sub.name}
                        </td>
                        <td className="p-2.5 border-l border-slate-300 text-slate-700">
                          {examsText}
                        </td>
                        <td className="p-2.5 border-l border-slate-300 font-mono-num">
                          {sum.examAverage !== null ? `${sum.examAverage}%` : '—'}
                        </td>
                        <td className="p-2.5 border-l border-slate-300 font-mono-num">
                          {sum.bonusAmount !== 0
                            ? sum.bonusAmount > 0
                              ? `+${sum.bonusAmount}`
                              : sum.bonusAmount
                            : '0'}
                        </td>
                        <td className="p-2.5 border-l border-slate-300 font-mono-num font-bold">
                          {sum.finalScore !== null ? `${sum.finalScore}%` : '—'}
                        </td>
                        <td className="p-2.5 font-semibold">
                          <span
                            className={
                              sum.status === 'pass'
                                ? 'text-emerald-800'
                                : sum.status === 'fail'
                                  ? 'text-red-800'
                                  : 'text-slate-500'
                            }
                          >
                            {sum.statusLabel}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Overall & Attendance Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="border border-slate-300 rounded-xl p-4 space-y-1.5 text-sm">
                <div className="font-bold text-emerald-900">النتيجة العامة</div>
                <div className="flex justify-between">
                  <span className="text-slate-600">المعدل التراكمي العام:</span>
                  <strong className="font-mono-num">
                    {transcriptGPA?.gpa !== null ? `${transcriptGPA?.gpa}%` : '—'}
                  </strong>
                </div>
                    <div className="flex justify-between">
                  <span className="text-slate-600">التقدير العام:</span>
                  <strong className="text-emerald-900">
                    {getAppreciationGrade(
                      transcriptGPA?.gpa ?? null,
                      db.settings.passingScore,
                    )}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">المواد المجتازة:</span>
                  <strong className="font-mono-num">
                    {transcriptGPA?.passedCount} من {transcriptGPA?.totalSubjects}
                  </strong>
                </div>
              </div>

              <div className="border border-slate-300 rounded-xl p-4 space-y-1.5 text-sm">
                <div className="font-bold text-emerald-900">ملخص الحضور والمواظبة</div>
                <div className="flex justify-between">
                  <span className="text-slate-600">نسبة الالتزام بالحضور:</span>
                  <strong className="font-mono-num">
                    {transcriptAttendance?.commitmentRate}%
                  </strong>
                </div>
                <div className="flex justify-between text-xs text-slate-600 tabular-nums">
                  <span>حضور: {transcriptAttendance?.present}</span>
                  <span>بعذر: {transcriptAttendance?.excused}</span>
                  <span>بدون عذر: {transcriptAttendance?.unexcused}</span>
                  <span>تأخر: {transcriptAttendance?.late}</span>
                </div>
              </div>
            </div>

            {/* Signature & Official Stamp */}
            <footer className="pt-8 mt-6 border-t border-slate-300 grid grid-cols-3 gap-4 text-center text-xs sm:text-sm">
              <div>
                <div className="font-bold text-slate-800">
                  {db.settings.academicAffairsTitle || 'الشؤون التعليمية'}
                </div>
                {db.settings.academicAffairsName && (
                  <div className="mt-1.5 text-xs text-slate-600">
                    {db.settings.academicAffairsName}
                  </div>
                )}
                <div className="mt-8 text-slate-400">التوقيع: ........................</div>
              </div>
              <div>
                <div className="font-bold text-slate-800">الختم الرسمي</div>
                <div className="mt-4 mx-auto w-24 h-24 rounded-full border-2 border-dashed border-slate-300 flex items-center justify-center text-[11px] text-slate-500 px-2 text-center leading-tight">
                  {db.settings.stampLabel || 'ختم الحوزة العلمية'}
                </div>
              </div>
              <div>
                <div className="font-bold text-slate-800">
                  {db.settings.deanTitle || 'مدير الحوزة العلمية'}
                </div>
                <div className="mt-1.5 text-xs text-slate-700 font-medium">
                  {db.settings.deanName}
                </div>
                <div className="mt-6 text-slate-400">التوقيع: ........................</div>
              </div>
            </footer>
          </div>
        )}

        {/* 2. CLASS GRADES SHEET */}
        {reportType === 'class_grades' && activeSubject && (
          <div className="space-y-6">
            <div className="text-center">
              <h3 className="font-serif-hawza text-2xl font-bold text-emerald-950">
                كشف علامات الصف والنتائج النهائية
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border border-slate-300 rounded-xl p-4 bg-slate-50/50 text-xs sm:text-sm">
              <div>
                <span className="text-slate-500">المستوى العلمي: </span>
                <strong>{activeLevel?.name}</strong>
              </div>
              <div>
                <span className="text-slate-500">المادة الدراسية: </span>
                <strong>{activeSubject.name}</strong>
              </div>
              <div>
                <span className="text-slate-500">مدرس المادة: </span>
                <strong>{subjectTeachers || '—'}</strong>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs sm:text-sm border border-slate-300 border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300">
                    <th className="p-2.5 border-l border-slate-300 font-bold">م</th>
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      الرقم
                    </th>
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      اسم الطالب
                    </th>
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      العلامات المدخلة
                    </th>
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      المعدل
                    </th>
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      إضافي
                    </th>
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      النهائي
                    </th>
                    <th className="p-2.5 font-bold">النتيجة</th>
                  </tr>
                </thead>
                <tbody>
                  {classStudents.map((st, idx) => {
                    const sum = computeStudentSubjectSummary(
                      st.id,
                      activeSubject.id,
                      db.grades,
                      db.bonuses,
                      db.settings.passingScore,
                    );
                    const examsText =
                      sum.entries.length > 0
                        ? sum.entries
                            .map((e) =>
                              e.examName?.trim()
                                ? `${e.examName}: ${e.score}`
                                : `${e.score}`,
                            )
                            .join(' | ')
                        : '—';

                    return (
                      <tr key={st.id} className="border-b border-slate-200">
                        <td className="p-2.5 border-l border-slate-300 font-mono-num">
                          {idx + 1}
                        </td>
                        <td className="p-2.5 border-l border-slate-300 font-mono-num">
                          {st.code}
                        </td>
                        <td className="p-2.5 border-l border-slate-300 font-semibold">
                          {st.fullName}
                        </td>
                        <td className="p-2.5 border-l border-slate-300 text-slate-700">
                          {examsText}
                        </td>
                        <td className="p-2.5 border-l border-slate-300 font-mono-num">
                          {sum.examAverage !== null ? `${sum.examAverage}%` : '—'}
                        </td>
                        <td className="p-2.5 border-l border-slate-300 font-mono-num">
                          {sum.bonusAmount !== 0
                            ? sum.bonusAmount > 0
                              ? `+${sum.bonusAmount}`
                              : sum.bonusAmount
                            : '0'}
                        </td>
                        <td className="p-2.5 border-l border-slate-300 font-mono-num font-bold">
                          {sum.finalScore !== null ? `${sum.finalScore}%` : '—'}
                        </td>
                        <td className="p-2.5 font-semibold">
                          <span
                            className={
                              sum.status === 'pass'
                                ? 'text-emerald-800'
                                : sum.status === 'fail'
                                  ? 'text-red-800'
                                  : 'text-slate-500'
                            }
                          >
                            {sum.statusLabel}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {classStudents.length === 0 && (
                    <tr>
                      <td colSpan={8} className="p-6 text-center text-slate-500">
                        لا يوجد طلاب في هذا الصف.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <footer className="pt-8 mt-6 border-t border-slate-300 grid grid-cols-3 gap-4 text-center text-xs sm:text-sm">
              <div>
                <div className="font-bold text-slate-800">توقيع مدرس المادة</div>
                <div className="mt-2 text-xs text-slate-600">
                  {subjectTeachers || '—'}
                </div>
                <div className="mt-8 text-slate-400">........................</div>
              </div>
              <div>
                <div className="font-bold text-slate-800">ختم الإدارة</div>
                <div className="mt-4 mx-auto w-24 h-24 rounded-full border-2 border-dashed border-slate-300 flex items-center justify-center text-[11px] text-slate-500 px-2 text-center leading-tight">
                  {db.settings.stampLabel || 'ختم الحوزة العلمية'}
                </div>
              </div>
              <div>
                <div className="font-bold text-slate-800">
                  {db.settings.deanTitle || 'مدير الحوزة العلمية'}
                </div>
                <div className="mt-1.5 text-xs text-slate-700 font-medium">
                  {db.settings.deanName}
                </div>
                <div className="mt-6 text-slate-400">........................</div>
              </div>
            </footer>
          </div>
        )}

        {/* 3. ATTENDANCE SHEET */}
        {reportType === 'attendance_sheet' && activeSubject && (
          <div className="space-y-6">
            <div className="text-center">
              <h3 className="font-serif-hawza text-2xl font-bold text-emerald-950">
                كشف الحضور والغياب والمواظبة
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border border-slate-300 rounded-xl p-4 bg-slate-50/50 text-xs sm:text-sm">
              <div>
                <span className="text-slate-500">الصف / المستوى: </span>
                <strong>{activeLevel?.name}</strong>
              </div>
              <div>
                <span className="text-slate-500">المادة الدراسية: </span>
                <strong>{activeSubject.name}</strong>
              </div>
              <div>
                <span className="text-slate-500">المدرس: </span>
                <strong>{subjectTeachers || '—'}</strong>
              </div>
              <div>
                <span className="text-slate-500">الفترة الزمنية: </span>
                <strong className="font-mono-num">
                  {dateFrom || dateTo
                    ? `${dateFrom ? formatShortDate(dateFrom) : 'البداية'} — ${
                        dateTo ? formatShortDate(dateTo) : 'الآن'
                      }`
                    : 'كامل الفصل الدراسي'}
                </strong>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs sm:text-sm border border-slate-300 border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300">
                    <th className="p-2.5 border-l border-slate-300 font-bold">م</th>
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      الرقم
                    </th>
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      اسم الطالب
                    </th>
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      الحصص
                    </th>
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      حاضر
                    </th>
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      بعذر
                    </th>
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      بدون عذر
                    </th>
                    <th className="p-2.5 border-l border-slate-300 font-bold">
                      متأخر
                    </th>
                    <th className="p-2.5 font-bold">نسبة الالتزام</th>
                  </tr>
                </thead>
                <tbody>
                  {classStudents.map((st, idx) => {
                    const recs = filteredAttendance.filter(
                      (a) => a.studentId === st.id,
                    );
                    const sum = computeAttendanceSummary(recs);

                    return (
                      <tr key={st.id} className="border-b border-slate-200">
                        <td className="p-2.5 border-l border-slate-300 font-mono-num">
                          {idx + 1}
                        </td>
                        <td className="p-2.5 border-l border-slate-300 font-mono-num">
                          {st.code}
                        </td>
                        <td className="p-2.5 border-l border-slate-300 font-semibold">
                          {st.fullName}
                        </td>
                        <td className="p-2.5 border-l border-slate-300 font-mono-num">
                          {sum.total}
                        </td>
                        <td className="p-2.5 border-l border-slate-300 font-mono-num text-emerald-800 font-semibold">
                          {sum.present}
                        </td>
                        <td className="p-2.5 border-l border-slate-300 font-mono-num text-amber-800">
                          {sum.excused}
                        </td>
                        <td className="p-2.5 border-l border-slate-300 font-mono-num text-red-800">
                          {sum.unexcused}
                        </td>
                        <td className="p-2.5 border-l border-slate-300 font-mono-num">
                          {sum.late}
                        </td>
                        <td className="p-2.5 font-mono-num font-bold">
                          {sum.commitmentRate}%
                        </td>
                      </tr>
                    );
                  })}
                  {classStudents.length === 0 && (
                    <tr>
                      <td colSpan={9} className="p-6 text-center text-slate-500">
                        لا توجد بيانات حضور في هذا الصف.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <footer className="pt-8 mt-6 border-t border-slate-300 grid grid-cols-3 gap-4 text-center text-xs sm:text-sm">
              <div>
                <div className="font-bold text-slate-800">توقيع مدرس المادة</div>
                <div className="mt-2 text-xs text-slate-600">
                  {subjectTeachers || '—'}
                </div>
                <div className="mt-8 text-slate-400">........................</div>
              </div>
              <div>
                <div className="font-bold text-slate-800">
                  {db.settings.stampLabel || 'ختم الحوزة'}
                </div>
                <div className="mt-4 mx-auto w-20 h-20 rounded-full border-2 border-dashed border-slate-300 flex items-center justify-center text-[11px] text-slate-400">
                  الختم
                </div>
              </div>
              <div>
                <div className="font-bold text-slate-800">
                  {db.settings.academicAffairsTitle || 'مسؤول المتابعة'}
                </div>
                {db.settings.academicAffairsName && (
                  <div className="mt-2 text-xs text-slate-600">
                    {db.settings.academicAffairsName}
                  </div>
                )}
                <div className="mt-8 text-slate-400">........................</div>
              </div>
            </footer>
          </div>
        )}

        {availableReportTypes.length === 0 && (
          <div className="p-10 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
            <FileSpreadsheet className="w-8 h-8 text-slate-400" />
            <span>لا تملك صلاحية عرض التقارير حالياً.</span>
          </div>
        )}
      </div>
    </div>
  );
};
