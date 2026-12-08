/**
 * Phase 0 Security Rules Test Specification (Dirty Dozen Adversarial Suite)
 * Verifies that all 12 adversarial payloads targeting Identity, Integrity,
 * PII Isolation, Terminal States, and Audit Immutability are denied by firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: 'anonymous' | 'student' | 'teacher' | 'spoofed_unverified_admin';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Assigned Admin Role on User Profile Create',
    actor: 'student',
    operation: 'create',
    path: '/users/student_uid_1',
    payload: {
      uid: 'student_uid_1',
      displayName: 'Attacker',
      email: 'attacker@example.com',
      role: 'admin',
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Admin Spoof on Private PII',
    actor: 'spoofed_unverified_admin',
    operation: 'get',
    path: '/workspaces/hawza_main/directory_private/usr_s_1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Ghost Field Injection on Academic Level',
    actor: 'teacher',
    operation: 'create',
    path: '/workspaces/hawza_main/levels/lvl_ghost',
    payload: {
      id: 'lvl_ghost',
      workspaceId: 'hawza_main',
      name: 'Ghost',
      description: 'Desc',
      order: 9,
      isSuperAdmin: true,
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Path ID Poisoning (Oversized Invalid Document ID)',
    actor: 'student',
    operation: 'create',
    path: `/workspaces/hawza_main/leaveRequests/${'a'.repeat(200)}`,
    payload: { status: 'pending' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unbounded Array Size Attack on Subject teacherIds',
    actor: 'teacher',
    operation: 'create',
    path: '/workspaces/hawza_main/subjects/sub_overflow',
    payload: {
      id: 'sub_overflow',
      workspaceId: 'hawza_main',
      name: 'Overflow',
      levelId: 'lvl_1',
      teacherIds: Array.from({ length: 15 }, (_, i) => `t_${i}`),
      weeklyHours: 4,
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Cross-Student Grade Read',
    actor: 'student',
    operation: 'get',
    path: '/workspaces/hawza_main/grades/grd_other_student',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Student Self-Updating Grade Score',
    actor: 'student',
    operation: 'update',
    path: '/workspaces/hawza_main/grades/grd_own',
    payload: { score: 100 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Student Reading Another User Private PII',
    actor: 'student',
    operation: 'get',
    path: '/workspaces/hawza_main/directory_private/usr_s_2',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client-Forged Timestamp on Leave Request',
    actor: 'student',
    operation: 'create',
    path: '/workspaces/hawza_main/leaveRequests/req_forged',
    payload: {
      id: 'req_forged',
      workspaceId: 'hawza_main',
      studentId: 'usr_s_1',
      studentUid: 'student_uid_1',
      studentName: 'Student',
      levelId: 'lvl_1',
      fromDate: '2026-12-08',
      toDate: '2026-12-09',
      reason: 'Medical',
      status: 'pending',
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Student Creating Pre-Approved Leave Request',
    actor: 'student',
    operation: 'create',
    path: '/workspaces/hawza_main/leaveRequests/req_shortcut',
    payload: {
      id: 'req_shortcut',
      workspaceId: 'hawza_main',
      studentId: 'usr_s_1',
      studentUid: 'student_uid_1',
      studentName: 'Student',
      levelId: 'lvl_1',
      fromDate: '2026-12-08',
      toDate: '2026-12-09',
      reason: 'Vacation',
      status: 'approved',
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Teacher Overwriting Terminal Approved Leave Request',
    actor: 'teacher',
    operation: 'update',
    path: '/workspaces/hawza_main/leaveRequests/req_terminal_approved',
    payload: { status: 'rejected' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Audit Log Deletion Attempt',
    actor: 'teacher',
    operation: 'delete',
    path: '/workspaces/hawza_main/auditLogs/log_1',
    expected: 'PERMISSION_DENIED',
  },
];
