
export type Category = 'Psychology' | 'OccupationalTherapy' | 'rTMS';
export type UserRole = 'Admin' | 'Staff' | 'Therapist';

export interface Treatment {
  id: string;
  name: string;
  category: Category;
  durationMinutes: number;
  patientPrice: number; // Standard price
  therapistFee: number; // Standard wage/cut
  isGroupTherapy: boolean;
  color?: string;
}

export interface Therapist {
  id: string;
  name: string;
  category: Category;
  color: string;
}

export interface Appointment {
  id: string;
  patientName: string;
  therapistId: string;
  treatmentId: string;
  date: string; // ISO Date string YYYY-MM-DD
  time: string; // HH:mm
  status: 'Scheduled' | 'Completed' | 'Cancelled' | 'NoShow';
  notes?: string;
  room?: string; // New: Treatment Room
  // Snapshots for financial integrity
  priceSnapshot: number; 
  wageSnapshot: number;
  // Group logic
  groupId?: string; // Optional ID to link specific group instances if needed
}

export interface User {
  username: string;
  name: string; // Display Name
  role: UserRole;
  linkedTherapistId?: string; // For Therapist role to auto-filter
}

export interface Account {
  id: string;
  username: string;
  password: string; // Stored simply for this local-first app
  name: string;
  role: UserRole;
  linkedTherapistId?: string; // Optional: bind account to a specific therapist
}

export interface AuditLogEntry {
  id: string;
  timestamp: string; // ISO String
  username: string;
  action: string;
  details: string;
}

export interface GroupedAppointmentBlock {
  type: 'group';
  time: string;
  therapistId: string;
  treatmentId: string;
  room?: string; // New: Group representative room
  appointments: Appointment[];
}

export interface SingleAppointmentBlock {
  type: 'single';
  appointment: Appointment;
}

export type ScheduleItem = GroupedAppointmentBlock | SingleAppointmentBlock;
