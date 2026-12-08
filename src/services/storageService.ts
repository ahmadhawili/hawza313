import { SEED_DATABASE } from '../data/seedData';
import { HawzaDatabase } from '../types/hawza';

const STORAGE_KEY = 'hawza_management_db_v2';
const SESSION_USER_KEY = 'hawza_active_user_id_v2';

function ensureSchemaDefaults(parsed: Partial<HawzaDatabase>): HawzaDatabase {
  return {
    version: 2,
    settings: {
      ...SEED_DATABASE.settings,
      ...(parsed.settings || {}),
      institutionName:
        parsed.settings?.institutionName === 'الحوزة العلمية المباركة — مدرسة دار العلم'
          ? 'الحوزة العلمية'
          : parsed.settings?.institutionName || SEED_DATABASE.settings.institutionName,
    },
    rolePermissions: parsed.rolePermissions || structuredClone(SEED_DATABASE.rolePermissions),
    levels: Array.isArray(parsed.levels) ? parsed.levels : structuredClone(SEED_DATABASE.levels),
    users: Array.isArray(parsed.users) ? parsed.users : structuredClone(SEED_DATABASE.users),
    subjects: Array.isArray(parsed.subjects) ? parsed.subjects : structuredClone(SEED_DATABASE.subjects),
    grades: Array.isArray(parsed.grades) ? parsed.grades : structuredClone(SEED_DATABASE.grades),
    bonuses: Array.isArray(parsed.bonuses) ? parsed.bonuses : structuredClone(SEED_DATABASE.bonuses),
    attendance: Array.isArray(parsed.attendance) ? parsed.attendance : structuredClone(SEED_DATABASE.attendance),
    schedule: Array.isArray(parsed.schedule) ? parsed.schedule : structuredClone(SEED_DATABASE.schedule),
    announcements: Array.isArray(parsed.announcements) ? parsed.announcements : structuredClone(SEED_DATABASE.announcements),
    assignments: Array.isArray(parsed.assignments) ? parsed.assignments : structuredClone(SEED_DATABASE.assignments),
    leaveRequests: Array.isArray(parsed.leaveRequests) ? parsed.leaveRequests : structuredClone(SEED_DATABASE.leaveRequests),
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : structuredClone(SEED_DATABASE.auditLogs),
  };
}

export const storageService = {
  loadDatabase(): HawzaDatabase {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('hawza_management_db_v1');
      if (!raw) {
        const fresh = structuredClone(SEED_DATABASE);
        this.saveDatabase(fresh);
        return fresh;
      }
      const parsed = JSON.parse(raw) as Partial<HawzaDatabase>;
      const normalized = ensureSchemaDefaults(parsed);
      this.saveDatabase(normalized);
      return normalized;
    } catch {
      return structuredClone(SEED_DATABASE);
    }
  },

  saveDatabase(db: HawzaDatabase): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore quota errors gracefully
    }
  },

  resetToSeed(): HawzaDatabase {
    const fresh = structuredClone(SEED_DATABASE);
    this.saveDatabase(fresh);
    return fresh;
  },

  exportDatabaseJson(db: HawzaDatabase): string {
    return JSON.stringify(db, null, 2);
  },

  importDatabaseJson(jsonText: string): HawzaDatabase {
    const parsed = JSON.parse(jsonText) as Partial<HawzaDatabase>;
    if (!parsed || !parsed.settings || !Array.isArray(parsed.levels) || !Array.isArray(parsed.users)) {
      throw new Error('بنية ملف النسخة الاحتياطية غير صالحة');
    }
    const normalized = ensureSchemaDefaults(parsed);
    this.saveDatabase(normalized);
    return normalized;
  },

  getActiveUserId(): string | null {
    try {
      return localStorage.getItem(SESSION_USER_KEY);
    } catch {
      return null;
    }
  },

  setActiveUserId(userId: string | null): void {
    try {
      if (userId) {
        localStorage.setItem(SESSION_USER_KEY, userId);
      } else {
        localStorage.removeItem(SESSION_USER_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  },
};
