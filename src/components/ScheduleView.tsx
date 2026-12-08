import {
  AlertTriangle,
  Clock,
  Edit2,
  MapPin,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useHawza } from '../context/HawzaContext';
import { DayOfWeek, ScheduleSlot } from '../types/hawza';

const DAYS: Array<{ id: DayOfWeek; label: string }> = [
  { id: 'saturday', label: 'السبت' },
  { id: 'sunday', label: 'الأحد' },
  { id: 'monday', label: 'الإثنين' },
  { id: 'tuesday', label: 'الثلاثاء' },
  { id: 'wednesday', label: 'الأربعاء' },
  { id: 'thursday', label: 'الخميس' },
];

export const ScheduleView: React.FC = () => {
  const {
    db,
    currentUser,
    addScheduleSlot,
    updateScheduleSlot,
    deleteScheduleSlot,
  } = useHawza();
  const sortedLevels = useMemo(
    () => [...db.levels].sort((a, b) => a.order - b.order),
    [db.levels],
  );
  const teachers = useMemo(
    () => db.users.filter((u) => u.role === 'teacher' && u.active),
    [db.users],
  );

  const [filterLevelId, setFilterLevelId] = useState<string>(() =>
    currentUser?.role === 'student' && currentUser.levelId
      ? currentUser.levelId
      : 'all',
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<ScheduleSlot | null>(null);

  const [levelId, setLevelId] = useState(sortedLevels[0]?.id || '');
  const [subjectId, setSubjectId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeek>('saturday');
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('09:00');
  const [room, setRoom] = useState('');

  const subjectsForModalLevel = useMemo(
    () => db.subjects.filter((s) => s.levelId === levelId),
    [db.subjects, levelId],
  );

  const visibleSlots = useMemo(() => {
    return db.schedule
      .filter((slot) => {
        if (currentUser?.role === 'student' && currentUser.levelId) {
          return slot.levelId === currentUser.levelId;
        }
        if (currentUser?.role === 'teacher') {
          const subject = db.subjects.find((s) => s.id === slot.subjectId);
          return (
            slot.teacherId === currentUser.id ||
            subject?.teacherIds.includes(currentUser.id)
          );
        }
        if (filterLevelId !== 'all') {
          return slot.levelId === filterLevelId;
        }
        return true;
      })
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [db.schedule, db.subjects, currentUser, filterLevelId]);

  const conflictWarning = useMemo(() => {
    if (!modalOpen || !startTime || !endTime) return '';
    const overlapping = db.schedule.filter((s) => {
      if (editingSlot && s.id === editingSlot.id) return false;
      if (s.dayOfWeek !== dayOfWeek) return false;
      return startTime < s.endTime && endTime > s.startTime;
    });

    if (teacherId) {
      const teacherConflict = overlapping.find((s) => s.teacherId === teacherId);
      if (teacherConflict) {
        const tName = db.users.find((u) => u.id === teacherId)?.fullName || 'المدرس';
        return `تنبيه تعارض: ${tName} لديه حصة أخرى في نفس التوقيت (${teacherConflict.startTime} — ${teacherConflict.endTime}).`;
      }
    }
    const cleanRoom = room.trim().toLowerCase();
    if (cleanRoom) {
      const roomConflict = overlapping.find(
        (s) => (s.room || '').trim().toLowerCase() === cleanRoom,
      );
      if (roomConflict) {
        return `تنبيه تعارض قاعة: «${room.trim()}» محجوزة في نفس التوقيت (${roomConflict.startTime} — ${roomConflict.endTime}).`;
      }
    }
    return '';
  }, [modalOpen, db.schedule, db.users, editingSlot, dayOfWeek, startTime, endTime, teacherId, room]);

  const openAdd = () => {
    setEditingSlot(null);
    const firstLvl =
      filterLevelId !== 'all' ? filterLevelId : sortedLevels[0]?.id || '';
    const firstSub = db.subjects.find((s) => s.levelId === firstLvl);
    setLevelId(firstLvl);
    setSubjectId(firstSub?.id || '');
    setTeacherId(firstSub?.teacherIds[0] || teachers[0]?.id || '');
    setDayOfWeek('saturday');
    setStartTime('08:00');
    setEndTime('09:00');
    setRoom('');
    setModalOpen(true);
  };

  const openEdit = (slot: ScheduleSlot) => {
    setEditingSlot(slot);
    setLevelId(slot.levelId);
    setSubjectId(slot.subjectId);
    setTeacherId(slot.teacherId || '');
    setDayOfWeek(slot.dayOfWeek);
    setStartTime(slot.startTime);
    setEndTime(slot.endTime);
    setRoom(slot.room || '');
    setModalOpen(true);
  };

  const handleLevelChange = (newLvl: string) => {
    setLevelId(newLvl);
    const firstSub = db.subjects.find((s) => s.levelId === newLvl);
    setSubjectId(firstSub?.id || '');
    setTeacherId(firstSub?.teacherIds[0] || '');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!levelId || !subjectId) return;
    const payload = {
      levelId,
      subjectId,
      teacherId: teacherId || undefined,
      dayOfWeek,
      startTime,
      endTime,
      room: room.trim() || undefined,
    };
    if (editingSlot) {
      updateScheduleSlot(editingSlot.id, payload);
    } else {
      addScheduleSlot(payload);
    }
    setModalOpen(false);
  };

  const isAdmin = currentUser?.role === 'admin';

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            الجدول الدراسي الأسبوعي
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            توزيع الحصص والمحاضرات والأساتذة والحجرات الدراسية مع كشف تلقائي لتعارض الأوقات.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 inline-flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة الجدول</span>
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={openAdd}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900 inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة حصة</span>
            </button>
          )}
        </div>
      </div>

      {isAdmin && (
        <div className="no-print bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <label className="text-xs font-medium text-slate-600 shrink-0">
            تصفية حسب المستوى العلمي:
          </label>
          <select
            value={filterLevelId}
            onChange={(e) => setFilterLevelId(e.target.value)}
            className="min-h-[44px] sm:w-72 rounded-xl border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="all">جميع المستويات العلمية</option>
            {sortedLevels.map((lvl) => (
              <option key={lvl.id} value={lvl.id}>
                {lvl.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Weekly Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {DAYS.map((day) => {
          const daySlots = visibleSlots.filter((s) => s.dayOfWeek === day.id);
          return (
            <section
              key={day.id}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">{day.label}</h3>
                <span className="text-xs text-slate-500 font-mono-num">
                  {daySlots.length} حصة
                </span>
              </div>

              <div className="divide-y divide-slate-100 flex-1">
                {daySlots.map((slot) => {
                  const sub = db.subjects.find((s) => s.id === slot.subjectId);
                  const lvl = db.levels.find((l) => l.id === slot.levelId);
                  const teacher = db.users.find((u) => u.id === slot.teacherId);
                  return (
                    <div key={slot.id} className="p-4 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-sm text-slate-900">
                          {sub?.name || 'مادة دراسية'}
                        </div>
                        {isAdmin && (
                          <div className="no-print flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEdit(slot)}
                              aria-label="تعديل الحصة"
                              className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteScheduleSlot(slot.id)}
                              aria-label="حذف الحصة"
                              className="p-1.5 text-red-700 hover:bg-red-50 rounded-lg"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="text-xs text-emerald-800 font-medium">
                        {lvl?.name}
                        {teacher ? ` · ${teacher.fullName}` : ''}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-1">
                        <span className="inline-flex items-center gap-1 font-mono-num">
                          <Clock className="w-3.5 h-3.5" />
                          {slot.startTime} — {slot.endTime}
                        </span>
                        {slot.room && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" />
                            {slot.room}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
                {daySlots.length === 0 && (
                  <div className="p-6 text-center text-xs text-slate-400">
                    لا توجد حصص مجدولة في هذا اليوم
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Add / Edit Slot Modal */}
      {modalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingSlot ? 'تعديل حصة في الجدول الأسبوعي' : 'إضافة حصة إلى الجدول الأسبوعي'}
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

            {conflictWarning && (
              <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>{conflictWarning}</span>
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  المستوى العلمي
                </label>
                <select
                  value={levelId}
                  onChange={(e) => handleLevelChange(e.target.value)}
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
                  المادة الدراسية
                </label>
                <select
                  value={subjectId}
                  onChange={(e) => {
                    setSubjectId(e.target.value);
                    const sub = db.subjects.find((s) => s.id === e.target.value);
                    if (sub?.teacherIds[0]) setTeacherId(sub.teacherIds[0]);
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  required
                >
                  {subjectsForModalLevel.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    اليوم
                  </label>
                  <select
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(e.target.value as DayOfWeek)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    {DAYS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    المدرس
                  </label>
                  <select
                    value={teacherId}
                    onChange={(e) => setTeacherId(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="">غير محدد</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    وقت البداية
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono-num"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    وقت النهاية
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono-num"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  القاعة / الحجرة الدراسية (اختياري)
                </label>
                <input
                  type="text"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="مثال: الحجرة ١ أو قاعة السطوح"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900"
                >
                  {editingSlot ? 'حفظ التعديلات' : 'حفظ الحصة'}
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
