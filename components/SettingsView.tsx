
import React, { useState } from 'react';
import { Therapist, Treatment, Category, AuditLogEntry, Account, UserRole } from '../types';
import { DataService } from '../services/dataService';
import { Trash2, Save, RotateCcw, Download, Upload, ScrollText, User, Shield, Key, AlertTriangle } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { Modal } from './ui/Modal';

interface SettingsViewProps {
  therapists: Therapist[];
  onSaveTherapists: (therapists: Therapist[], logInfo?: { action: string, details: string }) => void;
  treatments: Treatment[];
  onSaveTreatments: (treatments: Treatment[], logInfo?: { action: string, details: string }) => void;
  auditLogs: AuditLogEntry[];
  onLogAction: (action: string, details: string) => void;
  accounts: Account[];
  onSaveAccounts: (accounts: Account[], logInfo?: { action: string, details: string }) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ 
    therapists, onSaveTherapists, 
    treatments, onSaveTreatments,
    auditLogs, onLogAction,
    accounts, onSaveAccounts
}) => {
  const [activeTab, setActiveTab] = useState<'therapists' | 'treatments' | 'accounts' | 'system' | 'logs'>('therapists');

  // Delete Modal State
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    type: 'therapist' | 'treatment' | 'account';
    id: string;
    name: string;
  }>({ isOpen: false, type: 'therapist', id: '', name: '' });

  // Helpers
  const generateId = () => Math.random().toString(36).substr(2, 9);
  
  // --- Deletion Logic with Modal ---
  const requestDelete = (type: 'therapist' | 'treatment' | 'account', id: string, name: string) => {
      setDeleteConfirm({ isOpen: true, type, id, name });
  };

  const confirmDelete = () => {
      const { type, id, name } = deleteConfirm;
      if (type === 'therapist') {
          const updated = therapists.filter(t => t.id !== id);
          onSaveTherapists(updated, { action: '刪除治療師', details: `刪除人員: ${name}` });
      } else if (type === 'treatment') {
          const updated = treatments.filter(t => t.id !== id);
          onSaveTreatments(updated, { action: '刪除治療項目', details: `刪除項目: ${name}` });
      } else if (type === 'account') {
          const updated = accounts.filter(a => a.id !== id);
          onSaveAccounts(updated, { action: '刪除帳號', details: `刪除帳號: ${name}` });
      }
      setDeleteConfirm({ ...deleteConfirm, isOpen: false });
  };

  // --- Therapists Logic ---
  const handleAddTherapist = () => {
    const newT: Therapist = { id: generateId(), name: '新治療師', category: 'Psychology', color: '#ccc' };
    const updated = [...therapists, newT];
    onSaveTherapists(updated, { action: '新增治療師', details: '建立新人員資料' });
  };

  const handleUpdateTherapist = (id: string, field: keyof Therapist, value: any) => {
    const updated = therapists.map(t => t.id === id ? { ...t, [field]: value } : t);
    onSaveTherapists(updated, { action: '更新治療師', details: `更新 ID: ${id} 欄位: ${field}` });
  };

  // --- Treatments Logic ---
  const handleAddTreatment = () => {
    const newT: Treatment = { id: generateId(), name: '新項目', category: 'Psychology', durationMinutes: 60, patientPrice: 0, therapistFee: 0, isGroupTherapy: false };
    const updated = [...treatments, newT];
    onSaveTreatments(updated, { action: '新增治療項目', details: '建立新項目' });
  };

  const handleUpdateTreatment = (id: string, field: keyof Treatment, value: any) => {
    const updated = treatments.map(t => t.id === id ? { ...t, [field]: value } : t);
    onSaveTreatments(updated, { action: '更新治療項目', details: `更新 ID: ${id}` });
  };

  // --- Accounts Logic ---
  const handleAddAccount = () => {
    const newAcc: Account = { 
        id: generateId(), 
        username: '', 
        password: '', 
        name: '新使用者', 
        role: 'Staff' 
    };
    const updated = [...accounts, newAcc];
    onSaveAccounts(updated, { action: '新增帳號', details: '建立新使用者帳號' });
  };

  const handleUpdateAccount = (id: string, field: keyof Account, value: any) => {
    const updated = accounts.map(a => a.id === id ? { ...a, [field]: value } : a);
    onSaveAccounts(updated, { action: '更新帳號', details: `更新帳號 ID: ${id} 欄位: ${field}` });
  };

  // --- System Logic ---
  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const success = await DataService.restoreData(e.target.files[0]);
      if (success) {
        onLogAction('系統還原', '從備份檔還原資料');
        alert('資料還原成功。系統將重新整理。');
        window.location.reload();
      } else {
        alert('資料還原失敗，請確認檔案格式。');
      }
    }
  };

  const tabLabels = {
    therapists: '人員管理',
    treatments: '療程項目',
    accounts: '帳號權限',
    system: '系統維護',
    logs: '操作紀錄'
  };

  return (
    <div className="space-y-6">
      <div className="flex space-x-2 border-b border-stone-200 pb-1 overflow-x-auto">
        {(['therapists', 'treatments', 'accounts', 'system', 'logs'] as const).map(tab => (
            <button 
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-6 py-2 font-bold rounded-t-xl transition-colors whitespace-nowrap ${activeTab === tab ? 'bg-white text-stone-800 border-t border-x border-stone-200' : 'text-stone-400 hover:text-stone-600'}`}
            >
                {tabLabels[tab]}
            </button>
        ))}
      </div>

      <div className="bg-white p-8 rounded-3xl shadow-sm border border-stone-100 min-h-[500px]">
        
        {/* Therapists Tab */}
        {activeTab === 'therapists' && (
          <div className="animate-in fade-in duration-300">
            <div className="flex justify-between mb-6">
                <h2 className="text-2xl font-bold text-stone-700">人員管理</h2>
                <button onClick={handleAddTherapist} className="bg-cheer-yellow text-stone-900 px-4 py-2 rounded-xl font-bold hover:bg-cheer-orange transition-colors">新增治療師</button>
            </div>
            <div className="grid gap-4">
                {therapists.map(t => (
                    <div key={t.id} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center p-4 border border-stone-100 rounded-2xl bg-stone-50">
                        <div className="md:col-span-4">
                            <label className="text-xs font-bold text-stone-400 uppercase">姓名</label>
                            <input className="w-full bg-transparent border-b border-stone-300 focus:border-cheer-orange outline-none font-bold text-stone-700" value={t.name} onChange={e => handleUpdateTherapist(t.id, 'name', e.target.value)} />
                        </div>
                        <div className="md:col-span-3">
                            <label className="text-xs font-bold text-stone-400 uppercase">專業領域</label>
                            <select className="w-full bg-transparent border-b border-stone-300 outline-none text-sm" value={t.category} onChange={e => handleUpdateTherapist(t.id, 'category', e.target.value)}>
                                <option value="Psychology">心理 (Psychology)</option>
                                <option value="OccupationalTherapy">職能 (OT)</option>
                                <option value="rTMS">rTMS</option>
                            </select>
                        </div>
                        <div className="md:col-span-2">
                             <label className="text-xs font-bold text-stone-400 uppercase">代表色</label>
                             <div className="flex items-center space-x-2">
                                <input type="color" className="w-8 h-8 rounded-full cursor-pointer border-none" value={t.color} onChange={e => handleUpdateTherapist(t.id, 'color', e.target.value)} />
                                <span className="text-xs text-stone-500">{t.color}</span>
                             </div>
                        </div>
                        <div className="md:col-span-3 flex justify-end">
                            <button 
                                type="button"
                                onClick={() => requestDelete('therapist', t.id, t.name)} 
                                className="p-3 bg-white border border-stone-100 rounded-xl text-stone-400 hover:text-red-500 hover:bg-red-50 hover:border-red-100 transition-colors shadow-sm active:bg-stone-100" 
                                title="刪除"
                            >
                                <Trash2 size={18} className="pointer-events-none" />
                            </button>
                        </div>
                    </div>
                ))}
            </div>
          </div>
        )}

        {/* Treatments Tab */}
        {activeTab === 'treatments' && (
             <div className="animate-in fade-in duration-300">
             <div className="flex justify-between mb-6">
                 <h2 className="text-2xl font-bold text-stone-700">療程項目管理</h2>
                 <button onClick={handleAddTreatment} className="bg-cheer-yellow text-stone-900 px-4 py-2 rounded-xl font-bold hover:bg-cheer-orange transition-colors">新增項目</button>
             </div>
             <div className="space-y-4">
                 {treatments.map(t => (
                     <div key={t.id} className="p-6 border border-stone-100 rounded-3xl bg-stone-50 hover:shadow-md transition-shadow relative group">
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                             <div>
                                 <label className="text-xs font-bold text-stone-400 uppercase">項目名稱</label>
                                 <input className="w-full bg-transparent border-b border-stone-300 focus:border-cheer-orange outline-none font-bold text-lg text-stone-800" value={t.name} onChange={e => handleUpdateTreatment(t.id, 'name', e.target.value)} />
                             </div>
                             <div>
                                 <label className="text-xs font-bold text-stone-400 uppercase">專業領域</label>
                                 <select className="w-full bg-transparent border-b border-stone-300 outline-none text-stone-700" value={t.category} onChange={e => handleUpdateTreatment(t.id, 'category', e.target.value)}>
                                     <option value="Psychology">心理 (Psychology)</option>
                                     <option value="OccupationalTherapy">職能 (OT)</option>
                                     <option value="rTMS">rTMS</option>
                                 </select>
                             </div>
                         </div>
                         <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                             <div>
                                 <label className="text-xs font-bold text-stone-400 uppercase">實收金額 ($)</label>
                                 <input type="number" className="w-full bg-transparent border-b border-stone-300 outline-none text-stone-700" value={t.patientPrice} onChange={e => handleUpdateTreatment(t.id, 'patientPrice', parseFloat(e.target.value))} />
                             </div>
                             <div>
                                 <label className="text-xs font-bold text-stone-400 uppercase">人員薪資 ($)</label>
                                 <input type="number" className="w-full bg-transparent border-b border-stone-300 outline-none text-stone-700" value={t.therapistFee} onChange={e => handleUpdateTreatment(t.id, 'therapistFee', parseFloat(e.target.value))} />
                             </div>
                             <div>
                                 <label className="text-xs font-bold text-stone-400 uppercase">時間 (分)</label>
                                 <input type="number" className="w-full bg-transparent border-b border-stone-300 outline-none text-stone-700" value={t.durationMinutes} onChange={e => handleUpdateTreatment(t.id, 'durationMinutes', parseFloat(e.target.value))} />
                             </div>
                             <div className="flex items-center space-x-2 pt-4">
                                 <input 
                                    type="checkbox" 
                                    id={`group-${t.id}`}
                                    checked={t.isGroupTherapy} 
                                    onChange={e => handleUpdateTreatment(t.id, 'isGroupTherapy', e.target.checked)}
                                    className="w-5 h-5 accent-cheer-orange"
                                 />
                                 <label htmlFor={`group-${t.id}`} className="font-bold text-stone-600 text-sm">團體治療</label>
                             </div>
                         </div>
                         <button 
                             type="button"
                             onClick={() => requestDelete('treatment', t.id, t.name)} 
                             className="absolute top-4 right-4 p-2 text-stone-300 hover:text-red-500 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity active:bg-stone-100 rounded-full" 
                             title="刪除"
                         >
                            <Trash2 size={20} className="pointer-events-none" />
                         </button>
                     </div>
                 ))}
             </div>
           </div>
        )}

        {/* Accounts Tab */}
        {activeTab === 'accounts' && (
             <div className="animate-in fade-in duration-300">
             <div className="flex justify-between mb-6">
                 <div>
                    <h2 className="text-2xl font-bold text-stone-700">帳號權限管理</h2>
                    <p className="text-xs text-stone-400 mt-1">chin/akv2600 管理員帳號為系統內建，無法在此修改。</p>
                 </div>
                 <button onClick={handleAddAccount} className="bg-cheer-yellow text-stone-900 px-4 py-2 rounded-xl font-bold hover:bg-cheer-orange transition-colors">新增使用者</button>
             </div>
             <div className="grid gap-4">
                 {accounts.map(acc => (
                     <div key={acc.id} className="p-4 border border-stone-100 rounded-2xl bg-stone-50 flex flex-col md:flex-row gap-4 items-start md:items-center">
                         <div className="flex-1 grid grid-cols-1 md:grid-cols-4 gap-4 w-full">
                            <div>
                                <label className="text-xs font-bold text-stone-400 uppercase flex items-center gap-1"><User size={12} /> 登入帳號</label>
                                <input className="w-full bg-transparent border-b border-stone-300 outline-none font-bold text-stone-700" value={acc.username} onChange={e => handleUpdateAccount(acc.id, 'username', e.target.value)} placeholder="Username" />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-stone-400 uppercase flex items-center gap-1"><Key size={12} /> 密碼</label>
                                <input className="w-full bg-transparent border-b border-stone-300 outline-none text-stone-600" value={acc.password} onChange={e => handleUpdateAccount(acc.id, 'password', e.target.value)} placeholder="Password" />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-stone-400 uppercase">顯示名稱 (日誌用)</label>
                                <input className="w-full bg-transparent border-b border-stone-300 outline-none text-stone-600" value={acc.name} onChange={e => handleUpdateAccount(acc.id, 'name', e.target.value)} placeholder="姓名" />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-stone-400 uppercase flex items-center gap-1"><Shield size={12} /> 權限角色</label>
                                <select 
                                    className="w-full bg-transparent border-b border-stone-300 outline-none text-stone-700 font-medium" 
                                    value={acc.role} 
                                    onChange={e => {
                                        const newRole = e.target.value as UserRole;
                                        if (newRole !== 'Therapist') {
                                            handleUpdateAccount(acc.id, 'linkedTherapistId', undefined);
                                        }
                                        handleUpdateAccount(acc.id, 'role', newRole);
                                    }}
                                >
                                    <option value="Staff">櫃檯/行政 (Staff)</option>
                                    <option value="Therapist">治療師 (Therapist)</option>
                                    <option value="Admin">管理員 (Admin)</option>
                                </select>
                            </div>
                         </div>
                         
                         {acc.role === 'Therapist' && (
                             <div className="w-full md:w-48 bg-white p-2 rounded-lg border border-stone-200">
                                 <label className="text-[10px] font-bold text-stone-400 uppercase block mb-1">綁定治療師</label>
                                 <select 
                                    className="w-full text-sm outline-none bg-transparent"
                                    value={acc.linkedTherapistId || ''}
                                    onChange={e => handleUpdateAccount(acc.id, 'linkedTherapistId', e.target.value)}
                                 >
                                     <option value="">-- 未綁定 --</option>
                                     {therapists.map(t => (
                                         <option key={t.id} value={t.id}>{t.name}</option>
                                     ))}
                                 </select>
                             </div>
                         )}

                         <button 
                             type="button"
                             onClick={() => requestDelete('account', acc.id, acc.username)} 
                             className="p-2 text-stone-400 hover:text-red-500 self-end md:self-center active:bg-stone-100 rounded-full" 
                             title="刪除"
                         >
                             <Trash2 size={18} className="pointer-events-none" />
                         </button>
                     </div>
                 ))}
             </div>
           </div>
        )}

        {/* System Tab */}
        {activeTab === 'system' && (
            <div className="max-w-xl mx-auto text-center space-y-8 pt-10 animate-in fade-in duration-300">
                <div className="p-8 bg-stone-50 rounded-3xl border border-stone-200">
                    <h3 className="text-xl font-bold text-stone-700 mb-4">資料備份</h3>
                    <p className="text-stone-500 mb-6">下載系統完整資料備份 (JSON格式)。</p>
                    <button 
                        onClick={() => {
                            DataService.backupData();
                            onLogAction('系統備份', '下載手動備份檔');
                        }} 
                        className="bg-stone-800 text-white px-6 py-3 rounded-xl font-bold hover:bg-stone-900 flex items-center justify-center mx-auto w-64"
                    >
                        <Download className="mr-2 w-5 h-5" /> 下載備份檔案
                    </button>
                </div>

                <div className="p-8 bg-stone-50 rounded-3xl border border-stone-200">
                    <h3 className="text-xl font-bold text-stone-700 mb-4">資料還原</h3>
                    <p className="text-red-400 text-sm mb-6">警告：此操作將覆蓋目前所有資料！</p>
                    <label className="bg-white border-2 border-dashed border-stone-300 text-stone-500 px-6 py-3 rounded-xl font-bold hover:border-cheer-yellow cursor-pointer flex items-center justify-center mx-auto w-64">
                        <Upload className="mr-2 w-5 h-5" /> 選擇備份檔 (.json)
                        <input type="file" accept=".json" className="hidden" onChange={handleRestore} />
                    </label>
                </div>
            </div>
        )}

        {/* Logs Tab */}
        {activeTab === 'logs' && (
            <div className="animate-in fade-in duration-300">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-2xl font-bold text-stone-700 flex items-center">
                        <ScrollText className="mr-2 w-6 h-6 text-stone-400" />
                        系統操作紀錄
                    </h2>
                    <span className="text-xs font-bold text-stone-400 bg-stone-100 px-3 py-1 rounded-full">
                        保留最近 2000 筆紀錄
                    </span>
                </div>
                
                <div className="overflow-hidden rounded-2xl border border-stone-200 shadow-sm bg-white">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-stone-50 text-stone-500 font-bold uppercase tracking-wider">
                            <tr>
                                <th className="px-6 py-4">時間</th>
                                <th className="px-6 py-4">人員</th>
                                <th className="px-6 py-4">動作</th>
                                <th className="px-6 py-4">詳細內容</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100">
                            {auditLogs.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="px-6 py-10 text-center text-stone-400 italic">
                                        尚無操作紀錄
                                    </td>
                                </tr>
                            ) : (
                                auditLogs.map(log => (
                                    <tr key={log.id} className="hover:bg-stone-50/50 transition-colors">
                                        <td className="px-6 py-3 font-mono text-xs text-stone-500 whitespace-nowrap">
                                            {format(parseISO(log.timestamp), 'yyyy/MM/dd HH:mm')}
                                        </td>
                                        <td className="px-6 py-3">
                                            <div className="flex items-center">
                                                <User className="w-3 h-3 mr-1.5 text-stone-400" />
                                                <span className="font-bold text-stone-700">{log.username}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-3">
                                            <span className="inline-block px-2 py-0.5 rounded text-xs font-bold bg-stone-100 text-stone-600 border border-stone-200">
                                                {log.action}
                                            </span>
                                        </td>
                                        <td className="px-6 py-3 text-stone-600">
                                            {log.details}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <Modal 
        isOpen={deleteConfirm.isOpen} 
        onClose={() => setDeleteConfirm({ ...deleteConfirm, isOpen: false })} 
        title="確認刪除"
      >
         <div className="space-y-4">
            <div className="flex items-center text-red-500 bg-red-50 p-4 rounded-xl border border-red-100">
                <AlertTriangle className="w-6 h-6 mr-3 shrink-0" />
                <div>
                    <p className="font-bold text-lg">確定要刪除「{deleteConfirm.name}」嗎？</p>
                    <p className="text-sm opacity-80 mt-1">
                        {deleteConfirm.type === 'therapist' && '刪除治療師將不影響已存在的歷史預約紀錄，但新預約將無法選擇此人員。'}
                        {deleteConfirm.type === 'treatment' && '刪除項目將不影響已存在的歷史預約紀錄，但新預約將無法選擇此項目。'}
                        {deleteConfirm.type === 'account' && '該使用者將無法再登入系統。'}
                    </p>
                </div>
            </div>
            <p className="text-stone-500 font-medium text-center pt-2">此動作無法復原，請確認是否執行。</p>
            <div className="flex gap-4 mt-6">
                <button 
                    onClick={() => setDeleteConfirm({ ...deleteConfirm, isOpen: false })}
                    className="flex-1 py-3 rounded-xl border-2 border-stone-100 font-bold text-stone-500 hover:bg-stone-50 transition-colors"
                >
                    取消
                </button>
                <button 
                    onClick={confirmDelete}
                    className="flex-1 py-3 rounded-xl bg-red-500 hover:bg-red-600 text-white font-bold shadow-lg shadow-red-200 transition-colors"
                >
                    確認刪除
                </button>
            </div>
         </div>
      </Modal>
    </div>
  );
};
