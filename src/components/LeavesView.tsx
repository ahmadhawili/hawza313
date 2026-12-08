import { CalendarOff, Check, Edit2, Plus, Trash2, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useHawza } from '../context/HawzaContext';
import { LeaveRequest, LeaveRequestStatus } from '../types/hawza';
import { formatShortDate, getTodayISO } from '../utils/calculations';

export const LeavesView: React.FC = () => {
  const {
    db,
    currentUser,
    submitLeaveRequest,
    updateLeaveRequest,
    deleteLeaveRequest,
    reviewLeaveRequest,
  } = useHawza();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LeaveRequest | null>(null);
  const [fromDate, setFromDate] = useState(getTodayISO());
  const [toDate, setToDate] = useState(getTodayISO());
  const [reason, setReason] = useState('');
  const [editStatus, setEditStatus] = useState<LeaveRequestStatus>('pending');
  const [editReviewNote, setEditReviewNote] = useState('');

  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [autoExcused, setAutoExcused] = useState(true);

  const visibleRequests = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'student') {
      return db.leaveRequests.filter((r) => r.studentId === currentUser.id);
    }
    return db.leaveRequests;
  }, [db.leaveRequests, currentUser]);

  const openNew = () => {
    setEditing(null);
    setFromDate(getTodayISO());
    setToDate(getTodayISO());
    setReason('');
    setEditStatus('pending');
    setEditReviewNote('');
    setModalOpen(true);
  };

  const openEdit = (req: LeaveRequest) => {
    setEditing(req);
    setFromDate(req.fromDate);
    setToDate(req.toDate);
    setReason(req.reason);
    setEditStatus(req.status);
    setEditReviewNote(req.reviewNote || '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    if (editing) {
      updateLeaveRequest(editing.id, {
        fromDate,
        toDate,
        reason,
        ...(currentUser?.role === 'admin'
          ? { status: editStatus, reviewNote: editReviewNote }
          : {}),
      });
    } else {
      submitLeaveRequest({ fromDate, toDate, reason });
    }
    setModalOpen(false);
  };

  const handleDecision = (id: string, status: 'approved' | 'rejected') => {
    reviewLeaveRequest(id, status, reviewNote, status === 'approved' && autoExcused);
    setReviewingId(null);
    setReviewNote('');
  };

  if (!currentUser) return null;
  const isAdmin = currentUser.role === 'admin';
  const canReview = isAdmin || currentUser.role === 'teacher';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            طلبات الإجازة وتقديم الأعذار
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            تقديم الأعذار الرسمية للغياب ومراجعتها وتعديلها مع ربط تلقائي بسجل الحضور كـ «غائب بعذر».
          </p>
        </div>

        {currentUser.role === 'student' && (
          <button
            type="button"
            onClick={openNew}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>تقديم طلب إجازة / عذر</span>
          </button>
        )}
      </div>

      <div className="space-y-3">
        {visibleRequests.map((req) => {
          const levelName = req.levelId
            ? db.levels.find((l) => l.id === req.levelId)?.name
            : null;
          const statusLabel =
            req.status === 'approved'
              ? 'مقبول ومعتمد'
              : req.status === 'rejected'
                ? 'مرفوض'
                : 'قيد المراجعة';
          const statusColor =
            req.status === 'approved'
              ? 'text-emerald-700'
              : req.status === 'rejected'
                ? 'text-red-700'
                : 'text-amber-700';

          const canEditThis =
            isAdmin ||
            (currentUser.role === 'student' &&
              req.studentId === currentUser.id &&
              req.status === 'pending');

          return (
            <div
              key={req.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <div className="text-base font-bold text-slate-900">
                    {req.studentName}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                    {levelName && <span>{levelName}</span>}
                    {levelName && <span aria-hidden="true">·</span>}
                    <span className="font-mono-num">
                      من {formatShortDate(req.fromDate)} إلى{' '}
                      {formatShortDate(req.toDate)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-xs font-bold ${statusColor}`}>
                    {statusLabel}
                  </span>
                  {canEditThis && (
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => openEdit(req)}
                        aria-label="تعديل الطلب"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteLeaveRequest(req.id)}
                        aria-label="حذف الطلب"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">
                {req.reason}
              </p>

              {req.reviewerName && (
                <div className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-200">
                  <strong>قرار المراجعة ({req.reviewerName}):</strong>{' '}
                  {req.reviewNote || statusLabel}
                </div>
              )}

              {canReview && req.status === 'pending' && (
                <div className="pt-2 border-t border-slate-100">
                  {reviewingId === req.id ? (
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={reviewNote}
                        onChange={(e) => setReviewNote(e.target.value)}
                        placeholder="ملاحظة الإدارة أو المدرس (اختياري)..."
                        className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3 text-xs"
                      />
                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={autoExcused}
                          onChange={(e) => setAutoExcused(e.target.checked)}
                          className="w-4 h-4 accent-emerald-800"
                        />
                        <span>
                          تسجيل الطالب «غائب بعذر» تلقائياً في سجل حضور يوم{' '}
                          {req.fromDate}
                        </span>
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleDecision(req.id, 'approved')}
                          className="min-h-[42px] px-4 rounded-xl bg-emerald-800 text-white text-xs font-medium inline-flex items-center gap-1.5"
                        >
                          <Check className="w-4 h-4" />
                          <span>قبول واعتماد</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecision(req.id, 'rejected')}
                          className="min-h-[42px] px-4 rounded-xl bg-red-700 text-white text-xs font-medium inline-flex items-center gap-1.5"
                        >
                          <X className="w-4 h-4" />
                          <span>رفض الطلب</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setReviewingId(null)}
                          className="min-h-[42px] px-4 rounded-xl border border-slate-300 bg-white text-xs text-slate-700"
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setReviewingId(req.id);
                        setReviewNote('');
                      }}
                      className="min-h-[40px] px-4 rounded-xl border border-emerald-800 text-emerald-800 text-xs font-semibold hover:bg-emerald-50"
                    >
                      مراجعة واتخاذ قرار
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {visibleRequests.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
            <CalendarOff className="w-7 h-7 text-slate-400" />
            <span>لا توجد طلبات إجازة أو أعذار مسجلة حالياً.</span>
          </div>
        )}
      </div>

      {/* Submit / Edit Leave Request Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? 'تعديل طلب الإجازة / العذر' : 'تقديم طلب إجازة أو عذر غياب'}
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    من تاريخ
                  </label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono-num"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    إلى تاريخ
                  </label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono-num"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  سبب الإجازة أو العذر
                </label>
                <textarea
                  rows={4}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="يرجى توضيح سبب الغياب أو الإجازة..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                  required
                />
              </div>

              {editing && isAdmin && (
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      حالة الطلب
                    </label>
                    <select
                      value={editStatus}
                      onChange={(e) =>
                        setEditStatus(e.target.value as LeaveRequestStatus)
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="pending">قيد المراجعة</option>
                      <option value="approved">مقبول ومعتمد</option>
                      <option value="rejected">مرفوض</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      ملاحظة الإدارة
                    </label>
                    <input
                      type="text"
                      value={editReviewNote}
                      onChange={(e) => setEditReviewNote(e.target.value)}
                      placeholder="ملاحظة القرار الإداري..."
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900"
                >
                  {editing ? 'حفظ التعديلات' : 'إرسال الطلب للإدارة'}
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
