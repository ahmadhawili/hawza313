import { ArrowDown, ArrowUp, ArrowUpRight, Edit2, Plus, Trash2, Users, X } from 'lucide-react';
import React, { useState } from 'react';
import { useHawza } from '../context/HawzaContext';
import { AcademicLevel } from '../types/hawza';

export const LevelsView: React.FC = () => {
  const { db, addLevel, updateLevel, moveLevel, deleteLevel, promoteLevelStudents } = useHawza();
  const [selectedLevelId, setSelectedLevelId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLevel, setEditingLevel] = useState<AcademicLevel | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [feedbackError, setFeedbackError] = useState('');
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [targetLevelId, setTargetLevelId] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  const sortedLevels = [...db.levels].sort((a, b) => a.order - b.order);

  const openAddModal = () => {
    setEditingLevel(null);
    setName('');
    setDescription('');
    setModalOpen(true);
  };

  const openEditModal = (lvl: AcademicLevel) => {
    setEditingLevel(lvl);
    setName(lvl.name);
    setDescription(lvl.description);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editingLevel) {
      updateLevel(editingLevel.id, { name, description });
    } else {
      addLevel({ name, description });
    }
    setModalOpen(false);
  };

  const handleDelete = (lvl: AcademicLevel) => {
    setFeedbackError('');
    const res = deleteLevel(lvl.id);
    if (!res.ok && res.error) {
      setFeedbackError(res.error);
    } else if (selectedLevelId === lvl.id) {
      setSelectedLevelId(null);
    }
  };

  const inspectedLevel =
    sortedLevels.find((l) => l.id === selectedLevelId) || sortedLevels[0] || null;
  const inspectedStudents = inspectedLevel
    ? db.users.filter((u) => u.role === 'student' && u.levelId === inspectedLevel.id)
    : [];
  const inspectedSubjects = inspectedLevel
    ? db.subjects.filter((s) => s.levelId === inspectedLevel.id)
    : [];

  const otherLevels = inspectedLevel
    ? sortedLevels.filter((l) => l.id !== inspectedLevel.id)
    : [];

  const openPromoteModal = () => {
    if (!inspectedLevel || otherLevels.length === 0 || inspectedStudents.length === 0) return;
    const nextLevel =
      sortedLevels.find((l) => l.order > inspectedLevel.order) || otherLevels[0];
    setTargetLevelId(nextLevel.id);
    setSelectedStudentIds(inspectedStudents.map((s) => s.id));
    setPromoteOpen(true);
  };

  const toggleStudentSelection = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId],
    );
  };

  const handlePromoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectedLevel || !targetLevelId || selectedStudentIds.length === 0) return;
    promoteLevelStudents(inspectedLevel.id, targetLevelId, selectedStudentIds);
    setPromoteOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            المستويات العلمية والصفوف الحوزوية
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            إدارة تسلسل المستويات العلمية وعرض أعداد الطلاب والمواد في كل مرحلة.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="min-h-[44px] px-4 rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة مستوى جديد</span>
        </button>
      </div>

      {feedbackError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 flex items-center justify-between gap-3"
        >
          <span>{feedbackError}</span>
          <button
            type="button"
            onClick={() => setFeedbackError('')}
            className="text-red-700 hover:text-red-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Levels List */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
          {sortedLevels.map((lvl, idx) => {
            const studentCount = db.users.filter(
              (u) => u.role === 'student' && u.levelId === lvl.id,
            ).length;
            const subjectCount = db.subjects.filter(
              (s) => s.levelId === lvl.id,
            ).length;
            const isSelected = inspectedLevel?.id === lvl.id;

            return (
              <div
                key={lvl.id}
                className={`p-4 sm:px-5 transition-colors ${
                  isSelected ? 'bg-emerald-50/50' : 'hover:bg-slate-50/70'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedLevelId(lvl.id)}
                    className="text-right flex-1 min-w-0"
                  >
                    <div className="text-sm font-bold text-slate-900">
                      {lvl.order}. {lvl.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                      {lvl.description || 'لا يوجد وصف إضافي'}
                    </div>
                    <div className="mt-1.5 text-xs text-slate-600 flex items-center gap-2 font-mono-num">
                      <span className="text-emerald-800 font-semibold">
                        {studentCount} طالب
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{subjectCount} مواد دراسية</span>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveLevel(lvl.id, 'up')}
                      title="نقل لأعلى"
                      aria-label="نقل لأعلى"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sortedLevels.length - 1}
                      onClick={() => moveLevel(lvl.id, 'down')}
                      title="نقل لأسفل"
                      aria-label="نقل لأسفل"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-35"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(lvl)}
                      title="تعديل المستوى"
                      aria-label="تعديل المستوى"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(lvl)}
                      title="حذف المستوى"
                      aria-label="حذف المستوى"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {sortedLevels.length === 0 && (
            <div className="p-8 text-center text-sm text-slate-500">
              لا توجد مستويات مضافة بعد.
            </div>
          )}
        </div>

        {/* Selected Level Details Panel */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          {inspectedLevel ? (
            <>
              <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-emerald-800">
                    تفاصيل المستوى المحدد
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-0.5">
                    {inspectedLevel.name}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    {inspectedLevel.description}
                  </p>
                </div>
                {inspectedStudents.length > 0 && otherLevels.length > 0 && (
                  <button
                    type="button"
                    onClick={openPromoteModal}
                    className="min-h-[40px] px-3 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 text-xs font-semibold hover:bg-emerald-100 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    <span>ترقية طلاب المستوى</span>
                  </button>
                )}
              </div>

              <div className="p-5 space-y-5">
                <div>
                  <h4 className="text-xs font-bold text-slate-700 mb-2 flex items-center justify-between">
                    <span>الطلاب المسجلون ({inspectedStudents.length})</span>
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                  </h4>
                  {inspectedStudents.length > 0 ? (
                    <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                      {inspectedStudents.map((st) => (
                        <li
                          key={st.id}
                          className="px-3.5 py-2.5 text-xs flex items-center justify-between bg-white"
                        >
                          <span className="font-medium text-slate-800">
                            {st.fullName}
                          </span>
                          <span className="font-mono-num text-slate-500">
                            {st.code}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-500">
                      لا يوجد طلاب مسجلون في هذا المستوى حالياً.
                    </p>
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-bold text-slate-700 mb-2">
                    المواد المقررة ({inspectedSubjects.length})
                  </h4>
                  {inspectedSubjects.length > 0 ? (
                    <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                      {inspectedSubjects.map((sub) => (
                        <li
                          key={sub.id}
                          className="px-3.5 py-2.5 text-xs flex items-center justify-between bg-white"
                        >
                          <span className="font-medium text-slate-800">
                            {sub.name}
                          </span>
                          <span className="text-slate-500 font-mono-num">
                            {sub.weeklyHours} س/أسبوع
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-500">
                      لا توجد مواد مرتبطة بهذا المستوى حالياً.
                    </p>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="p-8 text-center text-sm text-slate-500">
              اختر مستوى لعرض تفاصيله.
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Level Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingLevel ? 'تعديل المستوى العلمي' : 'إضافة مستوى علمي جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-800 rounded-lg"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  اسم المستوى العلمي
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: المقدمات - السنة الرابعة"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  الوصف العلمي والمناهج
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="وصف موجز للكتب والمباحث المقررة في هذا المستوى"
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900"
                >
                  حفظ البيانات
                </button>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[46px] px-4 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Level Promotion Modal */}
      {promoteOpen && inspectedLevel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  ترقية طلاب نهاية العام
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  نقل الطلاب المحددين من «{inspectedLevel.name}» إلى مستوى جديد
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPromoteOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-800 rounded-lg"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePromoteSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  المستوى العلمي الجديد (الوجهة)
                </label>
                <select
                  value={targetLevelId}
                  onChange={(e) => setTargetLevelId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  required
                >
                  {otherLevels.map((lvl) => (
                    <option key={lvl.id} value={lvl.id}>
                      {lvl.order}. {lvl.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-slate-700">
                    اختر الطلاب للترقية ({selectedStudentIds.length} من {inspectedStudents.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedStudentIds(
                        selectedStudentIds.length === inspectedStudents.length
                          ? []
                          : inspectedStudents.map((s) => s.id),
                      )
                    }
                    className="text-xs font-semibold text-emerald-800 hover:text-emerald-900"
                  >
                    {selectedStudentIds.length === inspectedStudents.length
                      ? 'إلغاء تحديد الكل'
                      : 'تحديد الكل'}
                  </button>
                </div>

                <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-56 overflow-y-auto">
                  {inspectedStudents.map((st) => {
                    const checked = selectedStudentIds.includes(st.id);
                    return (
                      <label
                        key={st.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer hover:bg-slate-50"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleStudentSelection(st.id)}
                            className="w-4 h-4 accent-emerald-800 shrink-0"
                          />
                          <span className="text-sm font-medium text-slate-800 truncate">
                            {st.fullName}
                          </span>
                        </div>
                        <span className="text-xs font-mono-num text-slate-500 shrink-0">
                          {st.code}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={selectedStudentIds.length === 0 || !targetLevelId}
                  className="flex-1 min-h-[46px] rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900 disabled:opacity-45"
                >
                  تأكيد الترقية ({selectedStudentIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPromoteOpen(false)}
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
