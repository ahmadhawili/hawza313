import { Award, Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useHawza } from '../context/HawzaContext';
import { GradeEntry } from '../types/hawza';
import {
  computeStudentSubjectSummary,
  formatArabicDate,
  formatShortDate,
  getTodayISO,
} from '../utils/calculations';

export const GradesView: React.FC = () => {
  const {
    db,
    currentUser,
    addGrade,
    updateGrade,
    deleteGrade,
    upsertBonus,
  } = useHawza();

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

  const [filterLevelId, setFilterLevelId] = useState<string>('all');
  const filteredSubjects = useMemo(() => {
    if (filterLevelId === 'all') return accessibleSubjects;
    return accessibleSubjects.filter((s) => s.levelId === filterLevelId);
  }, [accessibleSubjects, filterLevelId]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    () => accessibleSubjects[0]?.id || '',
  );
  const [studentQuery, setStudentQuery] = useState('');

  useEffect(() => {
    if (
      filteredSubjects.length > 0 &&
      !filteredSubjects.some((s) => s.id === selectedSubjectId)
    ) {
      setSelectedSubjectId(filteredSubjects[0].id);
    }
  }, [filteredSubjects, selectedSubjectId]);

  // Grade Add/Edit Modal state
  const [gradeModalOpen, setGradeModalOpen] = useState(false);
  const [editingGrade, setEditingGrade] = useState<GradeEntry | null>(null);
  const [targetStudentId, setTargetStudentId] = useState('');
  const [score, setScore] = useState<string>('85');
  const [maxScore, setMaxScore] = useState<string>('100');
  const [examName, setExamName] = useState('');
  const [gradeDate, setGradeDate] = useState(getTodayISO());

  // Bonus Modal state
  const [bonusModalOpen, setBonusModalOpen] = useState(false);
  const [bonusStudentId, setBonusStudentId] = useState('');
  const [bonusValue, setBonusValue] = useState<string>('0');
  const [bonusReason, setBonusReason] = useState('');

  if (!currentUser) return null;

  // STUDENT VIEW
  if (currentUser.role === 'student') {
    const levelName =
      db.levels.find((l) => l.id === currentUser.levelId)?.name || 'غير محدد';

    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <h2 className="text-lg font-bold text-slate-900">
            سجل المواد والعلامات التفصيلي
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            المستوى العلمي: {levelName} · حد الاجتياز المعتمد:{' '}
            <span className="font-mono-num">{db.settings.passingScore}%</span>
          </p>
        </div>

        <div className="space-y-4">
          {accessibleSubjects.map((sub) => {
            const summary = computeStudentSubjectSummary(
              currentUser.id,
              sub.id,
              db.grades,
              db.bonuses,
              db.settings.passingScore,
            );
            const teachers = sub.teacherIds
              .map((tid) => db.users.find((u) => u.id === tid)?.fullName)
              .filter(Boolean)
              .join('، ');

            return (
              <section
                key={sub.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-slate-50/70">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {sub.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      المدرس: {teachers || '—'}
                      {sub.textbook ? ` · الكتاب: ${sub.textbook}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    <div className="text-right">
                      <span className="text-xs text-slate-500 block">
                        النتيجة النهائية
                      </span>
                      <span className="font-mono-num font-bold text-lg text-slate-900">
                        {summary.finalScore !== null ? `${summary.finalScore}%` : '—'}
                      </span>
                    </div>
                    <div
                      className={`text-xs font-bold ${
                        summary.status === 'pass'
                          ? 'text-emerald-700'
                          : summary.status === 'fail'
                            ? 'text-red-700'
                            : 'text-slate-500'
                      }`}
                    >
                      {summary.statusLabel}
                    </div>
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  {summary.entries.length > 0 ? (
                    <div className="space-y-3">
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                        {summary.entries.map((entry) => (
                          <div
                            key={entry.id}
                            className="px-4 py-3 flex items-center justify-between gap-3 bg-white text-sm"
                          >
                            <div>
                              <div className="font-medium text-slate-900">
                                {entry.examName?.trim() || 'تقييم عام'}
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                                {formatShortDate(entry.date)} · رصد: {entry.enteredByName}
                              </div>
                            </div>
                            <div className="font-mono-num font-bold text-slate-900">
                              {entry.score} / {entry.maxScore}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pt-1">
                        <span>
                          معدل الامتحانات:{' '}
                          <strong className="font-mono-num text-slate-900">
                            {summary.examAverage}%
                          </strong>
                        </span>
                        {summary.bonusAmount !== 0 && (
                          <span>
                            درجة إضافية / تعديل:{' '}
                            <strong
                              className={`font-mono-num ${
                                summary.bonusAmount > 0
                                  ? 'text-emerald-700'
                                  : 'text-red-700'
                              }`}
                            >
                              {summary.bonusAmount > 0
                                ? `+${summary.bonusAmount}`
                                : summary.bonusAmount}
                            </strong>
                            {summary.bonusReason ? ` (${summary.bonusReason})` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      لم تُرصد علامات في هذه المادة بعد.
                    </p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    );
  }

  // TEACHER & ADMIN VIEW
  const activeSubject =
    db.subjects.find((s) => s.id === selectedSubjectId) || null;
  const activeLevel = activeSubject
    ? db.levels.find((l) => l.id === activeSubject.levelId)
    : null;

  const classStudents = useMemo(() => {
    if (!activeSubject) return [];
    const q = studentQuery.trim().toLowerCase();
    return db.users
      .filter(
        (u) =>
          u.role === 'student' &&
          u.active &&
          u.levelId === activeSubject.levelId &&
          (!q ||
            u.fullName.toLowerCase().includes(q) ||
            u.code.toLowerCase().includes(q)),
      )
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'ar'));
  }, [db.users, activeSubject, studentQuery]);

  const openAddGradeModal = (studentId: string) => {
    setEditingGrade(null);
    setTargetStudentId(studentId);
    setScore('85');
    setMaxScore('100');
    setExamName('');
    setGradeDate(getTodayISO());
    setGradeModalOpen(true);
  };

  const openEditGradeModal = (entry: GradeEntry) => {
    setEditingGrade(entry);
    setTargetStudentId(entry.studentId);
    setScore(String(entry.score));
    setMaxScore(String(entry.maxScore));
    setExamName(entry.examName || '');
    setGradeDate(entry.date);
    setGradeModalOpen(true);
  };

  const handleSaveGrade = (e: React.FormEvent) => {
    e.preventDefault();
    const numericScore = Number(score);
    const numericMax = Math.max(1, Number(maxScore) || 100);
    if (Number.isNaN(numericScore) || numericScore < 0 || numericScore > numericMax) {
      return;
    }

    if (editingGrade) {
      updateGrade(editingGrade.id, {
        score: numericScore,
        maxScore: numericMax,
        examName,
        date: gradeDate,
      });
    } else if (activeSubject && targetStudentId) {
      addGrade({
        studentId: targetStudentId,
        subjectId: activeSubject.id,
        score: numericScore,
        maxScore: numericMax,
        examName,
        date: gradeDate,
      });
    }
    setGradeModalOpen(false);
  };

  const openBonusModal = (studentId: string) => {
    if (!activeSubject) return;
    const existing = db.bonuses.find(
      (b) => b.studentId === studentId && b.subjectId === activeSubject.id,
    );
    setBonusStudentId(studentId);
    setBonusValue(existing ? String(existing.bonusScore) : '0');
    setBonusReason(existing?.reason || '');
    setBonusModalOpen(true);
  };

  const handleSaveBonus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject || !bonusStudentId) return;
    const val = Number(bonusValue) || 0;
    upsertBonus({
      studentId: bonusStudentId,
      subjectId: activeSubject.id,
      bonusScore: val,
      reason: bonusReason,
    });
    setBonusModalOpen(false);
  };

  const gradeAuditLogs = db.auditLogs
    .filter((l) => l.category === 'grades')
    .slice(0, 6);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            إدارة العلامات والنتائج النهائية
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            إدخال علامات الامتحانات مع اسم اختياري للامتحان، وحساب المعدل النهائي مع الدرجات الإضافية تلقائياً.
          </p>
        </div>
      </div>

      {/* Subject & Filter Bar */}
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
            المادة الدراسية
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
            {filteredSubjects.length === 0 && (
              <option value="">لا توجد مواد متاحة</option>
            )}
          </select>
        </div>

        <div
          className={
            currentUser.role === 'admin' ? 'md:col-span-4' : 'md:col-span-5'
          }
        >
          <label className="block text-xs font-medium text-slate-600 mb-1">
            بحث عن طالب
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={studentQuery}
              onChange={(e) => setStudentQuery(e.target.value)}
              placeholder="اسم الطالب أو رقمه..."
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pr-10 pl-3 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Active Subject Banner */}
      {activeSubject && (
        <div className="bg-white border border-slate-200 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <div>
            المادة المختارة:{' '}
            <strong className="text-slate-900">{activeSubject.name}</strong>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span>الصف: {activeLevel?.name}</span>
          </div>
          <div>
            حد الاجتياز:{' '}
            <strong className="font-mono-num text-emerald-800">
              {db.settings.passingScore}%
            </strong>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span className="tabular-nums">{classStudents.length} طالب</span>
          </div>
        </div>
      )}

      {/* Students Grading List */}
      <div className="space-y-3">
        {classStudents.map((student) => {
          if (!activeSubject) return null;
          const summary = computeStudentSubjectSummary(
            student.id,
            activeSubject.id,
            db.grades,
            db.bonuses,
            db.settings.passingScore,
          );

          return (
            <div
              key={student.id}
              className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="text-base font-bold text-slate-900">
                    {student.fullName}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                    <span className="font-mono-num">رقم {student.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      معدل الامتحانات:{' '}
                      <strong className="font-mono-num text-slate-800">
                        {summary.examAverage !== null
                          ? `${summary.examAverage}%`
                          : '—'}
                      </strong>
                    </span>
                    {summary.bonusAmount !== 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-mono-num font-semibold ${
                            summary.bonusAmount > 0
                              ? 'text-emerald-700'
                              : 'text-red-700'
                          }`}
                        >
                          تعديل:{' '}
                          {summary.bonusAmount > 0
                            ? `+${summary.bonusAmount}`
                            : summary.bonusAmount}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>
                      النتيجة النهائية:{' '}
                      <strong className="font-mono-num text-slate-900">
                        {summary.finalScore !== null
                          ? `${summary.finalScore}%`
                          : '—'}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-bold ${
                        summary.status === 'pass'
                          ? 'text-emerald-700'
                          : summary.status === 'fail'
                            ? 'text-red-700'
                            : 'text-slate-500'
                      }`}
                    >
                      {summary.statusLabel}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openBonusModal(student.id)}
                    className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                  >
                    <Award className="w-4 h-4 text-amber-700" />
                    <span>بونص / تعديل</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openAddGradeModal(student.id)}
                    className="min-h-[44px] px-4 rounded-xl bg-emerald-800 text-white text-xs font-medium hover:bg-emerald-900 inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة علامة</span>
                  </button>
                </div>
              </div>

              {/* Recorded Exams List */}
              {summary.entries.length > 0 ? (
                <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
                  {summary.entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="px-3.5 py-2.5 bg-slate-50/50 flex items-center justify-between gap-3 text-xs sm:text-sm"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-800">
                          {entry.examName?.trim() || 'تقييم بدون مسمى'}
                        </span>
                        <span className="text-slate-400 mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-500 font-mono-num">
                          {formatShortDate(entry.date)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono-num font-bold text-slate-900 px-2">
                          {entry.score} / {entry.maxScore}
                        </span>
                        <button
                          type="button"
                          onClick={() => openEditGradeModal(entry)}
                          aria-label="تعديل العلامة"
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-white border border-transparent hover:border-slate-200"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteGrade(entry.id)}
                          aria-label="حذف العلامة"
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-slate-500 bg-slate-50 rounded-xl px-3.5 py-2.5">
                  لا توجد علامات مسجلة لهذا الطالب في هذه المادة بعد.
                </div>
              )}

              {summary.bonusReason && summary.bonusAmount !== 0 && (
                <div className="text-xs text-slate-600">
                  ملاحظة التعديل: {summary.bonusReason}
                </div>
              )}
            </div>
          );
        })}

        {classStudents.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
            لا يوجد طلاب مسجلون في هذا الصف أو لا توجد نتائج مطابقة للبحث.
          </div>
        )}
      </div>

      {/* Audit Log for Grades */}
      {gradeAuditLogs.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 text-sm font-bold text-slate-900">
            سجل تحديثات العلامات والدرجات الإضافية
          </div>
          <div className="divide-y divide-slate-100">
            {gradeAuditLogs.map((log) => (
              <div
                key={log.id}
                className="px-5 py-3 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
              >
                <span className="text-slate-800">{log.summary}</span>
                <span className="text-slate-500 tabular-nums shrink-0">
                  {log.actorName} · {formatArabicDate(log.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Add / Edit Grade Modal */}
      {gradeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingGrade ? 'تعديل العلامة' : 'إضافة علامة جديدة'}
              </h3>
              <button
                type="button"
                onClick={() => setGradeModalOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-800 rounded-lg"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGrade} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    الدرجة المستحقة
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={Number(maxScore) || 100}
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono-num"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    الدرجة العظمى
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={maxScore}
                    onChange={(e) => setMaxScore(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono-num"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  اسم الامتحان (اختياري)
                </label>
                <input
                  type="text"
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                  placeholder="مثال: امتحان شهري أول، مذاكرة، نهائي (أو اتركه فارغاً)"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  تاريخ التقييم
                </label>
                <input
                  type="date"
                  value={gradeDate}
                  onChange={(e) => setGradeDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono-num"
                  required
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900"
                >
                  حفظ العلامة
                </button>
                <button
                  type="button"
                  onClick={() => setGradeModalOpen(false)}
                  className="min-h-[46px] px-4 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bonus / Adjustment Modal */}
      {bonusModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                علامة إضافية / تعديل على المعدل
              </h3>
              <button
                type="button"
                onClick={() => setBonusModalOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-800 rounded-lg"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBonus} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  قيمة التعديل (مثال: 3 أو -2)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={-50}
                  max={50}
                  value={bonusValue}
                  onChange={(e) => setBonusValue(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono-num"
                  required
                />
                <p className="text-xs text-slate-500 mt-1">
                  تُضاف أو تُخصم مباشرة من معدل الامتحانات لحساب النتيجة النهائية (بحد أقصى 100).
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  سبب التعديل / الملاحظة
                </label>
                <input
                  type="text"
                  value={bonusReason}
                  onChange={(e) => setBonusReason(e.target.value)}
                  placeholder="مثال: درجات مشاركة ومواظبة، أو تعديل تقديري"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900"
                >
                  اعتماد التعديل
                </button>
                <button
                  type="button"
                  onClick={() => setBonusModalOpen(false)}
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
