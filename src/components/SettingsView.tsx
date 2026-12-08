import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Upload,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useHawza } from '../context/HawzaContext';
import { storageService } from '../services/storageService';
import { Role, RolePermissions } from '../types/hawza';

const PERMISSION_LABELS: Array<{
  key: keyof Omit<RolePermissions, 'role' | 'label'>;
  label: string;
}> = [
  { key: 'canManageLevels', label: 'إدارة المستويات العلمية' },
  { key: 'canManageSubjects', label: 'إدارة المواد الدراسية' },
  { key: 'canManageAccounts', label: 'إدارة حسابات المدرسين والطلاب' },
  { key: 'canManageGrades', label: 'إدخال وتعديل العلامات' },
  { key: 'canManageBonus', label: 'إضافة الدرجات الإضافية والتعديل' },
  { key: 'canManageAttendance', label: 'تسجيل وتعديل الحضور والغياب' },
  { key: 'canPrintClassSheets', label: 'طباعة كشوف الصفوف والحضور' },
  { key: 'canPrintTranscripts', label: 'طباعة إفادة إنجاز الطالب' },
];

export const SettingsView: React.FC = () => {
  const {
    db,
    updateSettings,
    updateUser,
    updateRolePermissions,
    resetDemoData,
    importDatabase,
    cloudStatus,
    firebaseUser,
    isCloudAdmin,
    cloudError,
    signInWithGoogleCloud,
    initializeCloudWorkspace,
    refreshCloudData,
  } = useHawza();

  const [institutionName, setInstitutionName] = useState(
    db.settings.institutionName,
  );
  const [branchName, setBranchName] = useState(db.settings.branchName);
  const [deanTitle, setDeanTitle] = useState(
    db.settings.deanTitle || 'مدير الحوزة العلمية',
  );
  const [deanName, setDeanName] = useState(db.settings.deanName);
  const [syncDeanToAdminAccount, setSyncDeanToAdminAccount] = useState(true);
  const [academicAffairsTitle, setAcademicAffairsTitle] = useState(
    db.settings.academicAffairsTitle || 'الشؤون التعليمية',
  );
  const [academicAffairsName, setAcademicAffairsName] = useState(
    db.settings.academicAffairsName || '',
  );
  const [stampLabel, setStampLabel] = useState(
    db.settings.stampLabel || 'ختم الحوزة العلمية',
  );
  const [academicYear, setAcademicYear] = useState(db.settings.academicYear);
  const [passingScore, setPassingScore] = useState(
    String(db.settings.passingScore),
  );

  const [roleLabels, setRoleLabels] = useState<Record<Role, string>>({
    admin: db.rolePermissions.admin.label,
    teacher: db.rolePermissions.teacher.label,
    student: db.rolePermissions.student.label,
  });

  const [savedMsg, setSavedMsg] = useState('');
  const [importError, setImportError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setInstitutionName(db.settings.institutionName);
    setBranchName(db.settings.branchName);
    setDeanTitle(db.settings.deanTitle || 'مدير الحوزة العلمية');
    setDeanName(db.settings.deanName);
    setAcademicAffairsTitle(
      db.settings.academicAffairsTitle || 'الشؤون التعليمية',
    );
    setAcademicAffairsName(db.settings.academicAffairsName || '');
    setStampLabel(db.settings.stampLabel || 'ختم الحوزة العلمية');
    setAcademicYear(db.settings.academicYear);
    setPassingScore(String(db.settings.passingScore));
  }, [db.settings]);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedDean = deanName.trim();
    updateSettings({
      institutionName: institutionName.trim() || 'الحوزة العلمية',
      branchName: branchName.trim(),
      deanTitle: deanTitle.trim() || 'مدير الحوزة العلمية',
      deanName: trimmedDean,
      academicAffairsTitle: academicAffairsTitle.trim() || 'الشؤون التعليمية',
      academicAffairsName: academicAffairsName.trim(),
      stampLabel: stampLabel.trim() || 'ختم الحوزة العلمية',
      academicYear: academicYear.trim(),
      passingScore: Math.min(100, Math.max(1, Number(passingScore) || 50)),
    });

    if (syncDeanToAdminAccount && trimmedDean) {
      const primaryAdmin = db.users.find((u) => u.role === 'admin');
      if (primaryAdmin && primaryAdmin.fullName !== trimmedDean) {
        updateUser(primaryAdmin.id, { fullName: trimmedDean });
      }
    }

    setSavedMsg('تم حفظ جميع إعدادات الحوزة العلمية ومدير الحوزة بنجاح.');
    setTimeout(() => setSavedMsg(''), 4500);
  };

  const handleSaveRoleLabels = () => {
    (['admin', 'teacher', 'student'] as Role[]).forEach((r) => {
      const nextLabel = roleLabels[r].trim();
      if (nextLabel && nextLabel !== db.rolePermissions[r].label) {
        updateRolePermissions(r, { label: nextLabel });
      }
    });
    setSavedMsg('تم تحديث مسميات الأدوار في النظام.');
    setTimeout(() => setSavedMsg(''), 3500);
  };

  const handleExportJson = () => {
    const json = storageService.exportDatabaseJson(db);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hawza-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importDatabase(text);
    if (!res.ok) {
      setImportError(res.error || 'تعذر استيراد الملف');
    } else {
      setSavedMsg('تم استعادة النسخة الاحتياطية بنجاح.');
    }
    e.target.value = '';
  };

  const editableRoles: Role[] = ['teacher', 'student'];

  return (
    <div className="space-y-6">
      {savedMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Cloud Sync Status */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {cloudStatus === 'connected' ? (
                <Cloud className="w-5 h-5 text-emerald-800" />
              ) : (
                <CloudOff className="w-5 h-5 text-amber-700" />
              )}
              <h2 className="text-base font-bold text-slate-900">
                الربط السحابي والوصول من أي مكان
              </h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {cloudStatus === 'connected'
                ? `متصل بقاعدة البيانات السحابية الحية عبر الحساب (${firebaseUser?.email || ''}). جميع التعديلات متاحة فوراً على أندرويد وويندوز.`
                : cloudStatus === 'needs_init'
                  ? 'أنت مسجل دخول بحساب مدير النظام السحابي. اضغط «تهيئة السحابة» لرفع البيانات الحالية وبدء المزامنة.'
                  : 'النظام يعمل حالياً بالوضع المحلي. سجّل الدخول بحساب Google لربط البيانات بالسحابة والوصول إليها من أي مكان.'}
            </p>
            {cloudError && (
              <p className="text-xs font-medium text-red-700">{cloudError}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!firebaseUser && (
              <button
                type="button"
                onClick={signInWithGoogleCloud}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900 inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Cloud className="w-4 h-4" />
                <span>الربط بحساب Google السحابي</span>
              </button>
            )}
            {firebaseUser && isCloudAdmin && cloudStatus === 'needs_init' && (
              <button
                type="button"
                onClick={initializeCloudWorkspace}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900 inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Cloud className="w-4 h-4" />
                <span>تهيئة ورفع البيانات إلى السحابة</span>
              </button>
            )}
            {firebaseUser && cloudStatus === 'connected' && (
              <button
                type="button"
                onClick={refreshCloudData}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-medium hover:bg-slate-50 inline-flex items-center gap-2 whitespace-nowrap"
              >
                <RefreshCw className="w-4 h-4 text-emerald-800" />
                <span>تحديث من السحابة</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Institution, Director, Stamps & Direct APK/EXE Links */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="text-base font-bold text-slate-900">
            التحكم الكامل بهوية الحوزة ومدير الحوزة والأختام
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            يمكنك تعديل اسم مدير الحوزة، المسمى الوظيفي، والتواقيع والأختام في الإفادات الرسمية.
          </p>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                اسم الحوزة العلمية
              </label>
              <input
                type="text"
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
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
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                المسمى الوظيفي لمدير الحوزة
              </label>
              <input
                type="text"
                value={deanTitle}
                onChange={(e) => setDeanTitle(e.target.value)}
                placeholder="مدير الحوزة العلمية"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                اسم مدير الحوزة الكامل
              </label>
              <input
                type="text"
                value={deanName}
                onChange={(e) => setDeanName(e.target.value)}
                placeholder="مثال: سماحة الشيخ..."
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                required
              />
            </div>

            <div className="md:col-span-2">
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncDeanToAdminAccount}
                  onChange={(e) => setSyncDeanToAdminAccount(e.target.checked)}
                  className="w-4 h-4 accent-emerald-800"
                />
                <span>
                  تحديث اسم حساب الإدارة الرئيسي في النظام تلقائياً ليتطابق مع اسم مدير الحوزة
                </span>
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                عنوان الشؤون التعليمية (في الكشوف والإفادات)
              </label>
              <input
                type="text"
                value={academicAffairsTitle}
                onChange={(e) => setAcademicAffairsTitle(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                اسم مسؤول الشؤون التعليمية (اختياري)
              </label>
              <input
                type="text"
                value={academicAffairsName}
                onChange={(e) => setAcademicAffairsName(e.target.value)}
                placeholder="يظهر تحت عنوان الشؤون التعليمية عند الطباعة"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                نص الختم الرسمي في الإفادات
              </label>
              <input
                type="text"
                value={stampLabel}
                onChange={(e) => setStampLabel(e.target.value)}
                placeholder="ختم الحوزة العلمية"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  العام الدراسي
                </label>
                <input
                  type="text"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  درجة النجاح (%)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={passingScore}
                  onChange={(e) => setPassingScore(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono-num"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="min-h-[46px] px-5 rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900 inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>حفظ جميع الإعدادات</span>
          </button>
        </form>
      </section>

      {/* Editable Role Labels & Permissions */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-800" />
            <h3 className="text-base font-bold text-slate-900">
              تعديل مسميات الأدوار وصلاحياتها
            </h3>
          </div>
          <button
            type="button"
            onClick={handleSaveRoleLabels}
            className="min-h-[38px] px-3.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            حفظ مسميات الأدوار
          </button>
        </div>

        <div className="p-5 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50/40">
          {(
            [
              { key: 'admin', title: 'تسمية دور الإدارة' },
              { key: 'teacher', title: 'تسمية دور المدرس' },
              { key: 'student', title: 'تسمية دور الطالب' },
            ] as const
          ).map((item) => (
            <div key={item.key}>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {item.title}
              </label>
              <input
                type="text"
                value={roleLabels[item.key]}
                onChange={(e) =>
                  setRoleLabels((prev) => ({
                    ...prev,
                    [item.key]: e.target.value,
                  }))
                }
                className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
              />
            </div>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-medium">الصلاحية</th>
                <th className="py-3 px-4 font-medium text-center">
                  {db.rolePermissions.admin.label}
                </th>
                {editableRoles.map((r) => (
                  <th key={r} className="py-3 px-4 font-medium text-center">
                    {db.rolePermissions[r].label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PERMISSION_LABELS.map((perm) => (
                <tr key={perm.key} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 text-slate-800 font-medium">
                    {perm.label}
                  </td>
                  <td className="py-3 px-4 text-center text-xs text-emerald-800 font-semibold">
                    مفعّل دائماً
                  </td>
                  {editableRoles.map((roleKey) => {
                    const checked = db.rolePermissions[roleKey][perm.key];
                    return (
                      <td key={roleKey} className="py-3 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            updateRolePermissions(roleKey, {
                              [perm.key]: e.target.checked,
                            })
                          }
                          aria-label={`${perm.label} - ${db.rolePermissions[roleKey].label}`}
                          className="w-5 h-5 accent-emerald-800 cursor-pointer"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Backup & Restore */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-bold text-slate-900">
          النسخ الاحتياطي وإدارة البيانات
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          يمكنك تصدير نسخة احتياطية كاملة بصيغة JSON أو استعادتها في أي وقت، أو إعادة ضبط البيانات التجريبية.
        </p>

        {importError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
            {importError}
          </div>
        )}

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4 text-emerald-800" />
            <span>تصدير نسخة احتياطية (JSON)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 inline-flex items-center gap-2"
          >
            <Upload className="w-4 h-4 text-emerald-800" />
            <span>استيراد نسخة احتياطية</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>

        <div className="pt-3 border-t border-slate-100">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[42px] px-4 rounded-xl border border-red-200 bg-red-50 text-xs font-medium text-red-800 hover:bg-red-100 inline-flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>استعادة البيانات التجريبية الافتراضية</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-red-800 font-medium">
                هل أنت متأكد من مسح التعديلات واستعادة البيانات الافتراضية؟
              </span>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setConfirmReset(false);
                }}
                className="min-h-[40px] px-3.5 rounded-lg bg-red-700 text-white text-xs font-medium"
              >
                نعم، استعادة
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[40px] px-3.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-700"
              >
                إلغاء
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
