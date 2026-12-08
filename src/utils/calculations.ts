import {
  AttendanceRecord,
  AttendanceStatus,
  GradeEntry,
  Role,
  Subject,
  SubjectBonus,
} from '../types/hawza';

export interface StudentSubjectSummary {
  entries: GradeEntry[];
  examCount: number;
  examAverage: number | null;
  bonusAmount: number;
  bonusReason: string;
  finalScore: number | null;
  status: 'pass' | 'fail' | 'pending';
  statusLabel: string;
}

export function computeStudentSubjectSummary(
  studentId: string,
  subjectId: string,
  grades: GradeEntry[],
  bonuses: SubjectBonus[],
  passingScore: number,
): StudentSubjectSummary {
  const entries = grades
    .filter((g) => g.studentId === studentId && g.subjectId === subjectId)
    .sort((a, b) => a.date.localeCompare(b.date));

  const bonus = bonuses.find(
    (b) => b.studentId === studentId && b.subjectId === subjectId,
  );
  const bonusAmount = bonus ? bonus.bonusScore : 0;
  const bonusReason = bonus ? bonus.reason : '';

  if (entries.length === 0) {
    return {
      entries,
      examCount: 0,
      examAverage: null,
      bonusAmount,
      bonusReason,
      finalScore: null,
      status: 'pending',
      statusLabel: 'قيد التقييم',
    };
  }

  const normalizedScores = entries.map((e) =>
    e.maxScore > 0 ? (e.score / e.maxScore) * 100 : e.score,
  );
  const rawAvg =
    normalizedScores.reduce((sum, val) => sum + val, 0) / normalizedScores.length;
  const examAverage = Math.round(rawAvg * 10) / 10;
  const clampedFinal = Math.min(100, Math.max(0, examAverage + bonusAmount));
  const finalScore = Math.round(clampedFinal * 10) / 10;
  const status = finalScore >= passingScore ? 'pass' : 'fail';

  return {
    entries,
    examCount: entries.length,
    examAverage,
    bonusAmount,
    bonusReason,
    finalScore,
    status,
    statusLabel: status === 'pass' ? 'ناجح / مجتاز' : 'غير مجتاز',
  };
}

export function computeStudentOverallGPA(
  studentId: string,
  subjects: Subject[],
  grades: GradeEntry[],
  bonuses: SubjectBonus[],
  passingScore: number,
): {
  gpa: number | null;
  completedCount: number;
  passedCount: number;
  totalSubjects: number;
} {
  const summaries = subjects.map((sub) =>
    computeStudentSubjectSummary(studentId, sub.id, grades, bonuses, passingScore),
  );
  const graded = summaries.filter((s) => s.finalScore !== null);
  if (graded.length === 0) {
    return {
      gpa: null,
      completedCount: 0,
      passedCount: 0,
      totalSubjects: subjects.length,
    };
  }
  const sum = graded.reduce((acc, item) => acc + (item.finalScore ?? 0), 0);
  const gpa = Math.round((sum / graded.length) * 10) / 10;
  const passedCount = graded.filter((g) => g.status === 'pass').length;
  return {
    gpa,
    completedCount: graded.length,
    passedCount,
    totalSubjects: subjects.length,
  };
}

export interface AttendanceSummary {
  total: number;
  present: number;
  excused: number;
  unexcused: number;
  late: number;
  commitmentRate: number; // percentage 0..100
}

export function computeAttendanceSummary(
  records: AttendanceRecord[],
): AttendanceSummary {
  const total = records.length;
  if (total === 0) {
    return {
      total: 0,
      present: 0,
      excused: 0,
      unexcused: 0,
      late: 0,
      commitmentRate: 100,
    };
  }

  let present = 0;
  let excused = 0;
  let unexcused = 0;
  let late = 0;

  for (const r of records) {
    if (r.status === 'present') present++;
    else if (r.status === 'excused') excused++;
    else if (r.status === 'unexcused') unexcused++;
    else if (r.status === 'late') late++;
  }

  // Commitment credits present (1.0), excused (0.75), late (0.75), unexcused (0)
  const effectiveScore = present + late * 0.75 + excused * 0.75;
  const commitmentRate = Math.round((effectiveScore / total) * 100);

  return {
    total,
    present,
    excused,
    unexcused,
    late,
    commitmentRate,
  };
}

export function getAttendanceLabel(status: AttendanceStatus): string {
  switch (status) {
    case 'present':
      return 'حاضر';
    case 'excused':
      return 'غائب بعذر';
    case 'unexcused':
      return 'غائب بدون عذر';
    case 'late':
      return 'متأخر';
  }
}

export function getAppreciationGrade(
  score: number | null,
  passingScore: number,
): string {
  if (score === null) return 'قيد التقييم';
  if (score < passingScore) return 'راسب';
  if (score >= 90) return 'ممتاز';
  if (score >= 80) return 'جيد جداً';
  if (score >= 70) return 'جيد';
  return 'مقبول';
}

export function getRoleLabel(role: Role): string {
  switch (role) {
    case 'admin':
      return 'الإدارة';
    case 'teacher':
      return 'المدرس';
    case 'student':
      return 'الطالب';
  }
}

export function formatArabicDate(dateStr: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(parsed);
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(parsed);
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
