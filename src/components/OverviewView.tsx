import {
  AlertCircle,
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ClipboardCheck,
  Edit2,
  FileCheck2,
  FileSpreadsheet,
  GraduationCap,
  Layers,
  NotebookPen,
  Users,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { useHawza } from '../context/HawzaContext';
import {
  computeAttendanceSummary,
  computeStudentOverallGPA,
  computeStudentSubjectSummary,
  formatArabicDate,
  getAppreciationGrade,
  getRoleLabel,
} from '../utils/calculations';

export const OverviewView: React.FC = () => {
  const { db, currentUser, setActiveTab, updateSettings } = useHawza();
  const [quickEditOpen, setQuickEditOpen] = useState(false);
  const [editInstitutionName, setEditInstitutionName] = useState('');
  const [editBranchName, setEditBranchName] = useState('');
  const [editDeanTitle, setEditDeanTitle] = useState('');
  const [editDeanName, setEditDeanName] = useState('');
  const [editAcademicYear, setEditAcademicYear] = useState('');

  if (!currentUser) return null;

  const openQuickEdit = () => {
    setEditInstitutionName(db.settings.institutionName);
    setEditBranchName(db.settings.branchName);
    setEditDeanTitle(db.settings.deanTitle || 'مدير الحوزة العلمية');
    setEditDeanName(db.settings.deanName);
    setEditAcademicYear(db.settings.academicYear);
    setQuickEditOpen(true);
  };

  const handleQuickEditSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      institutionName: editInstitutionName.trim() || 'الحوزة العلمية',
      branchName: editBranchName.trim(),
      deanTitle: editDeanTitle.trim() || 'مدير الحوزة العلمية',
      deanName: editDeanName.trim(),
      academicYear: editAcademicYear.trim(),
    });
    setQuickEditOpen(false);
  };

  const sortedLevels = [...db.levels].sort((a, b) => a.order - b.order);
  const students = db.users.filter((u) => u.role === 'student' && u.active);
  const teachers = db.users.filter((u) => u.role === 'teacher' && u.active);

  const visibleAnnouncements = [...db.announcements]
    .filter((a) => {
      if (currentUser.role === 'admin') return true;
      if (a.targetRole !== 'all' && a.targetRole !== currentUser.role) return false;
      if (
        currentUser.role === 'student' &&
        a.targetLevelId &&
        a.targetLevelId !== currentUser.levelId
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.createdAt.localeCompare(a.createdAt);
    })
    .slice(0, 3);

  const pendingLeavesCount = db.leaveRequests.filter((l) => l.status === 'pending').length;

  const renderAnnouncementsAndShortcuts = () => (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Bell className="w-4 h-4 text-emerald-800" />
            <span>آخر التبليغات والإعلانات</span>
          </h3>
          <button
            type="button"
            onClick={() => setActiveTab('announcements')}
            className="text-xs font-semibold text-emerald-800 hover:text-emerald-900 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>عرض الكل</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="divide-y divide-slate-100">
          {visibleAnnouncements.map((ann) => (
            <div key={ann.id} className="px-5 py-3.5 hover:bg-slate-50/70">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900 truncate">
                  {ann.title}
                </h4>
                <span
                  className={`text-[11px] font-semibold whitespace-nowrap ${
                    ann.priority === 'urgent'
                      ? 'text-red-700'
                      : ann.priority === 'important'
                        ? 'text-amber-700'
                        : 'text-slate-500'
                  }`}
                >
                  {ann.priority === 'urgent'
                    ? 'عاجل'
                    : ann.priority === 'important'
                      ? 'مهم'
                      : 'إعلان'}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                {ann.body}
              </p>
              <div className="mt-1.5 text-[11px] text-slate-500 flex items-center gap-1.5">
                <span>{ann.authorName}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatArabicDate(ann.createdAt)}</span>
              </div>
            </div>
          ))}
          {visibleAnnouncements.length === 0 && (
            <div className="p-6 text-center text-xs text-slate-500">
              لا توجد إعلانات أو تبليغات منشورة حالياً.
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            الخدمات الحوزوية السريعة
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            وصول مباشر إلى الجدول والمباحثة والإجازات ونسخ الأجهزة
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className="min-h-[56px] p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-emerald-50/60 hover:border-emerald-200 text-right transition-colors flex flex-col justify-between"
          >
            <CalendarDays className="w-4 h-4 text-emerald-800" />
            <span className="text-xs font-semibold text-slate-800 mt-2">
              الجدول الأسبوعي
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('assignments')}
            className="min-h-[56px] p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-emerald-50/60 hover:border-emerald-200 text-right transition-colors flex flex-col justify-between"
          >
            <NotebookPen className="w-4 h-4 text-emerald-800" />
            <span className="text-xs font-semibold text-slate-800 mt-2">
              التكاليف والمباحثة
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('leaves')}
            className="min-h-[56px] p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-emerald-50/60 hover:border-emerald-200 text-right transition-colors flex flex-col justify-between"
          >
            <FileCheck2 className="w-4 h-4 text-emerald-800" />
            <span className="text-xs font-semibold text-slate-800 mt-2">
              الإجازات والأعذار
              {currentUser.role !== 'student' && pendingLeavesCount > 0 && (
                <span className="text-amber-700 font-mono-num mr-1">
                  ({pendingLeavesCount})
                </span>
              )}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className="min-h-[56px] p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-emerald-50/60 hover:border-emerald-200 text-right transition-colors flex flex-col justify-between"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-800" />
            <span className="text-xs font-semibold text-slate-800 mt-2">
              {currentUser.role === 'student' ? 'إفادة الإنجاز' : 'الطباعة والإفادات'}
            </span>
          </button>
        </div>
      </div>
    </section>
  );

  if (currentUser.role === 'student') {
    const level = db.levels.find((l) => l.id === currentUser.levelId);
    const mySubjects = db.subjects.filter((s) => s.levelId === currentUser.levelId);
    const gpaStats = computeStudentOverallGPA(
      currentUser.id,
      mySubjects,
      db.grades,
      db.bonuses,
      db.settings.passingScore,
    );
    const myAttendance = db.attendance.filter((a) => a.studentId === currentUser.id);
    const attSummary = computeAttendanceSummary(myAttendance);

    return (
      <div className="space-y-6">
        {/* Student Identity Banner */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-emerald-800">
                الملف الأكاديمي للطالب
              </p>
              <h2 className="font-serif-hawza text-2xl font-bold text-slate-900 mt-1">
                {currentUser.fullName}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span>رقم الطالب: <strong className="font-mono-num text-slate-900">{currentUser.code}</strong></span>
                <span aria-hidden="true">·</span>
                <span>المستوى العلمي: <strong className="text-slate-900">{level?.name || 'غير محدد'}</strong></span>
                <span aria-hidden="true">·</span>
                <span>تاريخ الانتساب: <span className="tabular-nums">{formatArabicDate(currentUser.joinDate)}</span></span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>طباعة إفادة الإنجاز</span>
            </button>
          </div>
        </section>

        {/* KPI Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <div className="text-xs text-slate-500">المعدل العام</div>
            <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-emerald-900">
              {gpaStats.gpa !== null ? `${gpaStats.gpa}%` : '—'}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              التقدير: <strong className="text-slate-700">{getAppreciationGrade(gpaStats.gpa, db.settings.passingScore)}</strong>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <div className="text-xs text-slate-500">المواد المجتازة</div>
            <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-slate-900">
              {gpaStats.passedCount} / {gpaStats.totalSubjects}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              حد النجاح: <span className="font-mono-num">{db.settings.passingScore}%</span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <div className="text-xs text-slate-500">نسبة الالتزام بالحضور</div>
            <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-slate-900">
              {attSummary.commitmentRate}%
            </div>
            <div className="mt-1 text-xs text-slate-500 tabular-nums">
              {attSummary.present} حضور من {attSummary.total} حصة
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <div className="text-xs text-slate-500">الغيابات المسجلة</div>
            <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-slate-900">
              {attSummary.excused + attSummary.unexcused}
            </div>
            <div className="mt-1 text-xs text-slate-500 tabular-nums">
              {attSummary.excused} بعذر · {attSummary.unexcused} بدون عذر
            </div>
          </div>
        </section>

        {/* Subjects Summary */}
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h3 className="text-base font-bold text-slate-900">
              ملخص المواد والنتائج الحالية
            </h3>
            <button
              type="button"
              onClick={() => setActiveTab('grades')}
              className="text-xs font-semibold text-emerald-800 hover:text-emerald-900 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>التفاصيل الكاملة</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-medium">المادة الدراسية</th>
                  <th className="py-3 px-4 font-medium">المدرس</th>
                  <th className="py-3 px-4 font-medium">الامتحانات</th>
                  <th className="py-3 px-4 font-medium">المعدل النهائي</th>
                  <th className="py-3 px-4 font-medium">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mySubjects.map((sub) => {
                  const summary = computeStudentSubjectSummary(
                    currentUser.id,
                    sub.id,
                    db.grades,
                    db.bonuses,
                    db.settings.passingScore,
                  );
                  const teacherNames = sub.teacherIds
                    .map((tid) => db.users.find((u) => u.id === tid)?.fullName)
                    .filter(Boolean)
                    .join('، ');

                  return (
                    <tr key={sub.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-medium text-slate-900">
                        {sub.name}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 text-xs">
                        {teacherNames || '—'}
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-slate-700">
                        {summary.examCount}
                      </td>
                      <td className="py-3.5 px-4 font-mono-num font-semibold text-slate-900">
                        {summary.finalScore !== null ? `${summary.finalScore}%` : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold">
                        <span
                          className={
                            summary.status === 'pass'
                              ? 'text-emerald-700'
                              : summary.status === 'fail'
                                ? 'text-red-700'
                                : 'text-slate-500'
                          }
                        >
                          {summary.statusLabel}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {mySubjects.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                      لا توجد مواد مسجلة في هذا المستوى حالياً.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {renderAnnouncementsAndShortcuts()}
      </div>
    );
  }

  if (currentUser.role === 'teacher') {
    const mySubjects = db.subjects.filter((s) =>
      s.teacherIds.includes(currentUser.id),
    );
    const mySubjectIds = new Set(mySubjects.map((s) => s.id));
    const myLevelIds = new Set(mySubjects.map((s) => s.levelId));
    const myStudentsCount = students.filter(
      (st) => st.levelId && myLevelIds.has(st.levelId),
    ).length;
    const myAttSummary = computeAttendanceSummary(
      db.attendance.filter((a) => mySubjectIds.has(a.subjectId)),
    );

    return (
      <div className="space-y-6">
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-emerald-800">
              بوابة الأستاذ والمدرس
            </p>
            <h2 className="font-serif-hawza text-2xl font-bold text-slate-900 mt-1">
              {currentUser.fullName}
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              {currentUser.specialization || 'التدريس الحوزوي'} · العام الدراسي {db.settings.academicYear}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('grades')}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>رصد العلامات</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('attendance')}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <CalendarCheck className="w-4 h-4" />
              <span>تسجيل الحضور</span>
            </button>
          </div>
        </section>

        <section className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <div className="text-xs text-slate-500">المواد المسندة إليّ</div>
            <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-emerald-900">
              {mySubjects.length}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              عبر {myLevelIds.size} مستويات علمية
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <div className="text-xs text-slate-500">الطلاب في صفوفي</div>
            <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-slate-900">
              {myStudentsCount}
            </div>
            <div className="mt-1 text-xs text-slate-500">طالب نشط</div>
          </div>

          <div className="col-span-2 lg:col-span-1 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <div className="text-xs text-slate-500">نسبة الحضور في موادي</div>
            <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-slate-900">
              {myAttSummary.commitmentRate}%
            </div>
            <div className="mt-1 text-xs text-slate-500 tabular-nums">
              من إجمالي {myAttSummary.total} سجل حضور
            </div>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">
              المواد والصفوف المسندة إليكم
            </h3>
            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className="text-xs font-semibold text-emerald-800 hover:text-emerald-900 whitespace-nowrap"
            >
              طباعة الكشوف
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {mySubjects.map((sub) => {
              const lvl = db.levels.find((l) => l.id === sub.levelId);
              const classStudents = students.filter((s) => s.levelId === sub.levelId);
              return (
                <div
                  key={sub.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {sub.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span>{lvl?.name || '—'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{classStudents.length} طالب</span>
                      {sub.textbook && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>الكتاب: {sub.textbook}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('grades')}
                      className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      العلامات
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('attendance')}
                      className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      الحضور
                    </button>
                  </div>
                </div>
              );
            })}
            {mySubjects.length === 0 && (
              <div className="p-8 text-center text-sm text-slate-500">
                لم يتم إسناد أي مواد دراسية لحسابكم حتى الآن.
              </div>
            )}
          </div>
        </section>

        {renderAnnouncementsAndShortcuts()}
      </div>
    );
  }

  // ADMIN OVERVIEW
  const overallAttendance = computeAttendanceSummary(db.attendance);
  const allGradedSummaries = students.flatMap((st) =>
    db.subjects
      .filter((s) => s.levelId === st.levelId)
      .map((sub) =>
        computeStudentSubjectSummary(
          st.id,
          sub.id,
          db.grades,
          db.bonuses,
          db.settings.passingScore,
        ),
      ),
  );
  const evaluated = allGradedSummaries.filter((s) => s.finalScore !== null);
  const passRate =
    evaluated.length > 0
      ? Math.round(
          (evaluated.filter((s) => s.status === 'pass').length / evaluated.length) *
            100,
        )
      : 100;

  const studentInsights = students.map((st) => {
    const stSubjects = db.subjects.filter((s) => s.levelId === st.levelId);
    const gpa = computeStudentOverallGPA(
      st.id,
      stSubjects,
      db.grades,
      db.bonuses,
      db.settings.passingScore,
    );
    const att = computeAttendanceSummary(
      db.attendance.filter((a) => a.studentId === st.id),
    );
    const hasFailed = stSubjects.some((sub) => {
      const s = computeStudentSubjectSummary(
        st.id,
        sub.id,
        db.grades,
        db.bonuses,
        db.settings.passingScore,
      );
      return s.status === 'fail';
    });
    const levelName = db.levels.find((l) => l.id === st.levelId)?.name || '';
    return { student: st, gpa: gpa.gpa, att, hasFailed, levelName };
  });

  const honorsStudents = studentInsights
    .filter((item) => item.gpa !== null && item.gpa >= 90)
    .sort((a, b) => (b.gpa ?? 0) - (a.gpa ?? 0))
    .slice(0, 4);

  const atRiskStudents = studentInsights
    .filter((item) => item.hasFailed || (item.att.total > 0 && item.att.commitmentRate < 75))
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Institution Header */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-emerald-800">
            {db.settings.branchName}
          </p>
          <h2 className="font-serif-hawza text-2xl font-bold text-slate-900 mt-1">
            {db.settings.institutionName}
          </h2>
          <div className="mt-1.5 text-xs text-slate-600 flex flex-wrap items-center gap-2">
            <span>العام الدراسي: {db.settings.academicYear}</span>
            <span aria-hidden="true">·</span>
            <span>
              {db.settings.deanTitle || 'مدير الحوزة العلمية'}:{' '}
              <strong className="text-slate-900">{db.settings.deanName}</strong>
            </span>
            <button
              type="button"
              onClick={openQuickEdit}
              className="inline-flex items-center gap-1 text-emerald-800 font-semibold hover:underline mr-1"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>تعديل الاسم والبيانات</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('grades')}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>إدارة العلامات</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>الطباعة والإفادات</span>
          </button>
        </div>
      </section>

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>إجمالي الطلاب</span>
            <GraduationCap className="w-4 h-4 text-emerald-800" />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-slate-900">
            {students.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            موزعون على <span className="font-mono-num">{sortedLevels.length}</span> مستويات
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>المدرسون والمواد</span>
            <BookOpen className="w-4 h-4 text-emerald-800" />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-slate-900">
            {teachers.length} / {db.subjects.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            مدرس · مادة دراسية
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>نسبة الالتزام والحضور</span>
            <CalendarCheck className="w-4 h-4 text-emerald-800" />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-emerald-900">
            {overallAttendance.commitmentRate}%
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            من أصل {overallAttendance.total} سجل حضور
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>معدل النجاح العام</span>
            <Users className="w-4 h-4 text-emerald-800" />
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono-num text-slate-900">
            {passRate}%
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {evaluated.length} تقييم مادة مكتمل
          </div>
        </div>
      </section>

      {/* Two-Column Split: Levels Distribution & Audit Log */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-800" />
              <span>توزيع الطلاب والمواد حسب المستوى العلمي</span>
            </h3>
            <button
              type="button"
              onClick={() => setActiveTab('levels')}
              className="text-xs font-semibold text-emerald-800 hover:text-emerald-900 whitespace-nowrap"
            >
              إدارة المستويات
            </button>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {sortedLevels.map((lvl) => {
              const lvlStudents = students.filter((s) => s.levelId === lvl.id).length;
              const lvlSubjects = db.subjects.filter((s) => s.levelId === lvl.id).length;
              const pct =
                students.length > 0
                  ? Math.round((lvlStudents / students.length) * 100)
                  : 0;
              return (
                <div key={lvl.id} className="px-5 py-3.5 hover:bg-slate-50/70">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {lvl.order}. {lvl.name}
                      </div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">
                        {lvl.description}
                      </div>
                    </div>
                    <div className="text-left shrink-0">
                      <div className="text-sm font-bold font-mono-num text-emerald-900">
                        {lvlStudents} طالب
                      </div>
                      <div className="text-xs text-slate-500 font-mono-num">
                        {lvlSubjects} مواد · {pct}%
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-emerald-700 rounded-full transition-all"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">
              سجل التحديثات الأخيرة
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">
              آخر {Math.min(8, db.auditLogs.length)} عمليات
            </span>
          </div>

          <div className="divide-y divide-slate-100 flex-1 overflow-y-auto max-h-[420px]">
            {db.auditLogs.slice(0, 8).map((log) => (
              <div key={log.id} className="px-5 py-3">
                <p className="text-xs font-medium text-slate-800 leading-relaxed">
                  {log.summary}
                </p>
                <div className="mt-1 text-[11px] text-slate-500 flex items-center gap-1.5">
                  <span>{log.actorName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{getRoleLabel(log.actorRole)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {formatArabicDate(log.timestamp)}
                  </span>
                </div>
              </div>
            ))}
            {db.auditLogs.length === 0 && (
              <div className="p-8 text-center text-xs text-slate-500">
                لا توجد تحديثات مسجلة بعد.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Academic Honors & Early Warning Insights */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-emerald-800" />
              <span>لوحة التفوق العلمي (ممتاز ٩٠٪ فأعلى)</span>
            </h3>
            <button
              type="button"
              onClick={() => setActiveTab('accounts')}
              className="text-xs font-semibold text-emerald-800 hover:underline"
            >
              ملفات الطلاب
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {honorsStudents.map((item) => (
              <div
                key={item.student.id}
                className="px-5 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {item.student.fullName}
                  </div>
                  <div className="text-xs text-slate-500">
                    {item.levelName} · التزام {item.att.commitmentRate}%
                  </div>
                </div>
                <div className="text-left shrink-0 font-mono-num">
                  <div className="text-sm font-bold text-emerald-800">
                    {item.gpa}%
                  </div>
                  <div className="text-[11px] text-slate-500">ممتاز</div>
                </div>
              </div>
            ))}
            {honorsStudents.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-500">
                سيظهر هنا الطلاب المتفوقون بمعدل ٩٠٪ فأعلى فور رصد العلامات.
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-700" />
              <span>مؤشر المتابعة المبكرة (الحضور أو التعثر)</span>
            </h3>
            <button
              type="button"
              onClick={() => setActiveTab('attendance')}
              className="text-xs font-semibold text-emerald-800 hover:underline"
            >
              مراجعة الحضور
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {atRiskStudents.map((item) => (
              <div
                key={item.student.id}
                className="px-5 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {item.student.fullName}
                  </div>
                  <div className="text-xs text-slate-500">
                    {item.levelName} ·{' '}
                    {item.hasFailed ? 'يحتاج متابعة في العلامات' : 'انخفاض نسبة الحضور'}
                  </div>
                </div>
                <div className="text-left shrink-0 font-mono-num text-xs">
                  <div className="font-bold text-amber-800">
                    حضور {item.att.commitmentRate}%
                  </div>
                  <div className="text-slate-500">
                    معدل {item.gpa !== null ? `${item.gpa}%` : '—'}
                  </div>
                </div>
              </div>
            ))}
            {atRiskStudents.length === 0 && (
              <div className="p-6 text-center text-xs text-emerald-800 font-medium">
                ممتاز — جميع الطلاب ضمن المعدل ونسبة الالتزام المطلوبة حالياً.
              </div>
            )}
          </div>
        </div>
      </section>

      {renderAnnouncementsAndShortcuts()}

      {/* Quick Edit Director & Institution Modal */}
      {quickEditOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                تعديل اسم مدير الحوزة والبيانات الأساسية
              </h3>
              <button
                type="button"
                onClick={() => setQuickEditOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-800 rounded-lg"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleQuickEditSave} className="space-y-3.5">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  اسم الحوزة العلمية
                </label>
                <input
                  type="text"
                  value={editInstitutionName}
                  onChange={(e) => setEditInstitutionName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  القسم / الإدارة
                </label>
                <input
                  type="text"
                  value={editBranchName}
                  onChange={(e) => setEditBranchName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  المسمى الوظيفي لمدير الحوزة
                </label>
                <input
                  type="text"
                  value={editDeanTitle}
                  onChange={(e) => setEditDeanTitle(e.target.value)}
                  placeholder="مثال: مدير الحوزة العلمية"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  اسم مدير الحوزة
                </label>
                <input
                  type="text"
                  value={editDeanName}
                  onChange={(e) => setEditDeanName(e.target.value)}
                  placeholder="اكتب اسم مدير الحوزة الكامل"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  العام الدراسي
                </label>
                <input
                  type="text"
                  value={editAcademicYear}
                  onChange={(e) => setEditAcademicYear(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                />
              </div>
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900"
                >
                  حفظ التعديلات
                </button>
                <button
                  type="button"
                  onClick={() => setQuickEditOpen(false)}
                  className="min-h-[46px] px-4 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
