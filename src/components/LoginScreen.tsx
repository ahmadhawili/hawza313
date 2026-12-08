import {
  BookOpen,
  Cloud,
  KeyRound,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import React, { useState } from 'react';
import { useHawza } from '../context/HawzaContext';
import { getRoleLabel } from '../utils/calculations';
import { PWAInstallButton } from './PWAInstallButton';

export const LoginScreen: React.FC = () => {
  const {
    db,
    cloudStatus,
    cloudError,
    firebaseUser,
    isCloudAdmin,
    signInWithGoogleCloud,
    enterCloudAdmin,
    disconnectCloud,
    initializeCloudWorkspace,
    loginByCredentials,
    loginAsUser,
  } = useHawza();
  const [code, setCode] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = loginByCredentials(code, pin);
    if (!res.ok && res.error) {
      setError(res.error);
    }
  };

  const quickDemoUsers = [
    db.users.find((u) => u.role === 'admin' && u.active),
    db.users.find((u) => u.id === 'usr_t_1' && u.active),
    db.users.find((u) => u.id === 'usr_t_2' && u.active),
    db.users.find((u) => u.id === 'usr_s_1' && u.active),
    db.users.find((u) => u.id === 'usr_s_10' && u.active),
  ].filter(Boolean);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <span className="font-serif-hawza text-xl font-bold text-emerald-900 whitespace-nowrap truncate">
            الحوزة العلمية
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Primary Column: Cloud Sign-In & Credential Login */}
          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-4 mb-6">
                {!imgFailed ? (
                  <img
                    src="/src/assets/images/hawza_emblem_1796662401864.jpg"
                    alt="شعار الحوزة العلمية"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-16 h-16 rounded-xl object-contain border border-slate-200 bg-white p-1 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-emerald-900 text-white flex items-center justify-center shrink-0">
                    <BookOpen className="w-8 h-8" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-medium text-emerald-800">
                    {db.settings.branchName}
                  </p>
                  <h1 className="font-serif-hawza text-2xl sm:text-3xl font-bold text-slate-900 leading-snug mt-0.5">
                    الحوزة العلمية
                  </h1>
                  <p className="text-xs text-slate-500 mt-1">
                    العام الدراسي: {db.settings.academicYear}
                  </p>
                </div>
              </div>

              {/* Cloud Access CTA */}
              <div className="mb-5 p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                  <Cloud className="w-4 h-4 shrink-0" />
                  <span>الدخول السحابي المباشر (مزامنة من أي مكان)</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  سجّل دخولك عبر حساب Google للوصول إلى قاعدة بيانات الحوزة العلمية السحابية من هاتفك الأندرويد أو جهاز ويندوز في أي وقت.
                </p>

                {cloudStatus === 'pending_access' && firebaseUser ? (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 space-y-2">
                    <p>
                      تم التحقق من حسابك (<strong>{firebaseUser.email}</strong>)، ولكن لم يتم ربطه بملف طالب أو مدرس بعد. يرجى تزويد الإدارة برمز المستخدم التالي لربط حسابك:
                    </p>
                    <div
                      className="font-mono-num bg-white border border-amber-200 rounded px-2 py-1 text-[11px] select-all"
                      dir="ltr"
                    >
                      {firebaseUser.uid}
                    </div>
                    <button
                      type="button"
                      onClick={() => void disconnectCloud()}
                      className="text-xs font-semibold text-amber-900 underline"
                    >
                      تسجيل الخروج من هذا الحساب
                    </button>
                  </div>
                ) : firebaseUser && isCloudAdmin ? (
                  <div className="rounded-lg bg-white border border-emerald-200 p-3 text-xs text-slate-700 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-emerald-900 truncate">
                        متصل بالسحابة ({firebaseUser.email})
                      </span>
                      <button
                        type="button"
                        onClick={() => void disconnectCloud()}
                        className="text-[11px] font-semibold text-red-700 hover:underline shrink-0"
                      >
                        فصل الربط السحابي
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      تمت مزامنة بيانات الحوزة من السحابة. يمكنك الدخول كطالب أو مدرس برمز الحساب أدناه، أو الدخول إلى لوحة الإدارة:
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      {cloudStatus === 'needs_init' && (
                        <button
                          type="button"
                          onClick={() => void initializeCloudWorkspace()}
                          className="flex-1 min-h-[42px] px-3 rounded-xl bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 transition-colors flex items-center justify-center gap-1.5"
                        >
                          <Cloud className="w-4 h-4 shrink-0" />
                          <span>تهيئة ورفع البيانات للسحابة</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={enterCloudAdmin}
                        className="flex-1 min-h-[42px] px-3 rounded-xl bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-900 transition-colors flex items-center justify-center gap-1.5"
                      >
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>الدخول إلى لوحة الإدارة</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={cloudStatus === 'connecting'}
                    onClick={() => void signInWithGoogleCloud()}
                    className="w-full min-h-[48px] rounded-xl bg-emerald-800 text-white text-sm font-semibold hover:bg-emerald-900 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
                  >
                    <Cloud className="w-4 h-4" />
                    <span>
                      {cloudStatus === 'connecting'
                        ? 'جاري الاتصال بالسحابة...'
                        : 'تسجيل الدخول السحابي عبر Google'}
                    </span>
                  </button>
                )}

                {cloudError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                  >
                    {cloudError}
                  </div>
                )}
              </div>

              <div className="relative my-5 flex items-center">
                <div className="flex-1 border-t border-slate-200" />
                <span className="px-3 text-xs text-slate-400">
                  أو الدخول برمز الطالب / المدرس
                </span>
                <div className="flex-1 border-t border-slate-200" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="login-code"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    رمز الدخول أو رقم الطالب
                  </label>
                  <input
                    id="login-code"
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="مثال: admin أو t-baqir أو 101"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-pin"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    الرمز السري
                  </label>
                  <input
                    id="login-pin"
                    type="password"
                    inputMode="numeric"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="أدخل الرمز السري"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    required
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>دخول برمز الحساب</span>
                </button>
              </form>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
              <span>إشراف: {db.settings.deanName}</span>
              <span>سحابي · أندرويد · ويندوز</span>
            </div>
          </section>

          {/* Secondary Column: Cloud Access Guide (live) or Quick Demo Accounts (local) */}
          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            {cloudStatus === 'connected' ? (
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    بوابة الدخول المعتمدة (متصل بالسحابة)
                  </h2>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    النظام متصل بقاعدة البيانات السحابية الحية. يدخل كل مستخدم حسب صلاحياته المخصصة فقط دون إمكانية التبديل إلى حساب الإدارة.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start gap-3">
                    <Users className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        الطلاب والمدرسون
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        أدخل رمز الحساب والرقم السري في النموذج المجاور، أو سجّل الدخول بحساب Google المرتبط بملفك لدى الإدارة.
                      </p>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start gap-3">
                    <ShieldCheck className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        إدارة الحوزة العلمية
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        الدخول السحابي للإدارة متاح حصرياً لحساب الإدارة المعتمد عبر Google أو برمز الإدارة السري.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  الدخول السريع لمعاينة الأدوار
                </h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  يمكنك استعراض أقسام الحوزة العلمية فوراً في الوضع المحلي (المستويات، الجدول الأسبوعي، العلامات، الحضور، التكاليف والمباحثة، الأعذار، والإفادات الرسمية).
                </p>

                <div className="mt-5 divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {quickDemoUsers.map((user) => {
                    if (!user) return null;
                    const levelName = user.levelId
                      ? db.levels.find((l) => l.id === user.levelId)?.name
                      : null;
                    const roleIcon =
                      user.role === 'admin' ? (
                        <ShieldCheck className="w-5 h-5 text-emerald-800" />
                      ) : user.role === 'teacher' ? (
                        <UserCheck className="w-5 h-5 text-amber-700" />
                      ) : (
                        <Users className="w-5 h-5 text-slate-700" />
                      );

                    return (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => loginAsUser(user.id)}
                        className="w-full min-h-[58px] px-4 py-3 bg-white hover:bg-slate-50 active:bg-slate-100 transition-colors flex items-center justify-between gap-3 text-right"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
                            {roleIcon}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 truncate">
                              {user.fullName}
                            </div>
                            <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5 truncate">
                              <span className="font-medium text-emerald-800">
                                {getRoleLabel(user.role)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-num">
                                {user.code} / {user.pin}
                              </span>
                              {levelName && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate">{levelName}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-emerald-800 whitespace-nowrap shrink-0">
                          دخول
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
