
import { Appointment, Therapist, Treatment, AuditLogEntry, Account } from '../types';

const STORAGE_KEYS = {
  APPOINTMENTS: 'cheer_appointments',
  THERAPISTS: 'cheer_therapists',
  TREATMENTS: 'cheer_treatments',
  AUDIT_LOGS: 'cheer_audit_logs',
  ACCOUNTS: 'cheer_accounts',
};

// Seed Data
const DEFAULT_THERAPISTS: Therapist[] = [
  { id: 't1', name: '林醫師', category: 'Psychology', color: '#ffb85f' },
  { id: 't2', name: '吳治療師', category: 'OccupationalTherapy', color: '#60a5fa' },
  { id: 't3', name: '陳技術師', category: 'rTMS', color: '#34d399' },
];

const DEFAULT_TREATMENTS: Treatment[] = [
  { id: 'tr1', name: '個別心理治療', category: 'Psychology', durationMinutes: 50, patientPrice: 2500, therapistFee: 1500, isGroupTherapy: false },
  { id: 'tr2', name: '社交技巧團體', category: 'OccupationalTherapy', durationMinutes: 60, patientPrice: 1200, therapistFee: 800, isGroupTherapy: true },
  { id: 'tr3', name: 'rTMS 經顱磁刺激', category: 'rTMS', durationMinutes: 30, patientPrice: 3000, therapistFee: 500, isGroupTherapy: false },
  { id: 'tr4', name: '藝術治療團體', category: 'Psychology', durationMinutes: 90, patientPrice: 1000, therapistFee: 600, isGroupTherapy: true },
  { id: 'tr_other_psy', name: '其他 (心理)', category: 'Psychology', durationMinutes: 50, patientPrice: 0, therapistFee: 0, isGroupTherapy: false },
  { id: 'tr_other_ot', name: '其他 (職能)', category: 'OccupationalTherapy', durationMinutes: 50, patientPrice: 0, therapistFee: 0, isGroupTherapy: false },
  { id: 'tr_other_rtms', name: '其他 (rTMS)', category: 'rTMS', durationMinutes: 30, patientPrice: 0, therapistFee: 0, isGroupTherapy: false },
];

// Initial default accounts (excluding the hardcoded super admin)
const DEFAULT_ACCOUNTS: Account[] = [
    { id: 'acc_staff', username: 'staff', password: '123', name: '櫃檯人員', role: 'Staff' }
];

export const DataService = {
  getAppointments: (): Appointment[] => {
    const data = localStorage.getItem(STORAGE_KEYS.APPOINTMENTS);
    return data ? JSON.parse(data) : [];
  },

  saveAppointments: (appointments: Appointment[]) => {
    localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(appointments));
  },

  getTherapists: (): Therapist[] => {
    const data = localStorage.getItem(STORAGE_KEYS.THERAPISTS);
    return data ? JSON.parse(data) : DEFAULT_THERAPISTS;
  },

  saveTherapists: (therapists: Therapist[]) => {
    localStorage.setItem(STORAGE_KEYS.THERAPISTS, JSON.stringify(therapists));
  },

  getTreatments: (): Treatment[] => {
    const data = localStorage.getItem(STORAGE_KEYS.TREATMENTS);
    return data ? JSON.parse(data) : DEFAULT_TREATMENTS;
  },

  saveTreatments: (treatments: Treatment[]) => {
    localStorage.setItem(STORAGE_KEYS.TREATMENTS, JSON.stringify(treatments));
  },

  getAuditLogs: (): AuditLogEntry[] => {
    const data = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
    return data ? JSON.parse(data) : [];
  },

  saveAuditLogs: (logs: AuditLogEntry[]) => {
    const trimmedLogs = logs.length > 2000 ? logs.slice(0, 2000) : logs;
    localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(trimmedLogs));
  },

  getAccounts: (): Account[] => {
    const data = localStorage.getItem(STORAGE_KEYS.ACCOUNTS);
    return data ? JSON.parse(data) : DEFAULT_ACCOUNTS;
  },

  saveAccounts: (accounts: Account[]) => {
    localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
  },

  // New: Get all data for cloud backup
  getAllData: () => {
    return {
      appointments: DataService.getAppointments(),
      therapists: DataService.getTherapists(),
      treatments: DataService.getTreatments(),
      logs: DataService.getAuditLogs(),
      accounts: DataService.getAccounts(),
      timestamp: new Date().toISOString(),
      version: '1.1'
    };
  },

  // New: Overwrite all data (for sync down)
  overwriteAllData: (data: any) => {
    if (data.appointments) localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(data.appointments));
    if (data.therapists) localStorage.setItem(STORAGE_KEYS.THERAPISTS, JSON.stringify(data.therapists));
    if (data.treatments) localStorage.setItem(STORAGE_KEYS.TREATMENTS, JSON.stringify(data.treatments));
    if (data.logs) localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(data.logs));
    if (data.accounts) localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(data.accounts));
  },

  backupData: () => {
    const backup = DataService.getAllData();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cheer_clinic_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  restoreData: (file: File): Promise<boolean> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = JSON.parse(e.target?.result as string);
          DataService.overwriteAllData(data);
          resolve(true);
        } catch (error) {
          console.error("Restore failed", error);
          reject(false);
        }
      };
      reader.readAsText(file);
    });
  }
};
