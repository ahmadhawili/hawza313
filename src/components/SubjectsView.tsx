import { Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useHawza } from '../context/HawzaContext';
import { Subject } from '../types/hawza';

export const SubjectsView: React.FC = () => {
  const { db, addSubject, updateSubject, deleteSubject } = useHawza();
  const [filterLevelId, setFilterLevelId] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);

  const [name, setName] = useState('');
  const [levelId, setLevelId] = useState('');
  const [teacherIds, setTeacherIds] = useState<string[]>([]);
  const [weeklyHours, setWeeklyHours] = useState(4);
  const [textbook, setTextbook] = useState('');

  const sortedLevels = useMemo(
    () => [...db.levels].sort((a, b) => a.order - b.order),
    [db.levels],
  );
  const teachers = useMemo(
    () => db.users.filter((u) => u.role === 'teacher'),
    [db.users],
  );

  const filteredSubjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.subjects.filter((s) => {
      if (filterLevelId !== 'all' && s.levelId !== filterLevelId) return false;
      if (q) {
        const matchName = s.name.toLowerCase().includes(q);
        const matchBook = (s.textbook || '').toLowerCase().includes(q);
        return matchName || matchBook;
      }
      return true;
    });
  }, [db.subjects, filterLevelId, query]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setLevelId(sortedLevels[0]?.id || '');
    setTeacherIds(teachers[0] ? [teachers[0].id] : []);
    setWeeklyHours(4);
    setTextbook('');
    setModalOpen(true);
  };

  const openEdit = (sub: Subject) => {
    setEditing(sub);
    setName(sub.name);
    setLevelId(sub.levelId);
    setTeacherIds(sub.teacherIds);
    setWeeklyHours(sub.weeklyHours);
    setTextbook(sub.textbook || '');
    setModalOpen(true);
  };

  const toggleTeacher = (id: string) => {
    setTeacherIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !levelId) return;
    const payload = {
      name,
      levelId,
      teacherIds,
      weeklyHours: Number(weeklyHours) || 1,
      textbook: textbook.trim(),
    };
    if (editing) {
      updateSubject(editing.id, payload);
    } else {
      addSubject(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            إدارة المواد الدراسية والربط بالمدرسين
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            ربط كل مادة علمية بالمستوى الدراسي وبمدرس واحد أو أكثر.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="min-h-[44px] px-4 rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة مادة دراسية</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث باسم المادة أو الكتاب المقرر..."
            className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pr-10 pl-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>

        <select
          value={filterLevelId}
          onChange={(e) => setFilterLevelId(e.target.value)}
          aria-label="تصفية حسب المستوى العلمي"
          className="min-h-[44px] md:w-64 rounded-xl border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
        >
          <option value="all">جميع المستويات العلمية</option>
          {sortedLevels.map((lvl) => (
            <option key={lvl.id} value={lvl.id}>
              {lvl.name}
            </option>
          ))}
        </select>
      </div>

      {/* Subjects Table / Mobile Cards */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-medium">المادة الدراسية</th>
                <th className="py-3 px-4 font-medium">المستوى العلمي</th>
                <th className="py-3 px-4 font-medium">المدرسون المسندون</th>
                <th className="py-3 px-4 font-medium">الساعات</th>
                <th className="py-3 px-4 font-medium text-left">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSubjects.map((sub) => {
                const lvl = db.levels.find((l) => l.id === sub.levelId);
                const assignedTeachers = sub.teacherIds
                  .map((tid) => db.users.find((u) => u.id === tid)?.fullName)
                  .filter(Boolean);

                return (
                  <tr key={sub.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{sub.name}</div>
                      {sub.textbook && (
                        <div className="text-xs text-slate-500 mt-0.5">
                          الكتاب: {sub.textbook}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {lvl?.name || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700">
                      {assignedTeachers.length > 0
                        ? assignedTeachers.join('، ')
                        : 'غير مسند لمدرس'}
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-xs text-slate-600 whitespace-nowrap">
                      {sub.weeklyHours} س/أسبوع
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(sub)}
                          aria-label="تعديل المادة"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSubject(sub.id)}
                          aria-label="حذف المادة"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredSubjects.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    لا توجد مواد مطابقة لمعايير التصفية الحالية.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Subject Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? 'تعديل المادة الدراسية' : 'إضافة مادة دراسية جديدة'}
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

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  اسم المادة
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: شرح اللمعة الدمشقية"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    المستوى العلمي
                  </label>
                  <select
                    value={levelId}
                    onChange={(e) => setLevelId(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    required
                  >
                    {sortedLevels.map((lvl) => (
                      <option key={lvl.id} value={lvl.id}>
                        {lvl.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    الساعات الأسبوعية
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={weeklyHours}
                    onChange={(e) => setWeeklyHours(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  الكتاب المقرر (اختياري)
                </label>
                <input
                  type="text"
                  value={textbook}
                  onChange={(e) => setTextbook(e.target.value)}
                  placeholder="اسم الكتاب أو المتن"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  إسناد إلى مدرس أو أكثر
                </label>
                <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-44 overflow-y-auto">
                  {teachers.map((t) => {
                    const checked = teacherIds.includes(t.id);
                    return (
                      <label
                        key={t.id}
                        className="flex items-center justify-between px-3.5 py-2.5 cursor-pointer hover:bg-slate-50"
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleTeacher(t.id)}
                            className="w-4 h-4 accent-emerald-800"
                          />
                          <span className="text-sm text-slate-800">{t.fullName}</span>
                        </div>
                        <span className="text-xs text-slate-500">
                          {t.specialization || ''}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900"
                >
                  حفظ المادة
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
    </div>
  );
};
