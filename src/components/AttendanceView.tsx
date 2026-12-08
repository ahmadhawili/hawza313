import { Check, CheckCircle2, Clock, Save, UserCheck } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useHawza } from '../context/HawzaContext';
import { AttendanceStatus } from '../types/hawza';
import {
  computeAttendanceSummary,
  formatShortDate,
  getAttendanceLabel,
  getTodayISO,
} from '../utils/calculations';

const STATUS_OPTIONS: Array<{
  value: AttendanceStatus;
  label: string;
  activeClass: string;
}> = [
  {
    value: 'present',
    label: 'حاضر',
    activeClass: 'bg-emerald-800 text-white border-emerald-800',
  },
  {
    value: 'excused',
    label: 'غائب بعذر',
    activeClass: 'bg-amber-700 text-white border-amber-700',
  },
  {
    value: 'unexcused',
    label: 'غائب بدون عذر',
    activeClass: 'bg-red-700 text-white border-red-700',
  },
  {
    value: 'late',
    label: 'متأخر',
    activeClass: 'bg-slate-800 text-white border-slate-800',
  },
];

export const AttendanceView: React.FC = () => {
  const { db, currentUser, saveAttendanceBatch } = useHawza();

  const sortedLevels = useMemo(
    () => [...db.levels].sort((a, b) => a.order - b.order),
    [db.levels],
  );

  const accessibleSubjects = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'teacher') {
      return db.subjects.filter((s) => s.teacherIds.includes(currentUser.id));
    }
    if (currentUser.role === 'student') {
      return db.subjects.filter((s) => s.levelId === currentUser.levelId);
    }
    return db.subjects;
  }, [db.subjects, currentUser]);

  const [mode, setMode] = useState<'rollcall' | 'stats'>('rollcall');
  const [filterLevelId, setFilterLevelId] = useState<string>('all');
  const filteredSubjects = useMemo(() => {
    if (filterLevelId === 'all') return accessibleSubjects;
    return accessibleSubjects.filter((s) => s.levelId === filterLevelId);
  }, [accessibleSubjects, filterLevelId]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    () => accessibleSubjects[0]?.id || '',
  );
  const [selectedDate, setSelectedDate] = useState<string>(getTodayISO());
  const [draftStatuses, setDraftStatuses] = useState<
    Record<string, { status: AttendanceStatus; note: string }>
  >({});
  const [savedNotice, setSavedNotice] = useState(false);

  // Student filter state
  const [studentSubjectFilter, setStudentSubjectFilter] = useState<string>('all');

  useEffect(() => {
    if (
      filteredSubjects.length > 0 &&
      !filteredSubjects.some((s) => s.id === selectedSubjectId)
    ) {
      setSelectedSubjectId(filteredSubjects[0].id);
    }
  }, [filteredSubjects, selectedSubjectId]);

  const activeSubject =
    db.subjects.find((s) => s.id === selectedSubjectId) || null;

  const classStudents = useMemo(() => {
    if (!activeSubject) return [];
    return db.users
      .filter(
        (u) =>
          u.role === 'student' &&
          u.active &&
          u.levelId === activeSubject.levelId,
      )
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'ar'));
  }, [db.users, activeSubject]);

  // Populate draft from existing records whenever subject/date changes
  useEffect(() => {
    if (!activeSubject) return;
    const nextDraft: Record<string, { status: AttendanceStatus; note: string }> =
      {};
    for (const st of classStudents) {
      const existing = db.attendance.find(
        (a) =>
          a.studentId === st.id &&
          a.subjectId === activeSubject.id &&
          a.date === selectedDate,
      );
      nextDraft[st.id] = {
        status: existing ? existing.status : 'present',
        note: existing?.note || '',
      };
    }
    setDraftStatuses(nextDraft);
    setSavedNotice(false);
  }, [activeSubject, selectedDate, classStudents, db.attendance]);

  if (!currentUser) return null;

  // STUDENT VIEW
  if (currentUser.role === 'student') {
    const myRecords = db.attendance
      .filter((a) => {
        if (a.studentId !== currentUser.id) return false;
        if (
          studentSubjectFilter !== 'all' &&
          a.subjectId !== studentSubjectFilter
        )
          return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));

    const summary = computeAttendanceSummary(myRecords);

    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              سجل الحضور والمواظبة الشخصي
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              متابعة أيام الحضور والغياب والتأخير عبر جميع المواد المقررة.
            </p>
          </div>
          <select
            value={studentSubjectFilter}
            onChange={(e) => setStudentSubjectFilter(e.target.value)}
            aria-label="تصفية حسب المادة"
            className="min-h-[44px] sm:w-64 rounded-xl border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="all">جميع المواد الدراسية</option>
            {accessibleSubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500">نسبة الالتزام</div>
            <div className="mt-1.5 text-2xl font-bold font-mono-num text-emerald-900">
              {summary.commitmentRate}%
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500">حاضر</div>
            <div className="mt-1.5 text-2xl font-bold font-mono-num text-emerald-700">
              {summary.present}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500">غائب بعذر</div>
            <div className="mt-1.5 text-2xl font-bold font-mono-num text-amber-700">
              {summary.excused}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500">غائب بدون عذر</div>
            <div className="mt-1.5 text-2xl font-bold font-mono-num text-red-700">
              {summary.unexcused}
            </div>
          </div>
          <div className="col-span-2 lg:col-span-1 bg-white border border-slate-200 rounded-2xl p-4">
            <div className="text-xs text-slate-500">متأخر</div>
            <div className="mt-1.5 text-2xl font-bold font-mono-num text-slate-800">
              {summary.late}
            </div>
          </div>
        </div>

        {/* Attendance Log Table */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-medium">التاريخ</th>
                  <th className="py-3 px-4 font-medium">المادة الدراسية</th>
                  <th className="py-3 px-4 font-medium">الحالة</th>
                  <th className="py-3 px-4 font-medium">ملاحظة المدرس</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myRecords.map((rec) => {
                  const subName =
                    db.subjects.find((s) => s.id === rec.subjectId)?.name || '—';
                  const statusColor =
                    rec.status === 'present'
                      ? 'text-emerald-700'
                      : rec.status === 'excused'
                        ? 'text-amber-700'
                        : rec.status === 'unexcused'
                          ? 'text-red-700'
                          : 'text-slate-700';

                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-num text-xs text-slate-700 whitespace-nowrap">
                        {formatShortDate(rec.date)}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {subName}
                      </td>
                      <td className={`py-3 px-4 text-xs font-bold ${statusColor}`}>
                        {getAttendanceLabel(rec.status)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {rec.note || '—'}
                      </td>
                    </tr>
                  );
                })}
                {myRecords.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-sm text-slate-500">
                      لا توجد سجلات حضور مسجلة حتى الآن.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // TEACHER & ADMIN VIEW
  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setDraftStatuses((prev) => ({
      ...prev,
      [studentId]: {
        status,
        note: prev[studentId]?.note || '',
      },
    }));
    setSavedNotice(false);
  };

  const handleNoteChange = (studentId: string, note: string) => {
    setDraftStatuses((prev) => ({
      ...prev,
      [studentId]: {
        status: prev[studentId]?.status || 'present',
        note,
      },
    }));
    setSavedNotice(false);
  };

  const handleMarkAllPresent = () => {
    const next: Record<string, { status: AttendanceStatus; note: string }> = {};
    for (const st of classStudents) {
      next[st.id] = {
        status: 'present',
        note: draftStatuses[st.id]?.note || '',
      };
    }
    setDraftStatuses(next);
    setSavedNotice(false);
  };

  const handleSaveRollCall = () => {
    if (!activeSubject || classStudents.length === 0) return;
    const payload = classStudents.map((st) => ({
      studentId: st.id,
      subjectId: activeSubject.id,
      levelId: activeSubject.levelId,
      date: selectedDate,
      status: draftStatuses[st.id]?.status || 'present',
      note: draftStatuses[st.id]?.note || '',
    }));
    saveAttendanceBatch(payload);
    setSavedNotice(true);
  };

  // Recorded dates for quick past-date jump
  const recordedDatesForSubject = useMemo(() => {
    if (!activeSubject) return [];
    const dates = new Set(
      db.attendance
        .filter((a) => a.subjectId === activeSubject.id)
        .map((a) => a.date),
    );
    return Array.from(dates).sort((a, b) => b.localeCompare(a));
  }, [db.attendance, activeSubject]);

  const classAttendanceRecords = activeSubject
    ? db.attendance.filter((a) => a.subjectId === activeSubject.id)
    : [];
  const overallClassSummary = computeAttendanceSummary(classAttendanceRecords);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            نظام الحضور والغياب والمواظبة
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            تسجيل الحضور اليومي أو تعديل السجلات السابقة ومراجعة إحصائيات المواظبة.
          </p>
        </div>

        {/* Mode Segmented Control */}
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setMode('rollcall')}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium transition-colors ${
              mode === 'rollcall'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            تسجيل وتعديل الحضور
          </button>
          <button
            type="button"
            onClick={() => setMode('stats')}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium transition-colors ${
              mode === 'stats'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ملخص مواظبة الصف
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        {currentUser.role === 'admin' && (
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              المستوى العلمي
            </label>
            <select
              value={filterLevelId}
              onChange={(e) => setFilterLevelId(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="all">جميع المستويات</option>
              {sortedLevels.map((lvl) => (
                <option key={lvl.id} value={lvl.id}>
                  {lvl.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div
          className={
            currentUser.role === 'admin' ? 'md:col-span-4' : 'md:col-span-7'
          }
        >
          <label className="block text-xs font-medium text-slate-600 mb-1">
            المادة / الحصة
          </label>
          <select
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
          >
            {filteredSubjects.map((sub) => {
              const lvl = db.levels.find((l) => l.id === sub.levelId);
              return (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({lvl?.name || ''})
                </option>
              );
            })}
          </select>
        </div>

        {mode === 'rollcall' && (
          <div
            className={
              currentUser.role === 'admin' ? 'md:col-span-4' : 'md:col-span-5'
            }
          >
            <label className="block text-xs font-medium text-slate-600 mb-1">
              تاريخ الحصة (يمكن اختيار تاريخ سابق)
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono-num"
            />
          </div>
        )}
      </div>

      {mode === 'rollcall' ? (
        <>
          {/* Quick Previous Dates Strip */}
          {recordedDatesForSubject.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <span className="text-xs text-slate-500 whitespace-nowrap shrink-0 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>تواريخ مسجلة:</span>
              </span>
              {recordedDatesForSubject.slice(0, 7).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDate(d)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-mono-num border whitespace-nowrap shrink-0 transition-colors ${
                    selectedDate === d
                      ? 'bg-emerald-800 text-white border-emerald-800'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          )}

          {/* Roll Call Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleMarkAllPresent}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 inline-flex items-center gap-2"
            >
              <UserCheck className="w-4 h-4 text-emerald-800" />
              <span>تحديد الجميع حاضر</span>
            </button>

            <button
              type="button"
              onClick={handleSaveRollCall}
              className="min-h-[46px] px-5 rounded-xl bg-emerald-800 text-white text-sm font-semibold hover:bg-emerald-900 inline-flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>حفظ سجل الحضور</span>
            </button>
          </div>

          {savedNotice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                تم حفظ سجل الحضور والغياب لتاريخ {selectedDate} بنجاح.
              </span>
            </div>
          )}

          {/* Student Touch Roll Call Cards */}
          <div className="space-y-3">
            {classStudents.map((st) => {
              const currentDraft = draftStatuses[st.id] || {
                status: 'present' as AttendanceStatus,
                note: '',
              };

              return (
                <div
                  key={st.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {st.fullName}
                      </div>
                      <div className="text-xs text-slate-500 font-mono-num">
                        رقم {st.code}
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-slate-600">
                      {getAttendanceLabel(currentDraft.status)}
                    </span>
                  </div>

                  {/* 4 Touch-friendly status buttons */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {STATUS_OPTIONS.map((opt) => {
                      const isActive = currentDraft.status === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => handleStatusChange(st.id, opt.value)}
                          className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                            isActive
                              ? opt.activeClass
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <input
                    type="text"
                    value={currentDraft.note}
                    onChange={(e) => handleNoteChange(st.id, e.target.value)}
                    placeholder="ملاحظة مختصرة عند الحاجة (مثال: سبب التأخر أو العذر)..."
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>
              );
            })}

            {classStudents.length === 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
                لا يوجد طلاب مسجلون في مستوى هذه المادة.
              </div>
            )}
          </div>
        </>
      ) : (
        /* Class Attendance Statistics */
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-xs text-slate-500">نسبة الالتزام العامة للصف</div>
              <div className="mt-1.5 text-2xl font-bold font-mono-num text-emerald-900">
                {overallClassSummary.commitmentRate}%
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-xs text-slate-500">إجمالي الحضور</div>
              <div className="mt-1.5 text-2xl font-bold font-mono-num text-emerald-700">
                {overallClassSummary.present}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-xs text-slate-500">غياب بعذر / تأخير</div>
              <div className="mt-1.5 text-2xl font-bold font-mono-num text-amber-700">
                {overallClassSummary.excused + overallClassSummary.late}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-xs text-slate-500">غياب بدون عذر</div>
              <div className="mt-1.5 text-2xl font-bold font-mono-num text-red-700">
                {overallClassSummary.unexcused}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 font-medium">الطالب</th>
                    <th className="py-3 px-4 font-medium">حاضر</th>
                    <th className="py-3 px-4 font-medium">بعذر</th>
                    <th className="py-3 px-4 font-medium">بدون عذر</th>
                    <th className="py-3 px-4 font-medium">متأخر</th>
                    <th className="py-3 px-4 font-medium">نسبة الحضور</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classStudents.map((st) => {
                    const recs = classAttendanceRecords.filter(
                      (r) => r.studentId === st.id,
                    );
                    const sum = computeAttendanceSummary(recs);
                    return (
                      <tr key={st.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-medium text-slate-900">
                          {st.fullName}
                        </td>
                        <td className="py-3 px-4 font-mono-num text-emerald-700 font-semibold">
                          {sum.present}
                        </td>
                        <td className="py-3 px-4 font-mono-num text-amber-700">
                          {sum.excused}
                        </td>
                        <td className="py-3 px-4 font-mono-num text-red-700">
                          {sum.unexcused}
                        </td>
                        <td className="py-3 px-4 font-mono-num text-slate-700">
                          {sum.late}
                        </td>
                        <td className="py-3 px-4 font-mono-num font-bold text-slate-900">
                          {sum.commitmentRate}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
