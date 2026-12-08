export type Role = 'admin' | 'teacher' | 'student';

export type AttendanceStatus = 'present' | 'excused' | 'unexcused' | 'late';

export type DayOfWeek =
  | 'saturday'
  | 'sunday'
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday';

export type AnnouncementPriority = 'normal' | 'important' | 'urgent';

export type AssignmentType = 'assignment' | 'mubahatha' | 'reading';

export type LeaveRequestStatus = 'pending' | 'approved' | 'rejected';

export interface RolePermissions {
  role: Role;
  label: string;
  canManageLevels: boolean;
  canManageSubjects: boolean;
  canManageAccounts: boolean;
  canManageGrades: boolean;
  canManageBonus: boolean;
  canManageAttendance: boolean;
  canPrintClassSheets: boolean;
  canPrintTranscripts: boolean;
  canEditSystemSettings: boolean;
}

export interface AcademicLevel {
  id: string;
  name: string;
  description: string;
  order: number;
}

export interface UserAccount {
  id: string;
  fullName: string;
  role: Role;
  code: string;
  pin: string;
  phone: string;
  email?: string;
  linkedUid?: string;
  levelId?: string;
  joinDate: string;
  active: boolean;
  specialization?: string;
  notes?: string;
}

export interface Subject {
  id: string;
  name: string;
  levelId: string;
  teacherIds: string[];
  weeklyHours: number;
  textbook?: string;
}

export interface GradeEntry {
  id: string;
  studentId: string;
  studentUid?: string;
  subjectId: string;
  score: number;
  maxScore: number;
  examName?: string;
  date: string;
  enteredById: string;
  enteredByName: string;
  updatedAt: string;
}

export interface SubjectBonus {
  id: string;
  studentId: string;
  studentUid?: string;
  subjectId: string;
  bonusScore: number;
  reason: string;
  updatedByName: string;
  updatedAt: string;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  studentUid?: string;
  subjectId: string;
  levelId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  note?: string;
  recordedById: string;
  recordedByName: string;
  updatedAt: string;
}

export interface ScheduleSlot {
  id: string;
  levelId: string;
  subjectId: string;
  teacherId?: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  room?: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  targetRole: 'all' | 'teacher' | 'student';
  targetLevelId?: string;
  priority: AnnouncementPriority;
  pinned: boolean;
  authorId: string;
  authorName: string;
  createdAt: string;
}

export interface AssignmentTask {
  id: string;
  subjectId: string;
  levelId: string;
  title: string;
  description: string;
  dueDate: string;
  type: AssignmentType;
  resourceUrl?: string;
  teacherId: string;
  teacherName: string;
  completedByIds: string[];
  createdAt: string;
}

export interface LeaveRequest {
  id: string;
  studentId: string;
  studentUid?: string;
  studentName: string;
  levelId?: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: LeaveRequestStatus;
  reviewerName?: string;
  reviewNote?: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: Role;
  category:
    | 'levels'
    | 'subjects'
    | 'users'
    | 'grades'
    | 'attendance'
    | 'settings'
    | 'schedule'
    | 'announcements'
    | 'assignments'
    | 'leaves';
  summary: string;
}

export interface HawzaSettings {
  institutionName: string;
  branchName: string;
  deanTitle?: string;
  deanName: string;
  academicAffairsTitle?: string;
  academicAffairsName?: string;
  stampLabel?: string;
  academicYear: string;
  passingScore: number;
  androidApkUrl?: string;
  windowsExeUrl?: string;
  appVersion?: string;
}

export interface HawzaDatabase {
  version: number;
  settings: HawzaSettings;
  rolePermissions: Record<Role, RolePermissions>;
  levels: AcademicLevel[];
  users: UserAccount[];
  subjects: Subject[];
  grades: GradeEntry[];
  bonuses: SubjectBonus[];
  attendance: AttendanceRecord[];
  schedule: ScheduleSlot[];
  announcements: Announcement[];
  assignments: AssignmentTask[];
  leaveRequests: LeaveRequest[];
  auditLogs: AuditLogEntry[];
}
