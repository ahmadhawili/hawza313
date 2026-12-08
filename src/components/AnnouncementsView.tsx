import { Edit2, Megaphone, Pin, Plus, Trash2, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useHawza } from '../context/HawzaContext';
import { Announcement, AnnouncementPriority } from '../types/hawza';
import { formatArabicDate } from '../utils/calculations';

export const AnnouncementsView: React.FC = () => {
  const {
    db,
    currentUser,
    addAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
  } = useHawza();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [targetRole, setTargetRole] = useState<'all' | 'teacher' | 'student'>(
    'all',
  );
  const [targetLevelId, setTargetLevelId] = useState('');
  const [priority, setPriority] = useState<AnnouncementPriority>('normal');
  const [pinned, setPinned] = useState(false);

  const sortedLevels = useMemo(
    () => [...db.levels].sort((a, b) => a.order - b.order),
    [db.levels],
  );

  const visibleAnnouncements = useMemo(() => {
    if (!currentUser) return [];
    return [...db.announcements]
      .filter((ann) => {
        if (currentUser.role === 'admin') return true;
        if (ann.targetRole === 'all') return true;
        if (ann.targetRole !== currentUser.role) return false;
        if (
          ann.targetLevelId &&
          currentUser.role === 'student' &&
          ann.targetLevelId !== currentUser.levelId
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [db.announcements, currentUser]);

  const canPublish =
    currentUser?.role === 'admin' || currentUser?.role === 'teacher';

  const openAdd = () => {
    setEditing(null);
    setTitle('');
    setBody('');
    setTargetRole('all');
    setTargetLevelId('');
    setPriority('normal');
    setPinned(false);
    setModalOpen(true);
  };

  const openEdit = (ann: Announcement) => {
    setEditing(ann);
    setTitle(ann.title);
    setBody(ann.body);
    setTargetRole(ann.targetRole);
    setTargetLevelId(ann.targetLevelId || '');
    setPriority(ann.priority);
    setPinned(ann.pinned);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    const payload = {
      title,
      body,
      targetRole,
      targetLevelId:
        targetRole === 'student' ? targetLevelId || undefined : undefined,
      priority,
      pinned,
    };
    if (editing) {
      updateAnnouncement(editing.id, payload);
    } else {
      addAnnouncement(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            الإعلانات والتبليغات الرسمية
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            التعميمات الإدارية، مواعيد الامتحانات، وإشعارات المدرسين الموجهة للصفوف مع إمكانية التعديل والتثبيت.
          </p>
        </div>

        {canPublish && (
          <button
            type="button"
            onClick={openAdd}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>نشر إعلان جديد</span>
          </button>
        )}
      </div>

      <div className="space-y-3">
        {visibleAnnouncements.map((ann) => {
          const levelName = ann.targetLevelId
            ? db.levels.find((l) => l.id === ann.targetLevelId)?.name
            : null;
          const audienceLabel =
            ann.targetRole === 'all'
              ? 'الجميع'
              : ann.targetRole === 'teacher'
                ? 'المدرسون فقط'
                : levelName
                  ? `طلاب ${levelName}`
                  : 'جميع الطلاب';

          const priorityLabel =
            ann.priority === 'urgent'
              ? 'عاجل'
              : ann.priority === 'important'
                ? 'هام'
                : 'إعلان عام';

          const priorityColor =
            ann.priority === 'urgent'
              ? 'text-red-700'
              : ann.priority === 'important'
                ? 'text-amber-700'
                : 'text-emerald-800';

          const canEditThis =
            canPublish &&
            (currentUser?.role === 'admin' ||
              ann.authorName === currentUser?.fullName);

          return (
            <article
              key={ann.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className={`font-bold ${priorityColor}`}>
                      {priorityLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>موجه إلى: {audienceLabel}</span>
                    {ann.pinned && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold">
                          <Pin className="w-3 h-3" />
                          مثبّت
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    {ann.title}
                  </h3>
                </div>

                {canEditThis && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        updateAnnouncement(ann.id, { pinned: !ann.pinned })
                      }
                      aria-label={ann.pinned ? 'إلغاء التثبيت' : 'تثبيت الإعلان'}
                      title={ann.pinned ? 'إلغاء التثبيت' : 'تثبيت الإعلان'}
                      className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors ${
                        ann.pinned
                          ? 'text-emerald-800 bg-emerald-50'
                          : 'text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <Pin className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(ann)}
                      aria-label="تعديل الإعلان"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteAnnouncement(ann.id)}
                      aria-label="حذف الإعلان"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {ann.body}
              </p>

              <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
                <span>الصادر عن: {ann.authorName}</span>
                <span className="tabular-nums">
                  {formatArabicDate(ann.createdAt)}
                </span>
              </div>
            </article>
          );
        })}

        {visibleAnnouncements.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
            <Megaphone className="w-7 h-7 text-slate-400" />
            <span>لا توجد إعلانات أو تبليغات منشورة حالياً.</span>
          </div>
        )}
      </div>

      {/* Create / Edit Announcement Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? 'تعديل الإعلان / التبليغ' : 'نشر إعلان أو تبليغ جديد'}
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
                  عنوان الإعلان
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: موعد الامتحانات النهائية"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  نص التبليغ
                </label>
                <textarea
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="اكتب تفاصيل التبليغ بوضوح..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    الفئة المستهدفة
                  </label>
                  <select
                    value={targetRole}
                    onChange={(e) =>
                      setTargetRole(
                        e.target.value as 'all' | 'teacher' | 'student',
                      )
                    }
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="all">الجميع (إدارة ومدرسين وطلاب)</option>
                    <option value="student">الطلاب</option>
                    <option value="teacher">المدرسون</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    الأولوية
                  </label>
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as AnnouncementPriority)
                    }
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="normal">إعلان عام</option>
                    <option value="important">هام</option>
                    <option value="urgent">عاجل</option>
                  </select>
                </div>
              </div>

              {targetRole === 'student' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    تخصيص مستوى علمي (اختياري)
                  </label>
                  <select
                    value={targetLevelId}
                    onChange={(e) => setTargetLevelId(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="">جميع المستويات</option>
                    {sortedLevels.map((lvl) => (
                      <option key={lvl.id} value={lvl.id}>
                        {lvl.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pinned}
                  onChange={(e) => setPinned(e.target.checked)}
                  className="w-4 h-4 accent-emerald-800"
                />
                <span className="text-sm text-slate-800">
                  تثبيت الإعلان في أعلى القائمة
                </span>
              </label>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900"
                >
                  {editing ? 'حفظ التعديلات' : 'نشر التبليغ'}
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
