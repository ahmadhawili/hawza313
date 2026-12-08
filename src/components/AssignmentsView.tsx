import {
  BookMarked,
  CheckCircle2,
  Circle,
  Edit2,
  ExternalLink,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useHawza } from '../context/HawzaContext';
import { AssignmentTask, AssignmentType } from '../types/hawza';
import { formatShortDate, getTodayISO } from '../utils/calculations';

const TYPE_LABELS: Record<AssignmentType, string> = {
  assignment: 'واجب وتكليف',
  mubahatha: 'مباحثة علمية',
  reading: 'مطالعة وتحضير',
};

export const AssignmentsView: React.FC = () => {
  const {
    db,
    currentUser,
    addAssignment,
    updateAssignment,
    toggleAssignmentComplete,
    deleteAssignment,
  } = useHawza();

  const [typeFilter, setTypeFilter] = useState<'all' | AssignmentType>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AssignmentTask | null>(null);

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

  const [subjectId, setSubjectId] = useState(accessibleSubjects[0]?.id || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(getTodayISO());
  const [type, setType] = useState<AssignmentType>('mubahatha');
  const [resourceUrl, setResourceUrl] = useState('');

  const canManage =
    currentUser?.role === 'admin' || currentUser?.role === 'teacher';

  const visibleAssignments = useMemo(() => {
    if (!currentUser) return [];
    const subIds = new Set(accessibleSubjects.map((s) => s.id));
    return db.assignments
      .filter((a) => {
        if (typeFilter !== 'all' && a.type !== typeFilter) return false;
        if (currentUser.role === 'admin') return true;
        return subIds.has(a.subjectId);
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [db.assignments, accessibleSubjects, currentUser, typeFilter]);

  const handleOpenAdd = () => {
    setEditing(null);
    setSubjectId(accessibleSubjects[0]?.id || '');
    setTitle('');
    setDescription('');
    setDueDate(getTodayISO());
    setType('mubahatha');
    setResourceUrl('');
    setModalOpen(true);
  };

  const handleOpenEdit = (task: AssignmentTask) => {
    setEditing(task);
    setSubjectId(task.subjectId);
    setTitle(task.title);
    setDescription(task.description);
    setDueDate(task.dueDate);
    setType(task.type);
    setResourceUrl(task.resourceUrl || '');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const sub = db.subjects.find((s) => s.id === subjectId);
    if (!sub || !title.trim()) return;
    if (editing) {
      updateAssignment(editing.id, {
        subjectId: sub.id,
        levelId: sub.levelId,
        title,
        description,
        dueDate,
        type,
        resourceUrl: resourceUrl.trim() || undefined,
      });
    } else {
      addAssignment({
        subjectId: sub.id,
        levelId: sub.levelId,
        title,
        description,
        dueDate,
        type,
        resourceUrl: resourceUrl.trim() || undefined,
      });
    }
    setModalOpen(false);
  };

  if (!currentUser) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            التكاليف العلمية وحلقات المباحثة والمطالعة
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            متابعة المباحثات اليومية والواجبات والمطالعات المقررة لكل مادة ومستوى مع إمكانية التعديل المستمر.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={handleOpenAdd}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة تكليف / مباحثة</span>
          </button>
        )}
      </div>

      {/* Type Filter */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl w-fit">
        {(
          [
            { id: 'all', label: 'الكل' },
            { id: 'mubahatha', label: 'مباحثة علمية' },
            { id: 'assignment', label: 'واجبات وتكاليف' },
            { id: 'reading', label: 'مطالعة وتحضير' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setTypeFilter(tab.id)}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium transition-colors ${
              typeFilter === tab.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Assignments List */}
      <div className="space-y-3">
        {visibleAssignments.map((task) => {
          const sub = db.subjects.find((s) => s.id === task.subjectId);
          const lvl = db.levels.find((l) => l.id === task.levelId);
          const totalInLevel = db.users.filter(
            (u) => u.role === 'student' && u.active && u.levelId === task.levelId,
          ).length;
          const isCompletedByMe =
            currentUser.role === 'student' &&
            task.completedByIds.includes(currentUser.id);

          return (
            <div
              key={task.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-bold text-emerald-800">
                      {TYPE_LABELS[task.type]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{sub?.name}</span>
                    <span aria-hidden="true">·</span>
                    <span>{lvl?.name}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    {task.title}
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {currentUser.role === 'student' && (
                    <button
                      type="button"
                      onClick={() =>
                        toggleAssignmentComplete(task.id, currentUser.id)
                      }
                      className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                        isCompletedByMe
                          ? 'bg-emerald-800 text-white border-emerald-800'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {isCompletedByMe ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <Circle className="w-4 h-4" />
                      )}
                      <span>{isCompletedByMe ? 'تم الإنجاز' : 'تحديد كمنجز'}</span>
                    </button>
                  )}

                  {canManage && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(task)}
                        aria-label="تعديل التكليف"
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteAssignment(task.id)}
                        aria-label="حذف التكليف"
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {task.description && (
                <p className="text-sm text-slate-700 leading-relaxed">
                  {task.description}
                </p>
              )}

              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div className="flex flex-wrap items-center gap-2">
                  <span>الأستاذ: {task.teacherName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">
                    الموعد: {formatShortDate(task.dueDate)}
                  </span>
                  {canManage && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num text-emerald-800 font-semibold">
                        أنجزه {task.completedByIds.length} من {totalInLevel} طالب
                      </span>
                    </>
                  )}
                </div>

                {task.resourceUrl && /^https?:\/\//i.test(task.resourceUrl) && (
                  <a
                    href={task.resourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-800 font-semibold hover:underline"
                  >
                    <span>فتح المرجع</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          );
        })}

        {visibleAssignments.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
            <BookMarked className="w-7 h-7 text-slate-400" />
            <span>لا توجد تكاليف أو مباحثات مسجلة حالياً.</span>
          </div>
        )}
      </div>

      {/* Add / Edit Assignment Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? 'تعديل التكليف / المباحثة' : 'إضافة تكليف أو مباحثة علمية'}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    المادة الدراسية
                  </label>
                  <select
                    value={subjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    required
                  >
                    {accessibleSubjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    النوع
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as AssignmentType)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="mubahatha">مباحثة علمية</option>
                    <option value="assignment">واجب وتكليف</option>
                    <option value="reading">مطالعة وتحضير</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  العنوان
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: مباحثة باب الفاعل ونائب الفاعل"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  التفاصيل والإرشادات
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="اكتب المطلوب من الطلاب بدقة..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    تاريخ الاستحقاق
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono-num"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    رابط كتاب أو ملف (اختياري)
                  </label>
                  <input
                    type="url"
                    value={resourceUrl}
                    onChange={(e) => setResourceUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900"
                >
                  {editing ? 'حفظ التعديلات' : 'حفظ ونشر'}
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
