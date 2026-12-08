import {
  BookMarked,
  BookOpen,
  Calendar,
  CalendarCheck,
  CalendarOff,
  ClipboardCheck,
  Cloud,
  CloudOff,
  FileSpreadsheet,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  RefreshCw,
  Settings,
  Users,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { NavTab, useHawza } from '../context/HawzaContext';
import { getRoleLabel } from '../utils/calculations';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';

interface NavItem {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const {
    db,
    currentUser,
    currentPermissions,
    activeTab,
    setActiveTab,
    cloudStatus,
    isCloudAdmin,
    firebaseUser,
    signInWithGoogleCloud,
    initializeCloudWorkspace,
    refreshCloudData,
    loginAsUser,
    logout,
  } = useHawza();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navItems: NavItem[] = useMemo(() => {
    if (!currentUser || !currentPermissions) return [];
    const items: NavItem[] = [
      {
        id: 'overview',
        label: 'الرئيسية والملخص',
        shortLabel: 'الرئيسية',
        icon: <LayoutDashboard className="w-5 h-5" />,
      },
      {
        id: 'announcements',
        label: 'الإعلانات والتبليغات',
        shortLabel: 'التبليغات',
        icon: <Megaphone className="w-5 h-5" />,
      },
      {
        id: 'schedule',
        label: 'الجدول الأسبوعي',
        shortLabel: 'الجدول',
        icon: <Calendar className="w-5 h-5" />,
      },
    ];

    if (currentPermissions.canManageLevels) {
      items.push({
        id: 'levels',
        label: 'المستويات العلمية',
        shortLabel: 'المستويات',
        icon: <Layers className="w-5 h-5" />,
      });
    }

    if (currentPermissions.canManageSubjects) {
      items.push({
        id: 'subjects',
        label: 'المواد الدراسية',
        shortLabel: 'المواد',
        icon: <BookOpen className="w-5 h-5" />,
      });
    }

    if (currentPermissions.canManageAccounts) {
      items.push({
        id: 'accounts',
        label: 'المدرسون والطلاب',
        shortLabel: 'الحسابات',
        icon: <Users className="w-5 h-5" />,
      });
    }

    if (currentUser.role === 'student') {
      items.push({
        id: 'grades',
        label: 'موادي وعلاماتي',
        shortLabel: 'العلامات',
        icon: <GraduationCap className="w-5 h-5" />,
      });
      items.push({
        id: 'attendance',
        label: 'سجل الحضور',
        shortLabel: 'الحضور',
        icon: <CalendarCheck className="w-5 h-5" />,
      });
    } else {
      if (currentPermissions.canManageGrades || currentUser.role === 'teacher') {
        items.push({
          id: 'grades',
          label: 'العلامات والنتائج',
          shortLabel: 'العلامات',
          icon: <ClipboardCheck className="w-5 h-5" />,
        });
      }
      if (
        currentPermissions.canManageAttendance ||
        currentUser.role === 'teacher'
      ) {
        items.push({
          id: 'attendance',
          label: 'الحضور والغياب',
          shortLabel: 'الحضور',
          icon: <CalendarCheck className="w-5 h-5" />,
        });
      }
    }

    items.push({
      id: 'assignments',
      label: 'التكاليف والمباحثة',
      shortLabel: 'المباحثة',
      icon: <BookMarked className="w-5 h-5" />,
    });

    items.push({
      id: 'leaves',
      label: 'الإجازات والأعذار',
      shortLabel: 'الأعذار',
      icon: <CalendarOff className="w-5 h-5" />,
    });

    if (
      currentPermissions.canPrintClassSheets ||
      currentPermissions.canPrintTranscripts
    ) {
      items.push({
        id: 'reports',
        label:
          currentUser.role === 'student'
            ? 'إفادة الإنجاز'
            : 'الطباعة والإفادات',
        shortLabel: 'الطباعة',
        icon: <FileSpreadsheet className="w-5 h-5" />,
      });
    }

    if (currentPermissions.canEditSystemSettings) {
      items.push({
        id: 'settings',
        label: 'الإعدادات والصلاحيات',
        shortLabel: 'الإعدادات',
        icon: <Settings className="w-5 h-5" />,
      });
    }

    return items;
  }, [currentUser, currentPermissions]);

  // Mobile bottom bar displays 4 high-frequency primary tabs + More menu
  const mobilePrimaryTabs = useMemo(() => {
    const preferredOrder: NavTab[] = ['overview', 'grades', 'attendance', 'schedule'];
    const picked = preferredOrder
      .map((id) => navItems.find((i) => i.id === id))
      .filter((x): x is NavItem => Boolean(x));
    return picked.slice(0, 4);
  }, [navItems]);

  const activeNavObj = navItems.find((i) => i.id === activeTab) || navItems[0];

  const handleSelectTab = (id: NavTab) => {
    setActiveTab(id);
    setDrawerOpen(false);
  };

  if (!currentUser) return null;

  const canSwitchDemoAccount = currentUser.role === 'admin';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop RTL Right Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col bg-white border-l border-slate-200 sticky top-0 h-screen">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-3">
          <img
            src="/src/assets/images/hawza_emblem_1796662401864.jpg"
            alt="شعار الحوزة العلمية"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-lg object-contain border border-slate-200 bg-white p-0.5 shrink-0"
          />
          <div className="min-w-0">
            <div className="font-serif-hawza text-lg font-bold text-emerald-900 truncate">
              الحوزة العلمية
            </div>
            <div className="text-xs text-slate-500 truncate">
              {db.settings.academicYear}
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => {
            const isActive = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-emerald-800 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="shrink-0">{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* User Info & Quick Role Switcher */}
        <div className="p-3 border-t border-slate-200 space-y-2.5 bg-slate-50/70">
          <div className="px-2">
            <div className="text-sm font-semibold text-slate-900 truncate">
              {currentUser.fullName}
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
              <span className="text-emerald-800 font-medium">
                {getRoleLabel(currentUser.role)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{currentUser.code}</span>
            </div>
          </div>

          {canSwitchDemoAccount && (
            <div>
              <label htmlFor="desktop-role-switch" className="sr-only">
                معاينة دور آخر
              </label>
              <select
                id="desktop-role-switch"
                value={currentUser.id}
                onChange={(e) => loginAsUser(e.target.value)}
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              >
                {db.users
                  .filter((u) => u.active)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {getRoleLabel(u.role)}: {u.fullName}
                    </option>
                  ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={() => void logout()}
            className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 min-h-14 pt-safe py-1.5 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100"
              aria-label="فتح القائمة"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
              {activeNavObj?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {cloudStatus === 'connected' ? (
              <button
                type="button"
                onClick={() => void refreshCloudData()}
                title="تحديث البيانات من السحابة"
                className="min-h-[40px] px-3 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Cloud className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">متصل بالسحابة</span>
                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              </button>
            ) : currentUser.role === 'admin' ? (
              <button
                type="button"
                onClick={() => void signInWithGoogleCloud()}
                className="min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <CloudOff className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="hidden sm:inline">ربط بالسحابة</span>
              </button>
            ) : null}
            <PWAInstallButton />
          </div>
        </header>

        {/* Cloud Initialization Prompt (Explicit user action only) */}
        {cloudStatus === 'needs_init' && isCloudAdmin && (
          <div className="no-print bg-emerald-900 text-white px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs leading-relaxed">
              <strong>قاعدة البيانات السحابية جاهزة!</strong> لم تُرفع بيانات «الحوزة العلمية» إلى السحابة بعد. اضغط على الزر لرفع البيانات الحالية وتفعيل المزامنة عبر أندرويد وويندوز من أي مكان.
            </div>
            <button
              type="button"
              onClick={() => void initializeCloudWorkspace()}
              className="min-h-[40px] px-4 rounded-xl bg-white text-emerald-950 text-xs font-bold hover:bg-emerald-50 whitespace-nowrap shrink-0"
            >
              تهيئة ورفع البيانات إلى السحابة
            </button>
          </div>
        )}

        {/* Scrollable Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="التنقل السفلي"
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-[60px]">
          {mobilePrimaryTabs.map((item) => {
            const isActive = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-1 px-1 transition-colors ${
                  isActive
                    ? 'text-emerald-800'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <span className="shrink-0">{item.icon}</span>
                <span className="text-[11px] font-medium truncate max-w-full">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="h-full min-h-[44px] flex flex-col items-center justify-center gap-1 px-1 text-slate-600 hover:text-slate-900"
          >
            <Menu className="w-5 h-5" />
            <span className="text-[11px] font-medium">القائمة</span>
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative z-10 w-80 max-w-[85vw] bg-white h-full flex flex-col border-l border-slate-200 shadow-2xl">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/src/assets/images/hawza_emblem_1796662401864.jpg"
                  alt="شعار الحوزة العلمية"
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-lg object-contain border border-slate-200"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {currentUser.fullName}
                  </div>
                  <div className="text-xs text-emerald-800 font-medium">
                    {getRoleLabel(currentUser.role)} · {currentUser.code}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="إغلاق القائمة"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map((item) => {
                const isActive = item.id === activeTab;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`w-full min-h-[46px] px-4 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors ${
                      isActive
                        ? 'bg-emerald-800 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-4 border-t border-slate-200 space-y-3 bg-slate-50">
              {canSwitchDemoAccount && (
                <div>
                  <label
                    htmlFor="mobile-role-switch"
                    className="block text-xs font-medium text-slate-600 mb-1.5"
                  >
                    تبديل سريع للحساب
                  </label>
                  <select
                    id="mobile-role-switch"
                    value={currentUser.id}
                    onChange={(e) => {
                      loginAsUser(e.target.value);
                      setDrawerOpen(false);
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-800"
                  >
                    {db.users
                      .filter((u) => u.active)
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {getRoleLabel(u.role)}: {u.fullName}
                        </option>
                      ))}
                  </select>
                </div>
              )}
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-100 flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
};
