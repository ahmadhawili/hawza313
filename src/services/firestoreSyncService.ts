import { User as FirebaseUser } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { SEED_DATABASE } from '../data/seedData';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_WORKSPACE_ID,
  OperationType,
  firestoreDb,
  handleFirestoreError,
} from '../firebase';
import {
  AcademicLevel,
  Announcement,
  AssignmentTask,
  AttendanceRecord,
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

const WS = DEFAULT_WORKSPACE_ID;

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export interface CloudBootstrapResult {
  workspaceExists: boolean;
  isAdmin: boolean;
  memberRole: Role | null;
  linkedHawzaUserId?: string;
  db?: HawzaDatabase;
}

export const firestoreSyncService = {
  async ensureUserAndLoadWorkspace(
    fbUser: FirebaseUser,
  ): Promise<CloudBootstrapResult> {
    const uid = fbUser.uid;
    const email = (fbUser.email || '').toLowerCase();
    const isBootstrappedAdmin =
      email === BOOTSTRAPPED_ADMIN_EMAIL && fbUser.emailVerified;

    // 1. Check /admins/{uid}
    let isAdmin = isBootstrappedAdmin;
    if (!isAdmin) {
      try {
        const adminSnap = await getDoc(doc(firestoreDb, 'admins', uid));
        isAdmin = adminSnap.exists();
      } catch {
        isAdmin = false;
      }
    }

    // 2. Ensure /users/{uid} exists
    const userRef = doc(firestoreDb, 'users', uid);
    try {
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) {
        await setDoc(userRef, {
          uid,
          displayName:
            ((fbUser.displayName || '').trim() || 'مستخدم الحوزة').slice(0, 120),
          email: fbUser.email || 'user@hawza.local',
          role: isAdmin ? 'admin' : 'student',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }

    // 3. Check workspace membership
    let memberRole: Role | null = isAdmin ? 'admin' : null;
    let linkedHawzaUserId: string | undefined;

    try {
      const memSnap = await getDoc(
        doc(firestoreDb, 'workspaces', WS, 'members', uid),
      );
      if (memSnap.exists()) {
        const data = memSnap.data();
        if (data.active) {
          memberRole = (data.role as Role) || memberRole;
          linkedHawzaUserId = data.hawzaUserId as string | undefined;
        }
      }
    } catch {
      // Non-member or workspace not initialized yet
    }

    // 4. Load root workspace doc
    const wsRef = doc(firestoreDb, 'workspaces', WS);
    let wsData: Record<string, unknown> | null = null;
    try {
      const wsSnap = await getDoc(wsRef);
      if (!wsSnap.exists()) {
        return {
          workspaceExists: false,
          isAdmin,
          memberRole,
          linkedHawzaUserId,
        };
      }
      wsData = wsSnap.data();
    } catch (error) {
      if (!isAdmin && !memberRole) {
        return {
          workspaceExists: false,
          isAdmin: false,
          memberRole: null,
        };
      }
      handleFirestoreError(error, OperationType.GET, `workspaces/${WS}`);
    }

    // 5. Fetch subcollections using bounded, workspace-scoped queries
    const loadList = async <T>(
      colName: string,
      maxItems: number,
      studentScoped = false,
    ): Promise<T[]> => {
      const colPath = `workspaces/${WS}/${colName}`;
      try {
        const constraints = [where('workspaceId', '==', WS), limit(maxItems)];
        if (studentScoped && memberRole === 'student' && !isAdmin) {
          constraints.push(where('studentUid', '==', uid));
        }
        const q = query(collection(firestoreDb, colPath), ...constraints);
        const snap = await getDocs(q);
        return snap.docs.map((d) => d.data() as T);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    };

    const [
      levelsRaw,
      subjectsRaw,
      directoryRaw,
      privateRaw,
      gradesRaw,
      bonusesRaw,
      attendanceRaw,
      scheduleRaw,
      announcementsRaw,
      assignmentsRaw,
      leavesRaw,
      logsRaw,
    ] = await Promise.all([
      loadList<AcademicLevel>('levels', 50),
      loadList<Subject>('subjects', 120),
      loadList<UserAccount>('directory', 250),
      (async () => {
        const colPath = `workspaces/${WS}/directory_private`;
        try {
          const constraints = [where('workspaceId', '==', WS), limit(250)];
          if (!isAdmin) {
            constraints.push(where('linkedUid', '==', uid));
          }
          const q = query(collection(firestoreDb, colPath), ...constraints);
          const snap = await getDocs(q);
          return snap.docs.map((d) => d.data() as Record<string, unknown>);
        } catch {
          return [];
        }
      })(),
      loadList<Record<string, unknown>>('grades', 400, true),
      loadList<Record<string, unknown>>('bonuses', 250, true),
      loadList<Record<string, unknown>>('attendance', 500, true),
      loadList<ScheduleSlot>('schedule', 150),
      loadList<Record<string, unknown>>('announcements', 100),
      loadList<Record<string, unknown>>('assignments', 150),
      loadList<Record<string, unknown>>('leaveRequests', 150, true),
      isAdmin || memberRole === 'teacher'
        ? loadList<Record<string, unknown>>('auditLogs', 80)
        : Promise.resolve([]),
    ]);

    const privateById = new Map<string, Record<string, unknown>>();
    for (const p of privateRaw) {
      if (typeof p.id === 'string') privateById.set(p.id, p);
    }

    const users: UserAccount[] = directoryRaw.map((d) => {
      const priv = privateById.get(d.id);
      return {
        id: d.id,
        fullName: d.fullName,
        role: d.role,
        code: d.code,
        levelId: d.levelId || undefined,
        joinDate: d.joinDate,
        active: d.active,
        specialization: d.specialization || undefined,
        notes: d.notes || undefined,
        linkedUid: d.linkedUid || undefined,
        phone: typeof priv?.phone === 'string' ? priv.phone : '',
        pin: typeof priv?.pin === 'string' ? priv.pin : '1234',
        email: typeof priv?.email === 'string' ? priv.email : undefined,
      };
    });

    const grades: GradeEntry[] = gradesRaw.map((g) => ({
      id: String(g.id),
      studentId: String(g.studentId),
      studentUid: g.studentUid ? String(g.studentUid) : undefined,
      subjectId: String(g.subjectId),
      score: Number(g.score),
      maxScore: Number(g.maxScore),
      examName: g.examName ? String(g.examName) : '',
      date: String(g.date),
      enteredById: String(g.enteredById),
      enteredByName: String(g.enteredByName),
      updatedAt: tsToIso(g.updatedAt),
    }));

    const bonuses: SubjectBonus[] = bonusesRaw.map((b) => ({
      id: String(b.id),
      studentId: String(b.studentId),
      studentUid: b.studentUid ? String(b.studentUid) : undefined,
      subjectId: String(b.subjectId),
      bonusScore: Number(b.bonusScore),
      reason: b.reason ? String(b.reason) : '',
      updatedByName: String(b.updatedByName),
      updatedAt: tsToIso(b.updatedAt),
    }));

    const attendance: AttendanceRecord[] = attendanceRaw.map((a) => ({
      id: String(a.id),
      studentId: String(a.studentId),
      studentUid: a.studentUid ? String(a.studentUid) : undefined,
      subjectId: String(a.subjectId),
      levelId: String(a.levelId),
      date: String(a.date),
      status: a.status as AttendanceRecord['status'],
      note: a.note ? String(a.note) : '',
      recordedById: String(a.recordedById),
      recordedByName: String(a.recordedByName),
      updatedAt: tsToIso(a.updatedAt),
    }));

    const announcements: Announcement[] = announcementsRaw
      .map((a) => ({
        id: String(a.id),
        title: String(a.title),
        body: String(a.body),
        targetRole: a.targetRole as Announcement['targetRole'],
        targetLevelId: a.targetLevelId ? String(a.targetLevelId) : undefined,
        priority: a.priority as Announcement['priority'],
        pinned: Boolean(a.pinned),
        authorId: String(a.authorId),
        authorName: String(a.authorName),
        createdAt: tsToIso(a.createdAt),
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const assignments: AssignmentTask[] = assignmentsRaw
      .map((a) => ({
        id: String(a.id),
        subjectId: String(a.subjectId),
        levelId: String(a.levelId),
        title: String(a.title),
        description: a.description ? String(a.description) : '',
        dueDate: String(a.dueDate),
        type: a.type as AssignmentTask['type'],
        resourceUrl: a.resourceUrl ? String(a.resourceUrl) : undefined,
        teacherId: String(a.teacherId),
        teacherName: String(a.teacherName),
        completedByIds: Array.isArray(a.completedByIds)
          ? (a.completedByIds as string[])
          : [],
        createdAt: tsToIso(a.createdAt),
      }))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    const leaveRequests: LeaveRequest[] = leavesRaw
      .map((l) => ({
        id: String(l.id),
        studentId: String(l.studentId),
        studentUid: l.studentUid ? String(l.studentUid) : undefined,
        studentName: String(l.studentName),
        levelId: l.levelId ? String(l.levelId) : undefined,
        fromDate: String(l.fromDate),
        toDate: String(l.toDate),
        reason: String(l.reason),
        status: l.status as LeaveRequest['status'],
        reviewerName: l.reviewerName ? String(l.reviewerName) : undefined,
        reviewNote: l.reviewNote ? String(l.reviewNote) : undefined,
        createdAt: tsToIso(l.createdAt),
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const auditLogs: AuditLogEntry[] = logsRaw
      .map((l) => ({
        id: String(l.id),
        timestamp: String(l.timestamp),
        actorName: String(l.actorName),
        actorRole: l.actorRole as Role,
        category: l.category as AuditLogEntry['category'],
        summary: String(l.summary),
      }))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    const settings: HawzaSettings = {
      institutionName:
        typeof wsData?.institutionName === 'string'
          ? wsData.institutionName
          : 'الحوزة العلمية',
      branchName:
        typeof wsData?.branchName === 'string'
          ? wsData.branchName
          : SEED_DATABASE.settings.branchName,
      deanTitle:
        typeof wsData?.deanTitle === 'string'
          ? wsData.deanTitle
          : SEED_DATABASE.settings.deanTitle,
      deanName:
        typeof wsData?.deanName === 'string'
          ? wsData.deanName
          : SEED_DATABASE.settings.deanName,
      academicAffairsTitle:
        typeof wsData?.academicAffairsTitle === 'string'
          ? wsData.academicAffairsTitle
          : SEED_DATABASE.settings.academicAffairsTitle,
      academicAffairsName:
        typeof wsData?.academicAffairsName === 'string'
          ? wsData.academicAffairsName
          : '',
      stampLabel:
        typeof wsData?.stampLabel === 'string'
          ? wsData.stampLabel
          : SEED_DATABASE.settings.stampLabel,
      academicYear:
        typeof wsData?.academicYear === 'string'
          ? wsData.academicYear
          : SEED_DATABASE.settings.academicYear,
      passingScore:
        typeof wsData?.passingScore === 'number' ? wsData.passingScore : 50,
      androidApkUrl:
        typeof wsData?.androidApkUrl === 'string' ? wsData.androidApkUrl : '',
      windowsExeUrl:
        typeof wsData?.windowsExeUrl === 'string' ? wsData.windowsExeUrl : '',
      appVersion:
        typeof wsData?.appVersion === 'string'
          ? wsData.appVersion
          : SEED_DATABASE.settings.appVersion,
    };

    const rolePermissions =
      (wsData?.rolePermissions as Record<Role, RolePermissions> | undefined) ||
      structuredClone(SEED_DATABASE.rolePermissions);

    return {
      workspaceExists: true,
      isAdmin,
      memberRole,
      linkedHawzaUserId,
      db: {
        version: 2,
        settings,
        rolePermissions,
        levels: levelsRaw.sort((a, b) => a.order - b.order),
        users,
        subjects: subjectsRaw,
        grades,
        bonuses,
        attendance,
        schedule: scheduleRaw,
        announcements,
        assignments,
        leaveRequests,
        auditLogs,
      },
    };
  },

  /**
   * Explicit admin-triggered cloud initialization (never runs silently on mount).
   * Uploads the current/seed Hawza database to Firestore cleanly.
   */
  async initializeCloudWorkspace(
    fbUser: FirebaseUser,
    sourceDb: HawzaDatabase,
  ): Promise<void> {
    const uid = fbUser.uid;

    // 1. Create workspace root + admin membership first
    try {
      await setDoc(doc(firestoreDb, 'workspaces', WS), {
        id: WS,
        institutionName: sourceDb.settings.institutionName.slice(0, 160),
        branchName: sourceDb.settings.branchName.slice(0, 160),
        deanTitle: (sourceDb.settings.deanTitle || 'مدير الحوزة العلمية').slice(0, 100),
        deanName: sourceDb.settings.deanName.slice(0, 120),
        academicAffairsTitle: (sourceDb.settings.academicAffairsTitle || 'الشؤون التعليمية').slice(0, 100),
        academicAffairsName: (sourceDb.settings.academicAffairsName || '').slice(0, 120),
        stampLabel: (sourceDb.settings.stampLabel || 'ختم الحوزة العلمية').slice(0, 80),
        academicYear: sourceDb.settings.academicYear.slice(0, 80),
        passingScore: sourceDb.settings.passingScore,
        androidApkUrl: (sourceDb.settings.androidApkUrl || '').slice(0, 500),
        windowsExeUrl: (sourceDb.settings.windowsExeUrl || '').slice(0, 500),
        appVersion: (sourceDb.settings.appVersion || '2.1.0').slice(0, 32),
        ownerId: uid,
        rolePermissions: sourceDb.rolePermissions,
        seeded: true,
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(firestoreDb, 'workspaces', WS, 'members', uid), {
        uid,
        workspaceId: WS,
        role: 'admin',
        hawzaUserId: 'usr_admin_1',
        active: true,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `workspaces/${WS}`);
    }

    // 2. Batch write collections in chunks <= 400 operations
    const ops: Array<{ path: string; id: string; data: Record<string, unknown> }> = [];

    for (const lvl of sourceDb.levels) {
      ops.push({
        path: `workspaces/${WS}/levels`,
        id: lvl.id,
        data: {
          id: lvl.id,
          workspaceId: WS,
          name: lvl.name.slice(0, 160),
          description: (lvl.description || '').slice(0, 400),
          order: lvl.order,
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const sub of sourceDb.subjects) {
      ops.push({
        path: `workspaces/${WS}/subjects`,
        id: sub.id,
        data: {
          id: sub.id,
          workspaceId: WS,
          name: sub.name.slice(0, 160),
          levelId: sub.levelId,
          teacherIds: sub.teacherIds.slice(0, 10),
          weeklyHours: sub.weeklyHours,
          textbook: (sub.textbook || '').slice(0, 200),
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const u of sourceDb.users) {
      ops.push({
        path: `workspaces/${WS}/directory`,
        id: u.id,
        data: {
          id: u.id,
          workspaceId: WS,
          fullName: u.fullName.slice(0, 140),
          role: u.role,
          code: u.code.slice(0, 64),
          levelId: u.levelId || '',
          joinDate: u.joinDate,
          active: u.active,
          specialization: (u.specialization || '').slice(0, 160),
          notes: (u.notes || '').slice(0, 600),
          linkedUid: u.id === 'usr_admin_1' ? uid : u.linkedUid || '',
          updatedAt: serverTimestamp(),
        },
      });
      ops.push({
        path: `workspaces/${WS}/directory_private`,
        id: u.id,
        data: {
          id: u.id,
          workspaceId: WS,
          phone: (u.phone || '').slice(0, 40),
          pin: (u.pin || '1234').slice(0, 32),
          email: (u.email || '').slice(0, 200),
          linkedUid: u.id === 'usr_admin_1' ? uid : u.linkedUid || '',
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const g of sourceDb.grades) {
      ops.push({
        path: `workspaces/${WS}/grades`,
        id: g.id,
        data: {
          id: g.id,
          workspaceId: WS,
          studentId: g.studentId,
          studentUid: g.studentUid || '',
          subjectId: g.subjectId,
          score: g.score,
          maxScore: g.maxScore,
          examName: (g.examName || '').slice(0, 160),
          date: g.date,
          enteredById: g.enteredById,
          enteredByName: g.enteredByName.slice(0, 140),
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const b of sourceDb.bonuses) {
      ops.push({
        path: `workspaces/${WS}/bonuses`,
        id: b.id,
        data: {
          id: b.id,
          workspaceId: WS,
          studentId: b.studentId,
          studentUid: b.studentUid || '',
          subjectId: b.subjectId,
          bonusScore: b.bonusScore,
          reason: (b.reason || '').slice(0, 240),
          updatedByName: b.updatedByName.slice(0, 140),
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const a of sourceDb.attendance) {
      ops.push({
        path: `workspaces/${WS}/attendance`,
        id: a.id,
        data: {
          id: a.id,
          workspaceId: WS,
          studentId: a.studentId,
          studentUid: a.studentUid || '',
          subjectId: a.subjectId,
          levelId: a.levelId,
          date: a.date,
          status: a.status,
          note: (a.note || '').slice(0, 240),
          recordedById: a.recordedById,
          recordedByName: a.recordedByName.slice(0, 140),
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const sch of sourceDb.schedule) {
      ops.push({
        path: `workspaces/${WS}/schedule`,
        id: sch.id,
        data: {
          id: sch.id,
          workspaceId: WS,
          levelId: sch.levelId,
          subjectId: sch.subjectId,
          teacherId: sch.teacherId || '',
          dayOfWeek: sch.dayOfWeek,
          startTime: sch.startTime,
          endTime: sch.endTime,
          room: (sch.room || '').slice(0, 80),
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const ann of sourceDb.announcements) {
      ops.push({
        path: `workspaces/${WS}/announcements`,
        id: ann.id,
        data: {
          id: ann.id,
          workspaceId: WS,
          title: ann.title.slice(0, 180),
          body: ann.body.slice(0, 2000),
          targetRole: ann.targetRole,
          targetLevelId: ann.targetLevelId || '',
          priority: ann.priority,
          pinned: ann.pinned,
          authorId: ann.authorId,
          authorName: ann.authorName.slice(0, 140),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const asg of sourceDb.assignments) {
      ops.push({
        path: `workspaces/${WS}/assignments`,
        id: asg.id,
        data: {
          id: asg.id,
          workspaceId: WS,
          subjectId: asg.subjectId,
          levelId: asg.levelId,
          title: asg.title.slice(0, 180),
          description: (asg.description || '').slice(0, 2000),
          dueDate: asg.dueDate,
          type: asg.type,
          resourceUrl: (asg.resourceUrl || '').slice(0, 500),
          teacherId: asg.teacherId,
          teacherName: asg.teacherName.slice(0, 140),
          completedByIds: asg.completedByIds.slice(0, 200),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const lv of sourceDb.leaveRequests) {
      ops.push({
        path: `workspaces/${WS}/leaveRequests`,
        id: lv.id,
        data: {
          id: lv.id,
          workspaceId: WS,
          studentId: lv.studentId,
          studentUid: lv.studentUid || '',
          studentName: lv.studentName.slice(0, 140),
          levelId: lv.levelId || '',
          fromDate: lv.fromDate,
          toDate: lv.toDate,
          reason: lv.reason.slice(0, 600),
          status: lv.status,
          reviewerName: (lv.reviewerName || '').slice(0, 140),
          reviewNote: (lv.reviewNote || '').slice(0, 300),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (let i = 0; i < ops.length; i += 350) {
      const slice = ops.slice(i, i + 350);
      const batch = writeBatch(firestoreDb);
      for (const op of slice) {
        batch.set(doc(firestoreDb, op.path, op.id), op.data);
      }
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `workspaces/${WS}`);
      }
    }
  },

  // Targeted Cloud Mutations (strictly matching blueprint + rules)
  async saveWorkspaceSettings(
    settings: HawzaSettings,
    rolePermissions: Record<Role, RolePermissions>,
  ) {
    const path = `workspaces/${WS}`;
    try {
      await setDoc(
        doc(firestoreDb, 'workspaces', WS),
        {
          institutionName: settings.institutionName.slice(0, 160),
          branchName: settings.branchName.slice(0, 160),
          deanTitle: (settings.deanTitle || 'مدير الحوزة العلمية').slice(0, 100),
          deanName: settings.deanName.slice(0, 120),
          academicAffairsTitle: (settings.academicAffairsTitle || 'الشؤون التعليمية').slice(0, 100),
          academicAffairsName: (settings.academicAffairsName || '').slice(0, 120),
          stampLabel: (settings.stampLabel || 'ختم الحوزة العلمية').slice(0, 80),
          academicYear: settings.academicYear.slice(0, 80),
          passingScore: settings.passingScore,
          androidApkUrl: (settings.androidApkUrl || '').slice(0, 500),
          windowsExeUrl: (settings.windowsExeUrl || '').slice(0, 500),
          appVersion: (settings.appVersion || '2.1.0').slice(0, 32),
          rolePermissions,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async saveLevel(lvl: AcademicLevel) {
    const path = `workspaces/${WS}/levels/${lvl.id}`;
    try {
      await setDoc(doc(firestoreDb, `workspaces/${WS}/levels`, lvl.id), {
        id: lvl.id,
        workspaceId: WS,
        name: lvl.name.slice(0, 160),
        description: (lvl.description || '').slice(0, 400),
        order: lvl.order,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteLevel(id: string) {
    const path = `workspaces/${WS}/levels/${id}`;
    try {
      await deleteDoc(doc(firestoreDb, `workspaces/${WS}/levels`, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async saveSubject(sub: Subject) {
    const path = `workspaces/${WS}/subjects/${sub.id}`;
    try {
      await setDoc(doc(firestoreDb, `workspaces/${WS}/subjects`, sub.id), {
        id: sub.id,
        workspaceId: WS,
        name: sub.name.slice(0, 160),
        levelId: sub.levelId,
        teacherIds: sub.teacherIds.slice(0, 10),
        weeklyHours: sub.weeklyHours,
        textbook: (sub.textbook || '').slice(0, 200),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteSubject(id: string) {
    const path = `workspaces/${WS}/subjects/${id}`;
    try {
      await deleteDoc(doc(firestoreDb, `workspaces/${WS}/subjects`, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async saveUser(u: UserAccount) {
    const path = `workspaces/${WS}/directory/${u.id}`;
    try {
      const batch = writeBatch(firestoreDb);
      batch.set(doc(firestoreDb, `workspaces/${WS}/directory`, u.id), {
        id: u.id,
        workspaceId: WS,
        fullName: u.fullName.slice(0, 140),
        role: u.role,
        code: u.code.slice(0, 64),
        levelId: u.levelId || '',
        joinDate: u.joinDate,
        active: u.active,
        specialization: (u.specialization || '').slice(0, 160),
        notes: (u.notes || '').slice(0, 600),
        linkedUid: u.linkedUid || '',
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(firestoreDb, `workspaces/${WS}/directory_private`, u.id), {
        id: u.id,
        workspaceId: WS,
        phone: (u.phone || '').slice(0, 40),
        pin: (u.pin || '1234').slice(0, 32),
        email: (u.email || '').slice(0, 200),
        linkedUid: u.linkedUid || '',
        updatedAt: serverTimestamp(),
      });
      if (u.linkedUid) {
        batch.set(
          doc(firestoreDb, `workspaces/${WS}/members`, u.linkedUid),
          {
            uid: u.linkedUid,
            workspaceId: WS,
            role: u.role,
            hawzaUserId: u.id,
            active: u.active,
            updatedAt: serverTimestamp(),
          },
        );
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteUser(id: string) {
    const path = `workspaces/${WS}/directory/${id}`;
    try {
      const batch = writeBatch(firestoreDb);
      batch.delete(doc(firestoreDb, `workspaces/${WS}/directory`, id));
      batch.delete(doc(firestoreDb, `workspaces/${WS}/directory_private`, id));
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async saveGrade(g: GradeEntry) {
    const path = `workspaces/${WS}/grades/${g.id}`;
    try {
      await setDoc(doc(firestoreDb, `workspaces/${WS}/grades`, g.id), {
        id: g.id,
        workspaceId: WS,
        studentId: g.studentId,
        studentUid: g.studentUid || '',
        subjectId: g.subjectId,
        score: g.score,
        maxScore: g.maxScore,
        examName: (g.examName || '').slice(0, 160),
        date: g.date,
        enteredById: g.enteredById,
        enteredByName: g.enteredByName.slice(0, 140),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteGrade(id: string) {
    const path = `workspaces/${WS}/grades/${id}`;
    try {
      await deleteDoc(doc(firestoreDb, `workspaces/${WS}/grades`, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async saveBonus(b: SubjectBonus) {
    const path = `workspaces/${WS}/bonuses/${b.id}`;
    try {
      await setDoc(doc(firestoreDb, `workspaces/${WS}/bonuses`, b.id), {
        id: b.id,
        workspaceId: WS,
        studentId: b.studentId,
        studentUid: b.studentUid || '',
        subjectId: b.subjectId,
        bonusScore: b.bonusScore,
        reason: (b.reason || '').slice(0, 240),
        updatedByName: b.updatedByName.slice(0, 140),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteBonus(id: string) {
    const path = `workspaces/${WS}/bonuses/${id}`;
    try {
      await deleteDoc(doc(firestoreDb, `workspaces/${WS}/bonuses`, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async saveAttendanceBatch(records: AttendanceRecord[]) {
    const path = `workspaces/${WS}/attendance`;
    try {
      const batch = writeBatch(firestoreDb);
      for (const a of records) {
        batch.set(doc(firestoreDb, path, a.id), {
          id: a.id,
          workspaceId: WS,
          studentId: a.studentId,
          studentUid: a.studentUid || '',
          subjectId: a.subjectId,
          levelId: a.levelId,
          date: a.date,
          status: a.status,
          note: (a.note || '').slice(0, 240),
          recordedById: a.recordedById,
          recordedByName: a.recordedByName.slice(0, 140),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async saveScheduleSlot(slot: ScheduleSlot) {
    const path = `workspaces/${WS}/schedule/${slot.id}`;
    try {
      await setDoc(doc(firestoreDb, `workspaces/${WS}/schedule`, slot.id), {
        id: slot.id,
        workspaceId: WS,
        levelId: slot.levelId,
        subjectId: slot.subjectId,
        teacherId: slot.teacherId || '',
        dayOfWeek: slot.dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
        room: (slot.room || '').slice(0, 80),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async deleteScheduleSlot(id: string) {
    const path = `workspaces/${WS}/schedule/${id}`;
    try {
      await deleteDoc(doc(firestoreDb, `workspaces/${WS}/schedule`, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async createAnnouncement(ann: Announcement) {
    const path = `workspaces/${WS}/announcements/${ann.id}`;
    try {
      await setDoc(doc(firestoreDb, `workspaces/${WS}/announcements`, ann.id), {
        id: ann.id,
        workspaceId: WS,
        title: ann.title.slice(0, 180),
        body: ann.body.slice(0, 2000),
        targetRole: ann.targetRole,
        targetLevelId: ann.targetLevelId || '',
        priority: ann.priority,
        pinned: ann.pinned,
        authorId: ann.authorId,
        authorName: ann.authorName.slice(0, 140),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateAnnouncement(ann: Announcement) {
    const path = `workspaces/${WS}/announcements/${ann.id}`;
    try {
      await setDoc(
        doc(firestoreDb, `workspaces/${WS}/announcements`, ann.id),
        {
          title: ann.title.slice(0, 180),
          body: ann.body.slice(0, 2000),
          targetRole: ann.targetRole,
          targetLevelId: ann.targetLevelId || '',
          priority: ann.priority,
          pinned: ann.pinned,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteAnnouncement(id: string) {
    const path = `workspaces/${WS}/announcements/${id}`;
    try {
      await deleteDoc(doc(firestoreDb, `workspaces/${WS}/announcements`, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async saveAssignment(asg: AssignmentTask, isCreate: boolean) {
    const path = `workspaces/${WS}/assignments/${asg.id}`;
    try {
      const ref = doc(firestoreDb, `workspaces/${WS}/assignments`, asg.id);
      if (isCreate) {
        await setDoc(ref, {
          id: asg.id,
          workspaceId: WS,
          subjectId: asg.subjectId,
          levelId: asg.levelId,
          title: asg.title.slice(0, 180),
          description: (asg.description || '').slice(0, 2000),
          dueDate: asg.dueDate,
          type: asg.type,
          resourceUrl: (asg.resourceUrl || '').slice(0, 500),
          teacherId: asg.teacherId,
          teacherName: asg.teacherName.slice(0, 140),
          completedByIds: asg.completedByIds.slice(0, 200),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(
          ref,
          {
            title: asg.title.slice(0, 180),
            description: (asg.description || '').slice(0, 2000),
            dueDate: asg.dueDate,
            type: asg.type,
            resourceUrl: (asg.resourceUrl || '').slice(0, 500),
            completedByIds: asg.completedByIds.slice(0, 200),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      }
    } catch (error) {
      handleFirestoreError(
        error,
        isCreate ? OperationType.CREATE : OperationType.UPDATE,
        path,
      );
    }
  },

  async toggleAssignmentCompletion(id: string, completedByIds: string[]) {
    const path = `workspaces/${WS}/assignments/${id}`;
    try {
      await setDoc(
        doc(firestoreDb, `workspaces/${WS}/assignments`, id),
        {
          completedByIds: completedByIds.slice(0, 200),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteAssignment(id: string) {
    const path = `workspaces/${WS}/assignments/${id}`;
    try {
      await deleteDoc(doc(firestoreDb, `workspaces/${WS}/assignments`, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async createLeaveRequest(req: LeaveRequest) {
    const path = `workspaces/${WS}/leaveRequests/${req.id}`;
    try {
      await setDoc(doc(firestoreDb, `workspaces/${WS}/leaveRequests`, req.id), {
        id: req.id,
        workspaceId: WS,
        studentId: req.studentId,
        studentUid: req.studentUid || '',
        studentName: req.studentName.slice(0, 140),
        levelId: req.levelId || '',
        fromDate: req.fromDate,
        toDate: req.toDate,
        reason: req.reason.slice(0, 600),
        status: req.status,
        reviewerName: (req.reviewerName || '').slice(0, 140),
        reviewNote: (req.reviewNote || '').slice(0, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateLeaveRequest(req: LeaveRequest) {
    const path = `workspaces/${WS}/leaveRequests/${req.id}`;
    try {
      await setDoc(
        doc(firestoreDb, `workspaces/${WS}/leaveRequests`, req.id),
        {
          fromDate: req.fromDate,
          toDate: req.toDate,
          reason: req.reason.slice(0, 600),
          status: req.status,
          reviewerName: (req.reviewerName || '').slice(0, 140),
          reviewNote: (req.reviewNote || '').slice(0, 300),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteLeaveRequest(id: string) {
    const path = `workspaces/${WS}/leaveRequests/${id}`;
    try {
      await deleteDoc(doc(firestoreDb, `workspaces/${WS}/leaveRequests`, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async reviewLeaveRequest(
    id: string,
    status: LeaveRequest['status'],
    reviewerName: string,
    reviewNote: string,
  ) {
    const path = `workspaces/${WS}/leaveRequests/${id}`;
    try {
      await setDoc(
        doc(firestoreDb, `workspaces/${WS}/leaveRequests`, id),
        {
          status,
          reviewerName: reviewerName.slice(0, 140),
          reviewNote: reviewNote.slice(0, 300),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async appendAuditLog(log: AuditLogEntry) {
    const path = `workspaces/${WS}/auditLogs/${log.id}`;
    try {
      await setDoc(doc(firestoreDb, `workspaces/${WS}/auditLogs`, log.id), {
        id: log.id,
        workspaceId: WS,
        timestamp: log.timestamp,
        actorName: log.actorName.slice(0, 140),
        actorRole: log.actorRole,
        category: log.category,
        summary: log.summary.slice(0, 400),
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking audit write
    }
  },
};
