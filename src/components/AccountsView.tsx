import { Edit2, Eye, Plus, Save, Search, Trash2, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useHawza } from '../context/HawzaContext';
import { Role, UserAccount } from '../types/hawza';
import {
  computeAttendanceSummary,
  computeStudentOverallGPA,
  computeStudentSubjectSummary,
  formatShortDate,
  getAppreciationGrade,
  getRoleLabel,
  getTodayISO,
} from '../utils/calculations';

export const AccountsView: React.FC = () => {
  const { db, addUser, updateUser, deleteUser, setActiveTab } = useHawza();
  const [roleFilter, setRoleFilter] = useState<'all' | Role>('all');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserAccount | null>(null);

  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<Role>('student');
  const [code, setCode] = useState('');
  const [pin, setPin] = useState('1234');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [linkedUid, setLinkedUid] = useState('');
  const [levelId, setLevelId] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [notes, setNotes] = useState('');
  const [active, setActive] = useState(true);

  const [dossierStudentId, setDossierStudentId] = useState<string | null>(null);
  const [dossierNotesDraft, setDossierNotesDraft] = useState('');
  const [dossierSaved, setDossierSaved] = useState(false);

  const sortedLevels = useMemo(
    () => [...db.levels].sort((a, b) => a.order - b.order),
    [db.levels],
  );

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (levelFilter !== 'all' && u.role === 'student' && u.levelId !== levelFilter)
        return false;
      if (levelFilter !== 'all' && u.role !== 'student') return false;
      if (q) {
        return (
          u.fullName.toLowerCase().includes(q) ||
          u.code.toLowerCase().includes(q) ||
          u.phone.includes(q) ||
          (u.email || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [db.users, roleFilter, levelFilter, query]);

  const openAdd = () => {
    setEditing(null);
    setFullName('');
    setRole(roleFilter === 'all' ? 'student' : roleFilter);
    setCode('');
    setPin('1234');
    setPhone('');
    setEmail('');
    setLinkedUid('');
    setLevelId(sortedLevels[0]?.id || '');
    setSpecialization('');
    setNotes('');
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (u: UserAccount) => {
    setEditing(u);
    setFullName(u.fullName);
    setRole(u.role);
    setCode(u.code);
    setPin(u.pin);
    setPhone(u.phone);
    setEmail(u.email || '');
    setLinkedUid(u.linkedUid || '');
    setLevelId(u.levelId || sortedLevels[0]?.id || '');
    setSpecialization(u.specialization || '');
    setNotes(u.notes || '');
    setActive(u.active);
    setModalOpen(true);
  };

  const openDossier = (u: UserAccount) => {
    setDossierStudentId(u.id);
    setDossierNotesDraft(u.notes || '');
    setDossierSaved(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !code.trim()) return;
    const payload = {
      fullName,
      role,
      code,
      pin: pin || '1234',
      phone: phone.trim(),
      email: email.trim() || undefined,
      linkedUid: linkedUid.trim() || undefined,
      levelId: role === 'student' ? levelId : undefined,
      specialization: role !== 'student' ? specialization.trim() : undefined,
      notes: notes.trim() || undefined,
      joinDate: editing?.joinDate || getTodayISO(),
      active,
    };
    if (editing) {
      updateUser(editing.id, payload);
    } else {
      addUser(payload);
    }
    setModalOpen(false);
  };

  const handleDelete = (u: UserAccount) => {
    setErrorMsg('');
    const res = deleteUser(u.id);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            إدارة حسابات المدرسين والطلاب والإدارة
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            إضافة الحسابات، تعيين المستويات العلمية للطلاب، وتحديث رموز الدخول.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="min-h-[44px] px-4 rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة حساب جديد</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 flex items-center justify-between"
        >
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit">
          {(
            [
              { id: 'all', label: 'الجميع' },
              { id: 'student', label: 'الطلاب' },
              { id: 'teacher', label: 'المدرسون' },
              { id: 'admin', label: 'الإدارة' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setRoleFilter(tab.id);
                if (tab.id !== 'student' && tab.id !== 'all') {
                  setLevelFilter('all');
                }
              }}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                roleFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث بالاسم أو رمز الدخول أو الهاتف..."
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pr-10 pl-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            aria-label="تصفية الطلاب حسب المستوى"
            className="min-h-[44px] md:w-64 rounded-xl border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="all">كل المستويات العلمية</option>
            {sortedLevels.map((lvl) => (
              <option key={lvl.id} value={lvl.id}>
                {lvl.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Accounts Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-medium">الاسم الكامل</th>
                <th className="py-3 px-4 font-medium">الدور</th>
                <th className="py-3 px-4 font-medium">المستوى / التخصص</th>
                <th className="py-3 px-4 font-medium">بيانات الدخول</th>
                <th className="py-3 px-4 font-medium">الحالة</th>
                <th className="py-3 px-4 font-medium text-left">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map((u) => {
                const lvl = u.levelId
                  ? db.levels.find((l) => l.id === u.levelId)?.name
                  : null;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{u.fullName}</div>
                      <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {u.phone || '—'} · انتساب {formatShortDate(u.joinDate)}
                        {u.email ? ` · ${u.email}` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {getRoleLabel(u.role)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {u.role === 'student'
                        ? lvl || 'غير محدد'
                        : u.specialization || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono-num text-slate-700 whitespace-nowrap">
                      <div>{u.code} / {u.pin}</div>
                      {u.linkedUid && (
                        <div className="text-[11px] text-emerald-700 font-sans mt-0.5">
                          مرتبط سحابياً
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold whitespace-nowrap">
                      <span className={u.active ? 'text-emerald-700' : 'text-red-700'}>
                        {u.active ? 'نشط' : 'موقوف'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1">
                        {u.role === 'student' && (
                          <button
                            type="button"
                            onClick={() => openDossier(u)}
                            title="الملف الأكاديمي الشامل"
                            aria-label="الملف الأكاديمي الشامل"
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-emerald-800 hover:bg-emerald-50"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          aria-label="تعديل الحساب"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(u)}
                          aria-label="حذف الحساب"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    لا توجد حسابات مطابقة للبحث.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Account Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? 'تعديل بيانات الحساب' : 'إضافة حساب جديد'}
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
                  الاسم الكامل
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: الشيخ علي حسن العاملي"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    الدور في النظام
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as Role)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="student">طالب</option>
                    <option value="teacher">مدرس</option>
                    <option value="admin">إدارة</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    رقم الهاتف
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0780..."
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    رمز الدخول / رقم الطالب
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="مثال: 105 أو t-ali"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono-num"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    الرمز السري (PIN)
                  </label>
                  <input
                    type="text"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="1234"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono-num"
                    required
                  />
                </div>
              </div>

              {role === 'student' ? (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    المستوى العلمي المسجل به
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
              ) : (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    التخصص أو المهام
                  </label>
                  <input
                    type="text"
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    placeholder="مثال: الفقه الاستدلالي"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    البريد الإلكتروني السحابي (اختياري)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@gmail.com"
                    dir="ltr"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono-num text-left"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    معرّف الربط السحابي UID (اختياري)
                  </label>
                  <input
                    type="text"
                    value={linkedUid}
                    onChange={(e) => setLinkedUid(e.target.value)}
                    placeholder="Firebase Auth UID"
                    dir="ltr"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono-num text-left"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  ملاحظات المتابعة العلمية والأخلاقية (اختياري)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ملاحظات الإشراف، التزكية، أو مستوى المواظبة..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="w-4 h-4 accent-emerald-800"
                />
                <span className="text-sm text-slate-800">
                  الحساب نشط ويسمح بتسجيل الدخول
                </span>
              </label>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900"
                >
                  حفظ الحساب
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

      {/* Student 360 Academic Dossier Modal */}
      {(() => {
        const st = dossierStudentId
          ? db.users.find((u) => u.id === dossierStudentId)
          : null;
        if (!st) return null;
        const lvl = db.levels.find((l) => l.id === st.levelId);
        const stSubjects = db.subjects.filter((s) => s.levelId === st.levelId);
        const gpaInfo = computeStudentOverallGPA(
          st.id,
          stSubjects,
          db.grades,
          db.bonuses,
          db.settings.passingScore,
        );
        const attInfo = computeAttendanceSummary(
          db.attendance.filter((a) => a.studentId === st.id),
        );
        const leavesCount = db.leaveRequests.filter(
          (l) => l.studentId === st.id,
        ).length;
        const levelTasks = db.assignments.filter((a) => a.levelId === st.levelId);
        const completedTasks = levelTasks.filter((a) =>
          a.completedByIds.includes(st.id),
        ).length;
        const appreciation = getAppreciationGrade(
          gpaInfo.gpa,
          db.settings.passingScore,
        );

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 p-6 shadow-xl max-h-[90vh] overflow-y-auto space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="text-xs font-medium text-emerald-800">
                    الملف الأكاديمي الشامل للطالب
                  </div>
                  <h3 className="font-serif-hawza text-xl font-bold text-slate-900 mt-0.5">
                    {st.fullName}
                  </h3>
                  <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2">
                    <span className="font-mono-num">الرقم: {st.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>{lvl?.name || 'غير محدد'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{st.phone || 'بدون هاتف'}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDossierStudentId(null)}
                  className="p-2 text-slate-500 hover:text-slate-800 rounded-lg"
                  aria-label="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-slate-200 p-3 bg-slate-50/70">
                  <div className="text-[11px] text-slate-500">المعدل العام</div>
                  <div className="text-lg font-bold font-mono-num text-emerald-900 mt-0.5">
                    {gpaInfo.gpa !== null ? `${gpaInfo.gpa}%` : '—'}
                  </div>
                  <div className="text-[11px] text-slate-600">{appreciation}</div>
                </div>
                <div className="rounded-xl border border-slate-200 p-3 bg-slate-50/70">
                  <div className="text-[11px] text-slate-500">الالتزام بالحضور</div>
                  <div className="text-lg font-bold font-mono-num text-slate-900 mt-0.5">
                    {attInfo.commitmentRate}%
                  </div>
                  <div className="text-[11px] text-slate-600 tabular-nums">
                    غياب بلا عذر: {attInfo.unexcused}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 p-3 bg-slate-50/70">
                  <div className="text-[11px] text-slate-500">إنجاز المباحثة</div>
                  <div className="text-lg font-bold font-mono-num text-slate-900 mt-0.5">
                    {completedTasks} / {levelTasks.length}
                  </div>
                  <div className="text-[11px] text-slate-600">تكليف ومباحثة</div>
                </div>
                <div className="rounded-xl border border-slate-200 p-3 bg-slate-50/70">
                  <div className="text-[11px] text-slate-500">الإجازات والأعذار</div>
                  <div className="text-lg font-bold font-mono-num text-slate-900 mt-0.5">
                    {leavesCount}
                  </div>
                  <div className="text-[11px] text-slate-600">طلب مسجل</div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-700 mb-2">
                  ملخص المواد الدراسية
                </h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3 font-medium">المادة</th>
                        <th className="py-2.5 px-3 font-medium">المعدل</th>
                        <th className="py-2.5 px-3 font-medium">الإضافي</th>
                        <th className="py-2.5 px-3 font-medium">النهائي</th>
                        <th className="py-2.5 px-3 font-medium">التقدير</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {stSubjects.map((sub) => {
                        const s = computeStudentSubjectSummary(
                          st.id,
                          sub.id,
                          db.grades,
                          db.bonuses,
                          db.settings.passingScore,
                        );
                        return (
                          <tr key={sub.id}>
                            <td className="py-2.5 px-3 font-medium text-slate-900">
                              {sub.name}
                            </td>
                            <td className="py-2.5 px-3 font-mono-num">
                              {s.examAverage !== null ? `${s.examAverage}%` : '—'}
                            </td>
                            <td className="py-2.5 px-3 font-mono-num">
                              {s.bonusAmount > 0 ? `+${s.bonusAmount}` : s.bonusAmount}
                            </td>
                            <td className="py-2.5 px-3 font-mono-num font-bold">
                              {s.finalScore !== null ? `${s.finalScore}%` : '—'}
                            </td>
                            <td className="py-2.5 px-3 font-semibold">
                              <span
                                className={
                                  s.status === 'pass'
                                    ? 'text-emerald-700'
                                    : s.status === 'fail'
                                      ? 'text-red-700'
                                      : 'text-slate-500'
                                }
                              >
                                {getAppreciationGrade(
                                  s.finalScore,
                                  db.settings.passingScore,
                                )}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  ملاحظات التزكية والمتابعة العلمية والأخلاقية
                </label>
                <textarea
                  rows={3}
                  value={dossierNotesDraft}
                  onChange={(e) => {
                    setDossierNotesDraft(e.target.value);
                    setDossierSaved(false);
                  }}
                  placeholder="أضف ملاحظات المشرف العلمي حول التزام الطالب ومباحثته..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      updateUser(st.id, { notes: dossierNotesDraft.trim() || undefined });
                      setDossierSaved(true);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900 inline-flex items-center gap-1.5"
                  >
                    <Save className="w-4 h-4" />
                    <span>{dossierSaved ? 'تم حفظ الملاحظات' : 'حفظ ملاحظات الملف'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDossierStudentId(null);
                      setActiveTab('reports');
                    }}
                    className="min-h-[42px] px-4 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    الانتقال لطباعة إفادة الإنجاز
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
