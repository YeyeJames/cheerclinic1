
import React, { useState, useEffect, useCallback } from 'react';
import { User, Appointment, Therapist, Treatment, AuditLogEntry, Account } from './types';
import { DataService } from './services/dataService';
import { CloudService, SyncStatus } from './services/cloudService';
import { Layout } from './components/Layout';
import { LoginView } from './components/LoginView';
import { ScheduleView } from './components/ScheduleView';
import { SettingsView } from './components/SettingsView';
import { ReportsView } from './components/ReportsView';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState('schedule');
  
  // App Data State
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [therapists, setTherapists] = useState<Therapist[]>([]);
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);

  // Sync State
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);

  // Initialize Data from LocalStorage first (Fast load)
  useEffect(() => {
    setAppointments(DataService.getAppointments());
    setTherapists(DataService.getTherapists());
    setTreatments(DataService.getTreatments());
    setAuditLogs(DataService.getAuditLogs());
    setAccounts(DataService.getAccounts());
  }, []);

  // --- Real-time Sync Logic ---
  useEffect(() => {
    if (!user) return;

    // Subscribe to Cloud Changes
    const unsubscribe = CloudService.subscribeToClinicData((cloudData) => {
      // When cloud updates, update local state AND localStorage
      if (cloudData.appointments) {
        setAppointments(cloudData.appointments);
        DataService.saveAppointments(cloudData.appointments);
      }
      if (cloudData.therapists) {
        setTherapists(cloudData.therapists);
        DataService.saveTherapists(cloudData.therapists);
      }
      if (cloudData.treatments) {
        setTreatments(cloudData.treatments);
        DataService.saveTreatments(cloudData.treatments);
      }
      if (cloudData.logs) {
        setAuditLogs(cloudData.logs);
        DataService.saveAuditLogs(cloudData.logs);
      }
      if (cloudData.accounts) {
        setAccounts(cloudData.accounts);
        DataService.saveAccounts(cloudData.accounts);
      }
      
      setSyncStatus('success');
      setLastSyncTime(new Date());
    });

    return () => unsubscribe();
  }, [user]);

  // --- Logger Helper ---
  const logAction = (action: string, details: string) => {
    if (!user) return;
    
    const newLog: AuditLogEntry = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
      timestamp: new Date().toISOString(),
      username: user.name, // Use display Name
      action,
      details
    };

    // Prepend new log to state
    const updatedLogs = [newLog, ...auditLogs];
    setAuditLogs(updatedLogs);
    DataService.saveAuditLogs(updatedLogs);
    return updatedLogs;
  };

  // --- Immediate Save Handlers ---
  const uploadToCloud = async (overrideData: any) => {
      setSyncStatus('syncing');
      try {
        const payload = {
          appointments, therapists, treatments, logs: auditLogs, accounts,
          timestamp: new Date().toISOString(),
          ...overrideData
        };
        await CloudService.uploadData(payload);
        setSyncStatus('success');
        setLastSyncTime(new Date());
      } catch (e) {
        console.error(e);
        setSyncStatus('error');
      }
  };
  
  const handleSaveAppointments = async (newAppointments: Appointment[], logInfo?: { action: string, details: string }) => {
    setAppointments(newAppointments);
    DataService.saveAppointments(newAppointments);

    let currentLogs = auditLogs;
    if (logInfo) {
      currentLogs = logAction(logInfo.action, logInfo.details) || auditLogs;
    }
    
    await uploadToCloud({ appointments: newAppointments, logs: currentLogs });
  };

  const handleSaveTherapists = async (newTherapists: Therapist[], logInfo?: { action: string, details: string }) => {
    setTherapists(newTherapists);
    DataService.saveTherapists(newTherapists);

    let currentLogs = auditLogs;
    if (logInfo) {
        currentLogs = logAction(logInfo.action, logInfo.details) || auditLogs;
    }
    await uploadToCloud({ therapists: newTherapists, logs: currentLogs });
  };

  const handleSaveTreatments = async (newTreatments: Treatment[], logInfo?: { action: string, details: string }) => {
    setTreatments(newTreatments);
    DataService.saveTreatments(newTreatments);

    let currentLogs = auditLogs;
    if (logInfo) {
        currentLogs = logAction(logInfo.action, logInfo.details) || auditLogs;
    }
    await uploadToCloud({ treatments: newTreatments, logs: currentLogs });
  };

  const handleSaveAccounts = async (newAccounts: Account[], logInfo?: { action: string, details: string }) => {
    setAccounts(newAccounts);
    DataService.saveAccounts(newAccounts);

    let currentLogs = auditLogs;
    if (logInfo) {
        currentLogs = logAction(logInfo.action, logInfo.details) || auditLogs;
    }
    await uploadToCloud({ accounts: newAccounts, logs: currentLogs });
  };

  // Just for manual log triggering (e.g. from restore)
  const handleManualLog = async (action: string, details: string) => {
    const updatedLogs = logAction(action, details);
    if (!updatedLogs) return;
    await uploadToCloud({ logs: updatedLogs });
  };

  const handleLogin = (u: User) => {
    setUser(u);
  };

  const handleLogout = () => {
    setUser(null);
    setCurrentView('schedule');
  };

  if (!user) {
    return <LoginView onLogin={handleLogin} accounts={accounts} />;
  }

  // View Guard
  // Staff cannot see settings/reports
  // Therapist cannot see settings/reports
  const restrictedViews = ['settings', 'reports'];
  const effectiveView = (user.role !== 'Admin' && restrictedViews.includes(currentView)) 
    ? 'schedule' 
    : currentView;

  return (
    <Layout 
      user={user} 
      onLogout={handleLogout} 
      currentView={effectiveView}
      onNavigate={setCurrentView}
      syncStatus={syncStatus}
      onManualSync={() => handleSaveAppointments(appointments)} 
      lastSyncTime={lastSyncTime}
    >
      {effectiveView === 'schedule' && (
        <ScheduleView 
          currentUser={user}
          therapists={therapists} 
          treatments={treatments} 
          appointments={appointments}
          onSave={handleSaveAppointments} 
        />
      )}
      {effectiveView === 'settings' && user.role === 'Admin' && (
        <SettingsView 
          therapists={therapists}
          onSaveTherapists={handleSaveTherapists}
          treatments={treatments}
          onSaveTreatments={handleSaveTreatments}
          auditLogs={auditLogs}
          onLogAction={handleManualLog}
          accounts={accounts}
          onSaveAccounts={handleSaveAccounts}
        />
      )}
      {effectiveView === 'reports' && user.role === 'Admin' && (
        <ReportsView 
           appointments={appointments}
           therapists={therapists}
           treatments={treatments}
        />
      )}
    </Layout>
  );
};

export default App;
