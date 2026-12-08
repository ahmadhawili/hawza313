import {
  User as FirebaseUser,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { auth, googleProvider } from '../firebase';
import { firestoreSyncService } from '../services/firestoreSyncService';
import { storageService } from '../services/storageService';
import {
  AcademicLevel,
  Announcement,
  AssignmentTask,
  AttendanceRecord,
  AttendanceStatus,
  AuditLogEntry,
  GradeEntry,
  HawzaDatabase,
  HawzaSettings,
  LeaveRequest,
  Role,
  RolePermissions,
  ScheduleSlot,
  Subject,
  SubjectBonus,
  UserAccount,
} from '../types/hawza';
import { createId } from '../utils/calculations';

export type NavTab =
  | 'overview'
  | 'levels'
  | 'subjects'
  | 'accounts'
  | 'schedule'
  | 'grades'
  | 'attendance'
  | 'assignments'
  | 'announcements'
  | 'leaves'
  | 'reports'
  | 'settings';

export type CloudSyncStatus = 'local' | 'connecting' | 'connected' | 'needs_init' | 'pending_access';

interface HawzaContextValue {
  db: HawzaDatabase;
  currentUser: UserAccount | null;
  currentPermissions: RolePermissions | null;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  // Cloud & Auth
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  cloudStatus: CloudSyncStatus;
  isCloudAdmin: boolean;
  cloudError: string;
  signInWithGoogleCloud: () => Promise<void>;
  enterCloudAdmin: () => void;
  disconnectCloud: () => Promise<void>;
  initializeCloudWorkspace: () => Promise<void>;
  refreshCloudData: () => Promise<void>;
  // Local / Role preview login
  loginByCredentials: (code: string, pin: string) => { ok: boolean; error?: string };
  loginAsUser: (userId: string) => void;
  logout: () => Promise<void>;
  // Levels CRUD + Bulk Promotion
  addLevel: (data: Omit<AcademicLevel, 'id' | 'order'>) => void;
  updateLevel: (id: string, data: Partial<Omit<AcademicLevel, 'id'>>) => void;
  moveLevel: (id: string, direction: 'up' | 'down') => void;
  deleteLevel: (id: string) => { ok: boolean; error?: string };
  promoteLevelStudents: (fromLevelId: string, toLevelId: string, studentIds: string[]) => void;
  // Subjects CRUD
  addSubject: (data: Omit<Subject, 'id'>) => void;
  updateSubject: (id: string, data: Partial<Omit<Subject, 'id'>>) => void;
  deleteSubject: (id: string) => void;
  // Users CRUD
  addUser: (data: Omit<UserAccount, 'id'>) => void;
  updateUser: (id: string, data: Partial<Omit<UserAccount, 'id'>>) => void;
  deleteUser: (id: string) => { ok: boolean; error?: string };
  // Grades & Bonus
  addGrade: (data: {
    studentId: string;
    subjectId: string;
    score: number;
    maxScore: number;
    examName?: string;
    date: string;
  }) => void;
  updateGrade: (
    id: string,
    data: Partial<Pick<GradeEntry, 'score' | 'maxScore' | 'examName' | 'date'>>,
  ) => void;
  deleteGrade: (id: string) => void;
  upsertBonus: (data: {
    studentId: string;
    subjectId: string;
    bonusScore: number;
    reason: string;
  }) => void;
  // Attendance
  saveAttendanceBatch: (
    entries: Array<{
      studentId: string;
      subjectId: string;
      levelId: string;
      date: string;
      status: AttendanceStatus;
      note?: string;
    }>,
  ) => void;
  // Schedule
  addScheduleSlot: (data: Omit<ScheduleSlot, 'id'>) => void;
  updateScheduleSlot: (id: string, data: Partial<Omit<ScheduleSlot, 'id'>>) => void;
  deleteScheduleSlot: (id: string) => void;
  // Announcements
  addAnnouncement: (data: {
    title: string;
    body: string;
    targetRole: Announcement['targetRole'];
    targetLevelId?: string;
    priority: Announcement['priority'];
    pinned: boolean;
  }) => void;
  updateAnnouncement: (
    id: string,
    data: Partial<
      Pick<
        Announcement,
        'title' | 'body' | 'targetRole' | 'targetLevelId' | 'priority' | 'pinned'
      >
    >,
  ) => void;
  deleteAnnouncement: (id: string) => void;
  // Assignments / Mubahatha
  addAssignment: (data: {
    subjectId: string;
    levelId: string;
    title: string;
    description: string;
    dueDate: string;
    type: AssignmentTask['type'];
    resourceUrl?: string;
  }) => void;
  updateAssignment: (
    id: string,
    data: Partial<
      Pick<
        AssignmentTask,
        'subjectId' | 'levelId' | 'title' | 'description' | 'dueDate' | 'type' | 'resourceUrl'
      >
    >,
  ) => void;
  toggleAssignmentComplete: (assignmentId: string, studentId: string) => void;
  deleteAssignment: (id: string) => void;
  // Leave Requests
  submitLeaveRequest: (data: {
    fromDate: string;
    toDate: string;
    reason: string;
  }) => void;
  updateLeaveRequest: (
    id: string,
    data: Partial<
      Pick<LeaveRequest, 'fromDate' | 'toDate' | 'reason' | 'status' | 'reviewNote'>
    >,
  ) => void;
  deleteLeaveRequest: (id: string) => void;
  reviewLeaveRequest: (
    id: string,
    status: 'approved' | 'rejected',
    reviewNote: string,
    markExcusedInAttendance: boolean,
  ) => void;
  // Settings & Permissions & Backup
  updateSettings: (data: Partial<HawzaSettings>) => void;
  updateRolePermissions: (role: Role, data: Partial<RolePermissions>) => void;
  resetDemoData: () => void;
  importDatabase: (jsonText: string) => { ok: boolean; error?: string };
}

const HawzaContext = createContext<HawzaContextValue | null>(null);

export function isTabAllowedForUser(
  tab: NavTab,
  user: UserAccount | null,
  perms: RolePermissions | null,
): boolean {
  if (!user || !perms) return false;
  if (user.role === 'admin') return true;
  switch (tab) {
    case 'overview':
    case 'announcements':
    case 'schedule':
    case 'assignments':
    case 'leaves':
      return true;
    case 'levels':
      return perms.canManageLevels;
    case 'subjects':
      return perms.canManageSubjects;
    case 'accounts':
      return perms.canManageAccounts;
    case 'grades':
      return user.role === 'student' || user.role === 'teacher' || perms.canManageGrades;
    case 'attendance':
      return user.role === 'student' || user.role === 'teacher' || perms.canManageAttendance;
    case 'reports':
      return perms.canPrintClassSheets || perms.canPrintTranscripts;
    case 'settings':
      return perms.canEditSystemSettings;
    default:
      return false;
  }
}

export const HawzaProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [db, setDb] = useState<HawzaDatabase>(() => storageService.loadDatabase());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    const saved = storageService.getActiveUserId();
    return saved || null;
  });
  const [activeTabState, setActiveTabState] = useState<NavTab>(() => {
    if (typeof window !== 'undefined') {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      const allowedTabs: NavTab[] = [
        'overview',
        'levels',
        'subjects',
        'accounts',
        'schedule',
        'grades',
        'attendance',
        'assignments',
        'announcements',
        'leaves',
        'reports',
        'settings',
      ];
      if (tabParam && allowedTabs.includes(tabParam as NavTab)) {
        return tabParam as NavTab;
      }
    }
    return 'overview';
  });

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>('local');
  const [isCloudAdmin, setIsCloudAdmin] = useState(false);
  const [cloudError, setCloudError] = useState('');

  useEffect(() => {
    storageService.saveDatabase(db);
  }, [db]);

  const loadCloudWorkspace = async (fbUser: FirebaseUser) => {
    setCloudStatus('connecting');
    setCloudError('');
    try {
      const result = await firestoreSyncService.ensureUserAndLoadWorkspace(fbUser);
      setIsCloudAdmin(result.isAdmin);
      if (!result.workspaceExists) {
        if (result.isAdmin) {
          setCloudStatus('needs_init');
          // Do not force-switch a logged-out user or non-admin into Admin automatically
        } else {
          setCloudStatus('pending_access');
          setCurrentUserId(null);
          storageService.setActiveUserId(null);
        }
        return;
      }

      if (result.db) {
        setDb(result.db);
        setCloudStatus('connected');

        if (!result.isAdmin) {
          // Non-admin Google users are strictly bound to their linked Hawza account
          const matched =
            (result.linkedHawzaUserId &&
              result.db.users.find(
                (u) => u.id === result.linkedHawzaUserId && u.active,
              )) ||
            result.db.users.find((u) => u.linkedUid === fbUser.uid && u.active) ||
            null;

          if (matched) {
            setCurrentUserId(matched.id);
            storageService.setActiveUserId(matched.id);
          } else {
            setCloudStatus('pending_access');
            setCurrentUserId(null);
            storageService.setActiveUserId(null);
          }
          return;
        }

        // For Cloud Admin: preserve an already-active user session (e.g. a student logged in on this device)
        // instead of hijacking back to Admin on sync/reload; and if logged out, stay on LoginScreen.
        const activeSavedId = storageService.getActiveUserId();
        const existingSavedUser = activeSavedId
          ? result.db.users.find((u) => u.id === activeSavedId && u.active)
          : null;
        if (existingSavedUser) {
          setCurrentUserId(existingSavedUser.id);
        } else {
          setCurrentUserId(null);
          storageService.setActiveUserId(null);
        }
      }
    } catch (err) {
      setCloudError(
        err instanceof Error
          ? err.message
          : 'تعذر الاتصال بقاعدة البيانات السحابية.',
      );
      setCloudStatus('local');
    }
  };

  useEffect(() => {
    void getRedirectResult(auth).catch(() => {
      // Ignore redirect errors if none pending
    });
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        void loadCloudWorkspace(fbUser);
      } else {
        setCloudStatus('local');
        setIsCloudAdmin(false);
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isCloudLive = cloudStatus === 'connected' && !!firebaseUser;

  const currentUser = useMemo(() => {
    if (!currentUserId) return null;
    return db.users.find((u) => u.id === currentUserId && u.active) || null;
  }, [db.users, currentUserId]);

  const currentPermissions = useMemo(() => {
    if (!currentUser) return null;
    return db.rolePermissions[currentUser.role] || null;
  }, [currentUser, db.rolePermissions]);

  const activeTab: NavTab = useMemo(() => {
    if (!currentUser || !currentPermissions) return activeTabState;
    return isTabAllowedForUser(activeTabState, currentUser, currentPermissions)
      ? activeTabState
      : 'overview';
  }, [activeTabState, currentUser, currentPermissions]);

  const setActiveTab = (tab: NavTab) => {
    if (
      currentUser &&
      currentPermissions &&
      !isTabAllowedForUser(tab, currentUser, currentPermissions)
    ) {
      setActiveTabState('overview');
      return;
    }
    setActiveTabState(tab);
  };

  useEffect(() => {
    if (
      currentUser &&
      currentPermissions &&
      !isTabAllowedForUser(activeTabState, currentUser, currentPermissions)
    ) {
      setActiveTabState('overview');
    }
  }, [currentUser, currentPermissions, activeTabState]);

  const signInWithGoogleCloud = async () => {
    setCloudError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch {
          setCloudError('تعذر إتمام تسجيل الدخول عبر Google. حاول مرة أخرى.');
          return;
        }
      }
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setCloudError('تعذر إتمام تسجيل الدخول عبر Google. حاول مرة أخرى.');
      }
    }
  };

  const initializeCloudWorkspace = async () => {
    if (!firebaseUser) return;
    setCloudStatus('connecting');
    setCloudError('');
    try {
      await firestoreSyncService.initializeCloudWorkspace(firebaseUser, db);
      await loadCloudWorkspace(firebaseUser);
    } catch (err) {
      setCloudError(
        err instanceof Error
          ? err.message
          : 'تعذر تهيئة البيانات في السحابة.',
      );
      setCloudStatus('needs_init');
    }
  };

  const refreshCloudData = async () => {
    if (!firebaseUser) return;
    await loadCloudWorkspace(firebaseUser);
  };

  const makeLog = (
    category: AuditLogEntry['category'],
    summary: string,
  ): AuditLogEntry => {
    return {
      id: createId('log'),
      timestamp: new Date().toISOString(),
      actorName: currentUser ? currentUser.fullName : 'النظام',
      actorRole: currentUser ? currentUser.role : 'admin',
      category,
      summary,
    };
  };

  const syncLogIfCloud = (entry: AuditLogEntry) => {
    if (isCloudLive) {
      void firestoreSyncService.appendAuditLog(entry);
    }
  };

  const enterCloudAdmin = () => {
    if (!firebaseUser || !isCloudAdmin) return;
    const adminUser =
      db.users.find((u) => u.linkedUid === firebaseUser.uid && u.active) ||
      db.users.find((u) => u.role === 'admin' && u.active);
    if (adminUser) {
      setCurrentUserId(adminUser.id);
      storageService.setActiveUserId(adminUser.id);
      setActiveTabState('overview');
    }
  };

  const disconnectCloud = async () => {
    setCurrentUserId(null);
    storageService.setActiveUserId(null);
    setActiveTabState('overview');
    if (firebaseUser) {
      try {
        await signOut(auth);
      } catch {
        // Ignore signOut errors
      }
    }
  };

  const loginByCredentials = (code: string, pin: string) => {
    const trimmedCode = code.trim();
    const trimmedPin = pin.trim();
    const found = db.users.find(
      (u) =>
        u.code.toLowerCase() === trimmedCode.toLowerCase() &&
        u.pin === trimmedPin,
    );
    if (!found) {
      return { ok: false, error: 'رمز الدخول أو الرقم السري غير صحيح' };
    }
    if (!found.active) {
      return {
        ok: false,
        error: 'هذا الحساب موقوف حالياً، يرجى مراجعة الإدارة',
      };
    }
    setCurrentUserId(found.id);
    storageService.setActiveUserId(found.id);
    setActiveTabState('overview');
    return { ok: true };
  };

  const loginAsUser = (userId: string) => {
    const found = db.users.find((u) => u.id === userId && u.active);
    if (!found) return;
    // Prevent non-admin active sessions from escalating to another account
    if (currentUser && currentUser.role !== 'admin') {
      return;
    }
    setCurrentUserId(found.id);
    storageService.setActiveUserId(found.id);
    setActiveTabState('overview');
  };

  const logout = async () => {
    setCurrentUserId(null);
    storageService.setActiveUserId(null);
    setActiveTabState('overview');
    // Keep Cloud synced if Cloud Admin signed in so students/teachers on the device can log in with code/PIN;
    // for non-admin Google accounts, sign out of Firebase cleanly.
    if (firebaseUser && !isCloudAdmin) {
      try {
        await signOut(auth);
      } catch {
        // Ignore signOut errors
      }
    }
  };

  // Levels CRUD
  const addLevel = (data: Omit<AcademicLevel, 'id' | 'order'>) => {
    const maxOrder = db.levels.reduce((m, l) => Math.max(m, l.order), 0);
    const next: AcademicLevel = {
      id: createId('lvl'),
      name: data.name.trim(),
      description: data.description.trim(),
      order: maxOrder + 1,
    };
    const log = makeLog('levels', `إضافة مستوى علمي جديد: ${next.name}`);
    setDb((prev) => ({
      ...prev,
      levels: [...prev.levels, next],
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.saveLevel(next);
      syncLogIfCloud(log);
    }
  };

  const updateLevel = (
    id: string,
    data: Partial<Omit<AcademicLevel, 'id'>>,
  ) => {
    const target = db.levels.find((l) => l.id === id);
    if (!target) return;
    const updated: AcademicLevel = { ...target, ...data };
    const log = makeLog('levels', `تعديل المستوى العلمي: ${updated.name}`);
    setDb((prev) => ({
      ...prev,
      levels: prev.levels.map((l) => (l.id === id ? updated : l)),
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.saveLevel(updated);
      syncLogIfCloud(log);
    }
  };

  const moveLevel = (id: string, direction: 'up' | 'down') => {
    const sorted = [...db.levels].sort((a, b) => a.order - b.order);
    const idx = sorted.findIndex((l) => l.id === id);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;
    const temp = sorted[idx];
    sorted[idx] = sorted[swapIdx];
    sorted[swapIdx] = temp;
    const reordered = sorted.map((l, i) => ({ ...l, order: i + 1 }));
    const log = makeLog('levels', `تعديل ترتيب المستوى: ${temp.name}`);
    setDb((prev) => ({
      ...prev,
      levels: reordered,
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      for (const lvl of reordered) {
        void firestoreSyncService.saveLevel(lvl);
      }
      syncLogIfCloud(log);
    }
  };

  const deleteLevel = (id: string) => {
    const hasStudents = db.users.some(
      (u) => u.role === 'student' && u.levelId === id,
    );
    const hasSubjects = db.subjects.some((s) => s.levelId === id);
    if (hasStudents || hasSubjects) {
      return {
        ok: false,
        error: 'لا يمكن حذف مستوى يضم طلاباً أو مواد دراسية؛ انقلهم أولاً.',
      };
    }
    const target = db.levels.find((l) => l.id === id);
    const filtered = db.levels
      .filter((l) => l.id !== id)
      .sort((a, b) => a.order - b.order)
      .map((l, i) => ({ ...l, order: i + 1 }));
    const log = makeLog('levels', `حذف المستوى العلمي: ${target?.name || id}`);
    setDb((prev) => ({
      ...prev,
      levels: filtered,
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.deleteLevel(id);
      syncLogIfCloud(log);
    }
    return { ok: true };
  };

  const promoteLevelStudents = (
    fromLevelId: string,
    toLevelId: string,
    studentIds: string[],
  ) => {
    if (studentIds.length === 0 || fromLevelId === toLevelId) return;
    const toLevel = db.levels.find((l) => l.id === toLevelId);
    const idSet = new Set(studentIds);
    const updatedUsers: UserAccount[] = [];
    const nextUsers = db.users.map((u) => {
      if (u.role === 'student' && idSet.has(u.id)) {
        const up = { ...u, levelId: toLevelId };
        updatedUsers.push(up);
        return up;
      }
      return u;
    });
    const log = makeLog(
      'levels',
      `ترقية ${updatedUsers.length} طالب إلى مستوى ${toLevel?.name || ''}`,
    );
    setDb((prev) => ({
      ...prev,
      users: nextUsers,
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      for (const u of updatedUsers) {
        void firestoreSyncService.saveUser(u);
      }
      syncLogIfCloud(log);
    }
  };

  // Subjects CRUD
  const addSubject = (data: Omit<Subject, 'id'>) => {
    const next: Subject = {
      id: createId('sub'),
      ...data,
      name: data.name.trim(),
    };
    const log = makeLog('subjects', `إضافة مادة دراسية: ${next.name}`);
    setDb((prev) => ({
      ...prev,
      subjects: [...prev.subjects, next],
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.saveSubject(next);
      syncLogIfCloud(log);
    }
  };

  const updateSubject = (id: string, data: Partial<Omit<Subject, 'id'>>) => {
    const target = db.subjects.find((s) => s.id === id);
    if (!target) return;
    const updated: Subject = { ...target, ...data };
    const log = makeLog('subjects', `تعديل المادة الدراسية: ${updated.name}`);
    setDb((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => (s.id === id ? updated : s)),
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.saveSubject(updated);
      syncLogIfCloud(log);
    }
  };

  const deleteSubject = (id: string) => {
    const target = db.subjects.find((s) => s.id === id);
    const log = makeLog('subjects', `حذف المادة: ${target?.name || id}`);
    setDb((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((s) => s.id !== id),
      grades: prev.grades.filter((g) => g.subjectId !== id),
      bonuses: prev.bonuses.filter((b) => b.subjectId !== id),
      attendance: prev.attendance.filter((a) => a.subjectId !== id),
      schedule: prev.schedule.filter((sc) => sc.subjectId !== id),
      assignments: prev.assignments.filter((asg) => asg.subjectId !== id),
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.deleteSubject(id);
      syncLogIfCloud(log);
    }
  };

  // Users CRUD
  const addUser = (data: Omit<UserAccount, 'id'>) => {
    const next: UserAccount = {
      id: createId('usr'),
      ...data,
      fullName: data.fullName.trim(),
      code: data.code.trim(),
    };
    const log = makeLog('users', `إضافة حساب جديد: ${next.fullName}`);
    setDb((prev) => ({
      ...prev,
      users: [...prev.users, next],
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.saveUser(next);
      syncLogIfCloud(log);
    }
  };

  const updateUser = (id: string, data: Partial<Omit<UserAccount, 'id'>>) => {
    const target = db.users.find((u) => u.id === id);
    if (!target) return;
    const updated: UserAccount = { ...target, ...data };
    const log = makeLog('users', `تحديث بيانات الحساب: ${updated.fullName}`);
    setDb((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === id ? updated : u)),
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.saveUser(updated);
      syncLogIfCloud(log);
    }
  };

  const deleteUser = (id: string) => {
    if (currentUser?.id === id) {
      return { ok: false, error: 'لا يمكن حذف الحساب النشط حالياً.' };
    }
    const target = db.users.find((u) => u.id === id);
    const log = makeLog('users', `حذف الحساب: ${target?.fullName || id}`);
    setDb((prev) => ({
      ...prev,
      users: prev.users.filter((u) => u.id !== id),
      subjects: prev.subjects.map((s) => ({
        ...s,
        teacherIds: s.teacherIds.filter((tid) => tid !== id),
      })),
      grades: prev.grades.filter((g) => g.studentId !== id),
      bonuses: prev.bonuses.filter((b) => b.studentId !== id),
      attendance: prev.attendance.filter((a) => a.studentId !== id),
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.deleteUser(id);
      syncLogIfCloud(log);
    }
    return { ok: true };
  };

  // Grades & Bonus
  const addGrade = (data: {
    studentId: string;
    subjectId: string;
    score: number;
    maxScore: number;
    examName?: string;
    date: string;
  }) => {
    if (!currentUser) return;
    const student = db.users.find((u) => u.id === data.studentId);
    const subject = db.subjects.find((s) => s.id === data.subjectId);
    const next: GradeEntry = {
      id: createId('grd'),
      studentId: data.studentId,
      studentUid: student?.linkedUid || '',
      subjectId: data.subjectId,
      score: data.score,
      maxScore: data.maxScore || 100,
      examName: data.examName?.trim() || '',
      date: data.date,
      enteredById: currentUser.id,
      enteredByName: currentUser.fullName,
      updatedAt: new Date().toISOString(),
    };
    const examLabel = next.examName ? ` (${next.examName})` : '';
    const log = makeLog(
      'grades',
      `إضافة علامة ${next.score}/${next.maxScore}${examLabel} للطالب ${student?.fullName || ''} في ${subject?.name || ''}`,
    );
    setDb((prev) => ({
      ...prev,
      grades: [...prev.grades, next],
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.saveGrade(next);
      syncLogIfCloud(log);
    }
  };

  const updateGrade = (
    id: string,
    data: Partial<Pick<GradeEntry, 'score' | 'maxScore' | 'examName' | 'date'>>,
  ) => {
    const old = db.grades.find((g) => g.id === id);
    if (!old) return;
    const student = db.users.find((u) => u.id === old.studentId);
    const subject = db.subjects.find((s) => s.id === old.subjectId);
    const updated: GradeEntry = {
      ...old,
      ...data,
      examName: data.examName !== undefined ? data.examName.trim() : old.examName,
      updatedAt: new Date().toISOString(),
    };
    const log = makeLog(
      'grades',
      `تعديل علامة الطالب ${student?.fullName || ''} في ${subject?.name || ''} إلى ${updated.score}`,
    );
    setDb((prev) => ({
      ...prev,
      grades: prev.grades.map((g) => (g.id === id ? updated : g)),
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.saveGrade(updated);
      syncLogIfCloud(log);
    }
  };

  const deleteGrade = (id: string) => {
    const old = db.grades.find((g) => g.id === id);
    const student = db.users.find((u) => u.id === old?.studentId);
    const subject = db.subjects.find((s) => s.id === old?.subjectId);
    const log = makeLog(
      'grades',
      `حذف علامة للطالب ${student?.fullName || ''} في مادة ${subject?.name || ''}`,
    );
    setDb((prev) => ({
      ...prev,
      grades: prev.grades.filter((g) => g.id !== id),
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.deleteGrade(id);
      syncLogIfCloud(log);
    }
  };

  const upsertBonus = (data: {
    studentId: string;
    subjectId: string;
    bonusScore: number;
    reason: string;
  }) => {
    if (!currentUser) return;
    const student = db.users.find((u) => u.id === data.studentId);
    const subject = db.subjects.find((s) => s.id === data.subjectId);
    const existing = db.bonuses.find(
      (b) => b.studentId === data.studentId && b.subjectId === data.subjectId,
    );
    const sign = data.bonusScore > 0 ? `+${data.bonusScore}` : `${data.bonusScore}`;
    const log = makeLog(
      'grades',
      `تعديل درجة الإضافة/المواظبة (${sign}) للطالب ${student?.fullName || ''} في ${subject?.name || ''}`,
    );

    if (data.bonusScore === 0 && !data.reason.trim()) {
      setDb((prev) => ({
        ...prev,
        bonuses: prev.bonuses.filter(
          (b) => !(b.studentId === data.studentId && b.subjectId === data.subjectId),
        ),
        auditLogs: [log, ...prev.auditLogs].slice(0, 120),
      }));
      if (isCloudLive && existing) {
        void firestoreSyncService.deleteBonus(existing.id);
        syncLogIfCloud(log);
      }
      return;
    }

    const nextBonus: SubjectBonus = {
      id: existing ? existing.id : createId('bon'),
      studentId: data.studentId,
      studentUid: student?.linkedUid || '',
      subjectId: data.subjectId,
      bonusScore: data.bonusScore,
      reason: data.reason.trim(),
      updatedByName: currentUser.fullName,
      updatedAt: new Date().toISOString(),
    };

    setDb((prev) => ({
      ...prev,
      bonuses: existing
        ? prev.bonuses.map((b) => (b.id === existing.id ? nextBonus : b))
        : [...prev.bonuses, nextBonus],
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));

    if (isCloudLive) {
      void firestoreSyncService.saveBonus(nextBonus);
      syncLogIfCloud(log);
    }
  };

  // Attendance
  const saveAttendanceBatch = (
    entries: Array<{
      studentId: string;
      subjectId: string;
      levelId: string;
      date: string;
      status: AttendanceStatus;
      note?: string;
    }>,
  ) => {
    if (!currentUser || entries.length === 0) return;
    const now = new Date().toISOString();
    const updated = [...db.attendance];
    const touchedRecords: AttendanceRecord[] = [];

    for (const item of entries) {
      const st = db.users.find((u) => u.id === item.studentId);
      const idx = updated.findIndex(
        (a) =>
          a.studentId === item.studentId &&
          a.subjectId === item.subjectId &&
          a.date === item.date,
      );
      if (idx >= 0) {
        const rec: AttendanceRecord = {
          ...updated[idx],
          status: item.status,
          note: item.note?.trim() || '',
          recordedById: currentUser.id,
          recordedByName: currentUser.fullName,
          updatedAt: now,
        };
        updated[idx] = rec;
        touchedRecords.push(rec);
      } else {
        const rec: AttendanceRecord = {
          id: createId('att'),
          studentId: item.studentId,
          studentUid: st?.linkedUid || '',
          subjectId: item.subjectId,
          levelId: item.levelId,
          date: item.date,
          status: item.status,
          note: item.note?.trim() || '',
          recordedById: currentUser.id,
          recordedByName: currentUser.fullName,
          updatedAt: now,
        };
        updated.push(rec);
        touchedRecords.push(rec);
      }
    }

    const sub = db.subjects.find((s) => s.id === entries[0].subjectId);
    const log = makeLog(
      'attendance',
      `حفظ سجل حضور (${entries.length} طالب) لمادة ${sub?.name || ''} بتاريخ ${entries[0].date}`,
    );
    setDb((prev) => ({
      ...prev,
      attendance: updated,
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.saveAttendanceBatch(touchedRecords);
      syncLogIfCloud(log);
    }
  };

  // Schedule
  const addScheduleSlot = (data: Omit<ScheduleSlot, 'id'>) => {
    const next: ScheduleSlot = { id: createId('sch'), ...data };
    const sub = db.subjects.find((s) => s.id === data.subjectId);
    const log = makeLog('schedule', `إضافة حصة للجدول الأسبوعي: ${sub?.name || ''}`);
    setDb((prev) => ({
      ...prev,
      schedule: [...prev.schedule, next],
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.saveScheduleSlot(next);
      syncLogIfCloud(log);
    }
  };

  const updateScheduleSlot = (
    id: string,
    data: Partial<Omit<ScheduleSlot, 'id'>>,
  ) => {
    const existing = db.schedule.find((s) => s.id === id);
    if (!existing) return;
    const updated: ScheduleSlot = { ...existing, ...data };
    const sub = db.subjects.find((s) => s.id === updated.subjectId);
    const log = makeLog('schedule', `تعديل حصة في الجدول الأسبوعي: ${sub?.name || ''}`);
    setDb((prev) => ({
      ...prev,
      schedule: prev.schedule.map((s) => (s.id === id ? updated : s)),
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.saveScheduleSlot(updated);
      syncLogIfCloud(log);
    }
  };

  const deleteScheduleSlot = (id: string) => {
    const log = makeLog('schedule', 'حذف حصة من الجدول الأسبوعي');
    setDb((prev) => ({
      ...prev,
      schedule: prev.schedule.filter((s) => s.id !== id),
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.deleteScheduleSlot(id);
      syncLogIfCloud(log);
    }
  };

  // Announcements
  const addAnnouncement = (data: {
    title: string;
    body: string;
    targetRole: Announcement['targetRole'];
    targetLevelId?: string;
    priority: Announcement['priority'];
    pinned: boolean;
  }) => {
    if (!currentUser) return;
    const next: Announcement = {
      id: createId('ann'),
      title: data.title.trim(),
      body: data.body.trim(),
      targetRole: data.targetRole,
      targetLevelId: data.targetLevelId || undefined,
      priority: data.priority,
      pinned: data.pinned,
      authorId: firebaseUser?.uid || currentUser.id,
      authorName: currentUser.fullName,
      createdAt: new Date().toISOString(),
    };
    const log = makeLog('announcements', `نشر إعلان: ${next.title}`);
    setDb((prev) => ({
      ...prev,
      announcements: [next, ...prev.announcements],
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.createAnnouncement(next);
      syncLogIfCloud(log);
    }
  };

  const updateAnnouncement = (
    id: string,
    data: Partial<
      Pick<
        Announcement,
        'title' | 'body' | 'targetRole' | 'targetLevelId' | 'priority' | 'pinned'
      >
    >,
  ) => {
    const existing = db.announcements.find((a) => a.id === id);
    if (!existing) return;
    const updated: Announcement = {
      ...existing,
      ...data,
      title: data.title !== undefined ? data.title.trim() : existing.title,
      body: data.body !== undefined ? data.body.trim() : existing.body,
    };
    const log = makeLog('announcements', `تعديل إعلان: ${updated.title}`);
    setDb((prev) => ({
      ...prev,
      announcements: prev.announcements.map((a) => (a.id === id ? updated : a)),
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.updateAnnouncement(updated);
      syncLogIfCloud(log);
    }
  };

  const deleteAnnouncement = (id: string) => {
    const log = makeLog('announcements', 'حذف إعلان من لوحة التبليغات');
    setDb((prev) => ({
      ...prev,
      announcements: prev.announcements.filter((a) => a.id !== id),
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.deleteAnnouncement(id);
      syncLogIfCloud(log);
    }
  };

  // Assignments & Mubahatha
  const addAssignment = (data: {
    subjectId: string;
    levelId: string;
    title: string;
    description: string;
    dueDate: string;
    type: AssignmentTask['type'];
    resourceUrl?: string;
  }) => {
    if (!currentUser) return;
    const next: AssignmentTask = {
      id: createId('asg'),
      subjectId: data.subjectId,
      levelId: data.levelId,
      title: data.title.trim(),
      description: data.description.trim(),
      dueDate: data.dueDate,
      type: data.type,
      resourceUrl: data.resourceUrl?.trim() || undefined,
      teacherId: currentUser.id,
      teacherName: currentUser.fullName,
      completedByIds: [],
      createdAt: new Date().toISOString(),
    };
    const log = makeLog('assignments', `إضافة تكليف/مباحثة: ${next.title}`);
    setDb((prev) => ({
      ...prev,
      assignments: [next, ...prev.assignments],
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.saveAssignment(next, true);
      syncLogIfCloud(log);
    }
  };

  const updateAssignment = (
    id: string,
    data: Partial<
      Pick<
        AssignmentTask,
        'subjectId' | 'levelId' | 'title' | 'description' | 'dueDate' | 'type' | 'resourceUrl'
      >
    >,
  ) => {
    const existing = db.assignments.find((a) => a.id === id);
    if (!existing) return;
    const updated: AssignmentTask = {
      ...existing,
      ...data,
      title: data.title !== undefined ? data.title.trim() : existing.title,
      description:
        data.description !== undefined
          ? data.description.trim()
          : existing.description,
      resourceUrl:
        data.resourceUrl !== undefined
          ? data.resourceUrl.trim() || undefined
          : existing.resourceUrl,
    };
    const log = makeLog('assignments', `تعديل تكليف/مباحثة: ${updated.title}`);
    setDb((prev) => ({
      ...prev,
      assignments: prev.assignments.map((a) => (a.id === id ? updated : a)),
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.saveAssignment(updated, false);
      syncLogIfCloud(log);
    }
  };

  const toggleAssignmentComplete = (assignmentId: string, studentId: string) => {
    const target = db.assignments.find((a) => a.id === assignmentId);
    if (!target) return;
    const exists = target.completedByIds.includes(studentId);
    const updated: AssignmentTask = {
      ...target,
      completedByIds: exists
        ? target.completedByIds.filter((id) => id !== studentId)
        : [...target.completedByIds, studentId],
    };
    setDb((prev) => ({
      ...prev,
      assignments: prev.assignments.map((a) =>
        a.id === assignmentId ? updated : a,
      ),
    }));
    if (isCloudLive) {
      void firestoreSyncService.toggleAssignmentCompletion(
        assignmentId,
        updated.completedByIds,
      );
    }
  };

  const deleteAssignment = (id: string) => {
    const log = makeLog('assignments', 'حذف تكليف دراسي');
    setDb((prev) => ({
      ...prev,
      assignments: prev.assignments.filter((a) => a.id !== id),
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.deleteAssignment(id);
      syncLogIfCloud(log);
    }
  };

  // Leave Requests
  const submitLeaveRequest = (data: {
    fromDate: string;
    toDate: string;
    reason: string;
  }) => {
    if (!currentUser) return;
    const next: LeaveRequest = {
      id: createId('lvr'),
      studentId: currentUser.id,
      studentUid: firebaseUser?.uid || currentUser.linkedUid || '',
      studentName: currentUser.fullName,
      levelId: currentUser.levelId,
      fromDate: data.fromDate,
      toDate: data.toDate,
      reason: data.reason.trim(),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    const log = makeLog(
      'leaves',
      `تقديم طلب إجازة/عذر من الطالب ${currentUser.fullName}`,
    );
    setDb((prev) => ({
      ...prev,
      leaveRequests: [next, ...prev.leaveRequests],
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.createLeaveRequest(next);
    }
  };

  const updateLeaveRequest = (
    id: string,
    data: Partial<
      Pick<LeaveRequest, 'fromDate' | 'toDate' | 'reason' | 'status' | 'reviewNote'>
    >,
  ) => {
    if (!currentUser) return;
    const existing = db.leaveRequests.find((r) => r.id === id);
    if (!existing) return;
    const updated: LeaveRequest = {
      ...existing,
      ...data,
      reason: data.reason !== undefined ? data.reason.trim() : existing.reason,
      reviewNote:
        data.reviewNote !== undefined
          ? data.reviewNote.trim()
          : existing.reviewNote,
      reviewerName:
        data.status && data.status !== existing.status
          ? currentUser.fullName
          : existing.reviewerName,
    };
    const log = makeLog(
      'leaves',
      `تعديل طلب الإجازة للطالب ${updated.studentName}`,
    );
    setDb((prev) => ({
      ...prev,
      leaveRequests: prev.leaveRequests.map((r) => (r.id === id ? updated : r)),
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.updateLeaveRequest(updated);
      syncLogIfCloud(log);
    }
  };

  const deleteLeaveRequest = (id: string) => {
    const log = makeLog('leaves', 'حذف طلب إجازة/عذر');
    setDb((prev) => ({
      ...prev,
      leaveRequests: prev.leaveRequests.filter((r) => r.id !== id),
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.deleteLeaveRequest(id);
      syncLogIfCloud(log);
    }
  };

  const reviewLeaveRequest = (
    id: string,
    status: 'approved' | 'rejected',
    reviewNote: string,
    markExcusedInAttendance: boolean,
  ) => {
    if (!currentUser) return;
    const req = db.leaveRequests.find((r) => r.id === id);
    if (!req) return;
    const updatedReq: LeaveRequest = {
      ...req,
      status,
      reviewerName: currentUser.fullName,
      reviewNote: reviewNote.trim(),
    };
    const log = makeLog(
      'leaves',
      `${status === 'approved' ? 'اعتماد' : 'رفض'} طلب إجازة الطالب ${req.studentName}`,
    );

    setDb((prev) => ({
      ...prev,
      leaveRequests: prev.leaveRequests.map((r) =>
        r.id === id ? updatedReq : r,
      ),
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));

    if (isCloudLive) {
      void firestoreSyncService.reviewLeaveRequest(
        id,
        status,
        currentUser.fullName,
        reviewNote.trim(),
      );
      syncLogIfCloud(log);
    }

    // Automatically record excused attendance on fromDate for the student's level subjects
    if (status === 'approved' && markExcusedInAttendance && req.levelId) {
      const levelSubjects = db.subjects.filter((s) => s.levelId === req.levelId);
      if (levelSubjects.length > 0) {
        saveAttendanceBatch(
          levelSubjects.map((sub) => ({
            studentId: req.studentId,
            subjectId: sub.id,
            levelId: req.levelId!,
            date: req.fromDate,
            status: 'excused',
            note: `إجازة معتمدة: ${req.reason.slice(0, 120)}`,
          })),
        );
      }
    }
  };

  // Settings & Permissions
  const updateSettings = (data: Partial<HawzaSettings>) => {
    const nextSettings = { ...db.settings, ...data };
    const log = makeLog('settings', 'تحديث الإعدادات العامة للحوزة العلمية');
    setDb((prev) => ({
      ...prev,
      settings: nextSettings,
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.saveWorkspaceSettings(
        nextSettings,
        db.rolePermissions,
      );
      syncLogIfCloud(log);
    }
  };

  const updateRolePermissions = (
    role: Role,
    data: Partial<RolePermissions>,
  ) => {
    const nextPerms = {
      ...db.rolePermissions,
      [role]: { ...db.rolePermissions[role], ...data },
    };
    const log = makeLog(
      'settings',
      `تحديث صلاحيات دور: ${db.rolePermissions[role].label}`,
    );
    setDb((prev) => ({
      ...prev,
      rolePermissions: nextPerms,
      auditLogs: [log, ...prev.auditLogs].slice(0, 120),
    }));
    if (isCloudLive) {
      void firestoreSyncService.saveWorkspaceSettings(db.settings, nextPerms);
      syncLogIfCloud(log);
    }
  };

  const resetDemoData = () => {
    const fresh = storageService.resetToSeed();
    setDb(fresh);
    setCurrentUserId('usr_admin_1');
    storageService.setActiveUserId('usr_admin_1');
    setActiveTab('overview');
  };

  const importDatabase = (jsonText: string) => {
    try {
      const imported = storageService.importDatabaseJson(jsonText);
      setDb(imported);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'تعذر قراءة الملف',
      };
    }
  };

  return (
    <HawzaContext.Provider
      value={{
        db,
        currentUser,
        currentPermissions,
        activeTab,
        setActiveTab,
        firebaseUser,
        authReady,
        cloudStatus,
        isCloudAdmin,
        cloudError,
        signInWithGoogleCloud,
        enterCloudAdmin,
        disconnectCloud,
        initializeCloudWorkspace,
        refreshCloudData,
        loginByCredentials,
        loginAsUser,
        logout,
        addLevel,
        updateLevel,
        moveLevel,
        deleteLevel,
        promoteLevelStudents,
        addSubject,
        updateSubject,
        deleteSubject,
        addUser,
        updateUser,
        deleteUser,
        addGrade,
        updateGrade,
        deleteGrade,
        upsertBonus,
        saveAttendanceBatch,
        addScheduleSlot,
        updateScheduleSlot,
        deleteScheduleSlot,
        addAnnouncement,
        updateAnnouncement,
        deleteAnnouncement,
        addAssignment,
        updateAssignment,
        toggleAssignmentComplete,
        deleteAssignment,
        submitLeaveRequest,
        updateLeaveRequest,
        deleteLeaveRequest,
        reviewLeaveRequest,
        updateSettings,
        updateRolePermissions,
        resetDemoData,
        importDatabase,
      }}
    >
      {children}
    </HawzaContext.Provider>
  );
};

export function useHawza() {
  const ctx = useContext(HawzaContext);
  if (!ctx) throw new Error('useHawza must be used inside HawzaProvider');
  return ctx;
}
