
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { format, addDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isToday, isWeekend, isSaturday, isSunday, parseISO, isSameMonth } from 'date-fns';
import { zhTW } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Plus, Clock, Users, CheckCircle, XCircle, DollarSign, Calendar as CalendarIcon, List, Pencil, RotateCcw, UserX, Trash2, DoorOpen, Filter, AlertTriangle, Info, ArrowRight, Lock, Save } from 'lucide-react';
import { Appointment, Therapist, Treatment, ScheduleItem, GroupedAppointmentBlock, User } from '../types';
import { DataService } from '../services/dataService';
import { Modal } from './ui/Modal';

interface ScheduleViewProps {
  currentUser: User;
  therapists: Therapist[];
  treatments: Treatment[];
  appointments: Appointment[];
  onSave: (appointments: Appointment[], logInfo?: { action: string, details: string }) => void;
}

const CLINIC_ROOMS = ['二診', '3-1', '3-2', '3-3', 'rTMS室'];

export const ScheduleView: React.FC<ScheduleViewProps> = ({ currentUser, therapists, treatments, appointments, onSave }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'day' | 'week' | 'month'>('day');
  
  // Default filter logic: If Therapist role & linked, show only their schedule initially
  const initialFilter = (currentUser.role === 'Therapist' && currentUser.linkedTherapistId) 
    ? currentUser.linkedTherapistId 
    : 'all';
  const [filterTherapistId, setFilterTherapistId] = useState<string>(initialFilter);
  
  // Permission Check
  const canEdit = currentUser.role !== 'Therapist';

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  
  // Conflict State
  const [conflictData, setConflictData] = useState<{
    isConflict: boolean;
    message: string;
    existingAppt?: Appointment;
    newApptDetails?: any;
    onForce: () => void;
    onCancel: () => void;
  } | null>(null);

  // Hover Card State
  const [hoveredAppt, setHoveredAppt] = useState<{ appt: Appointment, x: number, y: number } | null>(null);

  // New Appointment Form State
  const [newAppt, setNewAppt] = useState<{
    patientName: string;
    therapistId: string;
    treatmentId: string;
    time: string;
    date: string;
    room: string;
    customPrice: number;
    customWage: number;
    notes: string;
  }>({
    patientName: '',
    therapistId: '',
    treatmentId: '',
    time: '09:00',
    date: format(new Date(), 'yyyy-MM-dd'),
    room: '3-1',
    customPrice: 0,
    customWage: 0,
    notes: ''
  });

  // Edit State
  const [editingAppt, setEditingAppt] = useState<Appointment | null>(null);

  // --- Helpers ---
  const getCategoryLabel = (cat: string) => {
    switch(cat) {
        case 'Psychology': return '心理';
        case 'OccupationalTherapy': return '職能';
        case 'rTMS': return 'rTMS';
        default: return cat;
    }
  };

  const getTherapist = (id: string) => therapists.find(t => t.id === id);
  const getTreatment = (id: string) => treatments.find(t => t.id === id);

  // --- Filtering Logic ---
  const displayAppointments = useMemo(() => {
    if (filterTherapistId === 'all') {
      return appointments;
    }
    return appointments.filter(a => a.therapistId === filterTherapistId);
  }, [appointments, filterTherapistId]);

  const selectedTherapist = useMemo(() => 
    therapists.find(t => t.id === newAppt.therapistId),
    [newAppt.therapistId, therapists]
  );

  const filteredTreatments = useMemo(() => {
    if (!selectedTherapist) return [];
    return treatments.filter(t => t.category === selectedTherapist.category);
  }, [selectedTherapist, treatments]);

  const isOtherTreatment = useMemo(() => {
      const t = treatments.find(tr => tr.id === newAppt.treatmentId);
      return t ? t.name.includes('其他') : false;
  }, [newAppt.treatmentId, treatments]);

  // Derived state for editing modal treatment filtering
  const editingTherapist = useMemo(() => 
    therapists.find(t => t.id === editingAppt?.therapistId),
    [editingAppt?.therapistId, therapists]
  );

  const editingTreatments = useMemo(() => {
    if (!editingTherapist) return treatments;
    return treatments.filter(t => t.category === editingTherapist.category);
  }, [editingTherapist, treatments]);

  const isEditingOtherTreatment = useMemo(() => {
    if (!editingAppt) return false;
    const t = treatments.find(tr => tr.id === editingAppt.treatmentId);
    return t ? t.name.includes('其他') : false;
  }, [editingAppt, treatments]);


  const handleQuickAddGroup = (group: GroupedAppointmentBlock) => {
    if (!canEdit) return;
    setNewAppt({
      patientName: '',
      therapistId: group.therapistId,
      treatmentId: group.treatmentId,
      time: group.time,
      date: format(currentDate, 'yyyy-MM-dd'),
      room: group.room || '3-1',
      customPrice: 0,
      customWage: 0,
      notes: ''
    });
    setIsAddModalOpen(true);
  };

  // --- Conflict Detection Logic ---
  const checkConflicts = (
    date: string, 
    time: string, 
    therapistId: string, 
    treatmentId: string, 
    room: string,
    excludeApptId?: string
  ): { message: string, existing?: Appointment } | null => {
    const treatment = treatments.find(t => t.id === treatmentId);
    const isGroup = treatment?.isGroupTherapy;

    const activeAppts = appointments.filter(a => 
      a.date === date && 
      a.time === time && 
      a.status !== 'Cancelled' &&
      a.id !== excludeApptId
    );

    // 1. Therapist Conflict
    const therapistConflict = activeAppts.find(a => a.therapistId === therapistId);
    if (therapistConflict) {
        const conflictTreatment = treatments.find(t => t.id === therapistConflict.treatmentId);
        if (!isGroup || !conflictTreatment?.isGroupTherapy || treatmentId !== therapistConflict.treatmentId) {
            return { 
              message: `該治療師已在 ${time} 安排了個案`, 
              existing: therapistConflict 
            };
        }
    }

    // 2. Room Conflict
    const roomConflict = activeAppts.find(a => a.room === room);
    if (roomConflict) {
        if (roomConflict.therapistId !== therapistId) {
             return { 
               message: `治療室 (${room}) 在 ${time} 已被使用`, 
               existing: roomConflict 
             };
        }
    }

    return null;
  };

  const handleSaveAppointment = () => {
    const treatment = treatments.find(t => t.id === newAppt.treatmentId);
    if (!treatment) return;

    // Check for conflicts
    const conflict = checkConflicts(newAppt.date, newAppt.time, newAppt.therapistId, newAppt.treatmentId, newAppt.room);
    
    const executeSave = (isForce: boolean = false) => {
        // Determine final price/wage
        const isOther = treatment.name.includes('其他');
        const finalPrice = isOther ? newAppt.customPrice : treatment.patientPrice;
        const finalWage = isOther ? newAppt.customWage : treatment.therapistFee;

        const appointment: Appointment = {
            id: Date.now().toString(),
            patientName: newAppt.patientName,
            therapistId: newAppt.therapistId,
            treatmentId: newAppt.treatmentId,
            date: newAppt.date,
            time: newAppt.time,
            status: 'Scheduled',
            priceSnapshot: finalPrice,
            wageSnapshot: finalWage,
            room: newAppt.room,
            notes: newAppt.notes,
            groupId: treatment.isGroupTherapy ? `${newAppt.date}-${newAppt.time}-${newAppt.therapistId}-${newAppt.treatmentId}` : undefined
        };

        const updated = [...appointments, appointment];
        onSave(updated, {
          action: '新增預約',
          details: `${newAppt.patientName} - ${treatment.name} (${newAppt.date} ${newAppt.time}) ${isForce ? '[強制排入]' : ''}`
        });
        setIsAddModalOpen(false);
        setNewAppt(prev => ({ ...prev, patientName: '', customPrice: 0, customWage: 0, notes: '' }));
        setConflictData(null);
    };

    if (conflict) {
        setConflictData({
            isConflict: true,
            message: conflict.message,
            existingAppt: conflict.existing,
            newApptDetails: { ...newAppt, treatmentName: treatment.name },
            onForce: () => executeSave(true),
            onCancel: () => setConflictData(null)
        });
        return;
    }

    executeSave();
  };

  const handleStatusChange = (id: string, status: Appointment['status']) => {
    if (!canEdit) return;
    const appt = appointments.find(a => a.id === id);
    const updated = appointments.map(a => a.id === id ? { ...a, status } : a);
    onSave(updated, {
      action: '更新狀態',
      details: `${appt?.patientName}: ${appt?.status} -> ${status}`
    });
  };

  const handleEditClick = (appt: Appointment) => {
    if (!canEdit) return;
    setEditingAppt({ ...appt });
    setIsEditModalOpen(true);
  };

  const handleEditSave = () => {
    if (!editingAppt) return;

    const originalAppt = appointments.find(a => a.id === editingAppt.id);
    let isForce = false;

    // Basic conflict check for room change in edit
    if (originalAppt && originalAppt.room !== editingAppt.room) {
         const conflict = checkConflicts(
             originalAppt.date, 
             originalAppt.time, 
             originalAppt.therapistId, 
             originalAppt.treatmentId, 
             editingAppt.room || '', 
             editingAppt.id
         );
         if (conflict) {
             const confirmForce = window.confirm(`⚠️ 檢測到時段衝突：\n\n${conflict.message}\n\n是否仍要強制變更？`);
             if (!confirmForce) return;
             isForce = true;
         }
    }

    const updated = appointments.map(appt => appt.id === editingAppt.id ? editingAppt : appt);
    onSave(updated, {
      action: '修改預約',
      details: `${editingAppt.patientName} (${originalAppt?.date} ${originalAppt?.time}) ${isForce ? '[強制]' : ''}`
    });
    setIsEditModalOpen(false);
    setEditingAppt(null);
  };

  const handleDeleteAppointment = (id: string) => {
    if (!canEdit) return;
    const appt = appointments.find(a => a.id === id);
    if (window.confirm(`確定要刪除 ${appt?.patientName} 的預約嗎？刪除後無法復原。`)) {
        const updated = appointments.filter(a => a.id !== id);
        onSave(updated, {
          action: '刪除預約',
          details: `${appt?.patientName} - ${appt?.date} ${appt?.time}`
        });
        return true; // Deleted
    }
    return false; // Cancelled
  };

  // --- Visual Helpers ---

  const getCardStyle = (status: Appointment['status']) => {
    switch (status) {
      case 'Completed':
        return 'bg-[#ecfdf5] border-green-200 shadow-sm opacity-90 ring-1 ring-green-100'; 
      case 'Cancelled':
        return 'bg-[#fef2f2] border-red-200 opacity-60 grayscale-[0.5]'; 
      case 'NoShow':
        return 'bg-stone-100 border-stone-200 text-stone-500 opacity-70'; 
      case 'Scheduled':
      default:
        return 'bg-white border-cheer-yellow shadow-sm hover:shadow-md ring-1 ring-cheer-yellow/50'; 
    }
  };

  const getTimePeriodConfig = (time: string) => {
    const hour = parseInt(time.split(':')[0], 10);
    if (hour < 12) return { label: '上午', className: 'bg-orange-100 text-orange-700 border-orange-200' };
    if (hour < 17) return { label: '下午', className: 'bg-sky-100 text-sky-700 border-sky-200' };
    return { label: '晚上', className: 'bg-indigo-100 text-indigo-700 border-indigo-200' };
  };

  const StatusBadge = ({ status }: { status: string }) => {
    const map: Record<string, { label: string, color: string }> = {
      Scheduled: { label: '預約中', color: 'bg-blue-50 text-blue-600 border border-blue-100' },
      Completed: { label: '已完成', color: 'bg-green-50 text-green-600 border border-green-100' },
      Cancelled: { label: '取消/請假', color: 'bg-red-50 text-red-600 border border-red-100' },
      NoShow: { label: '未出席', color: 'bg-stone-100 text-stone-500 border border-stone-200' }
    };
    const conf = map[status] || { label: status, color: 'bg-gray-100' };
    return <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold whitespace-nowrap ${conf.color}`}>{conf.label}</span>;
  };

  // Hover Handler
  const handleMouseEnter = (e: React.MouseEvent, appt: Appointment) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setHoveredAppt({ appt, x: rect.right + 10, y: rect.top });
  };
  const handleMouseLeave = () => {
    setHoveredAppt(null);
  };

  // --- Logic for Mixed Layout (Grouping) ---
  const dailyItems = useMemo(() => {
    const daysAppointments = displayAppointments.filter(a => isSameDay(parseISO(a.date), currentDate));
    daysAppointments.sort((a, b) => a.time.localeCompare(b.time));

    const processedItems: ScheduleItem[] = [];
    const processedIds = new Set<string>();

    daysAppointments.forEach(appt => {
      if (processedIds.has(appt.id)) return;
      const treatment = treatments.find(t => t.id === appt.treatmentId);
      
      if (treatment?.isGroupTherapy) {
        const groupMembers = daysAppointments.filter(candidate => 
          candidate.time === appt.time &&
          candidate.therapistId === appt.therapistId &&
          candidate.treatmentId === appt.treatmentId &&
          !processedIds.has(candidate.id)
        );

        if (groupMembers.length > 0) {
          processedItems.push({
            type: 'group',
            time: appt.time,
            therapistId: appt.therapistId,
            treatmentId: appt.treatmentId,
            room: appt.room,
            appointments: groupMembers
          });
          groupMembers.forEach(m => processedIds.add(m.id));
        }
      } else {
        processedItems.push({ type: 'single', appointment: appt });
        processedIds.add(appt.id);
      }
    });
    return processedItems;
  }, [displayAppointments, currentDate, treatments]);

  // --- Views ---

  const DayView = () => (
    <div className="space-y-6 pb-20">
      {dailyItems.length === 0 && (
        <div className="text-center py-20 opacity-50 bg-stone-50 rounded-3xl border border-dashed border-stone-200">
          <CalendarIcon className="w-16 h-16 mx-auto mb-4 text-stone-300" />
          <p className="text-stone-400 text-lg font-bold">本日尚無預約</p>
          {canEdit && (
            <button 
               onClick={() => setIsAddModalOpen(true)}
               className="mt-4 text-cheer-orange hover:underline font-bold"
            >
               點擊新增第一筆
            </button>
          )}
        </div>
      )}
      {dailyItems.map((item, idx) => {
        if (item.type === 'single') {
          const appt = item.appointment;
          const therapist = getTherapist(appt.therapistId);
          const treatment = getTreatment(appt.treatmentId);
          const period = getTimePeriodConfig(appt.time);
          
          return (
            <div key={appt.id} className={`${getCardStyle(appt.status)} rounded-3xl p-5 border flex flex-col md:flex-row md:items-center justify-between transition-all gap-4 group relative overflow-hidden`}>
              {/* Status Indicator Stripe */}
              <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${appt.status === 'Completed' ? 'bg-green-400' : appt.status === 'Cancelled' ? 'bg-red-300' : 'bg-cheer-yellow'}`}></div>
              
              <div className="flex items-center space-x-6 pl-2">
                 {/* Time Block */}
                 <div className={`flex flex-col items-center justify-center w-16 h-16 rounded-2xl border ${period.className} shadow-sm shrink-0 bg-white`}>
                    <div className="text-xl font-black leading-none">{appt.time}</div>
                 </div>

                 <div>
                    <div className="flex items-center space-x-3">
                       <h3 className={`text-xl font-bold ${appt.status === 'Cancelled' ? 'text-stone-400 line-through' : 'text-stone-800'}`}>{appt.patientName}</h3>
                       <StatusBadge status={appt.status} />
                    </div>
                    <div className="text-sm text-stone-500 mt-1.5 flex items-center space-x-3 flex-wrap">
                       <span className="flex items-center font-bold bg-stone-50 px-2 py-0.5 rounded text-stone-600 border border-stone-100">
                           <div className="w-2 h-2 rounded-full mr-2" style={{backgroundColor: therapist?.color}}></div>
                           {therapist?.name}
                       </span>
                       <span className="text-stone-400">•</span>
                       <span className="font-medium text-stone-600">{treatment?.name}</span>
                       <span className="text-stone-400">•</span>
                       {appt.room && (
                          <span className="flex items-center text-stone-500 font-bold bg-white/50 px-2 py-0.5 rounded-md border border-stone-200">
                                <DoorOpen className="w-3 h-3 mr-1" /> {appt.room}
                          </span>
                       )}
                    </div>
                    {appt.notes && (
                        <div className="flex items-start mt-2 text-xs text-stone-400 bg-stone-50 p-1.5 rounded-lg border border-stone-100 max-w-md">
                            <Info className="w-3 h-3 mr-1 mt-0.5 shrink-0" /> {appt.notes}
                        </div>
                    )}
                 </div>
              </div>
              
              {/* Controls - Hidden for Therapists */}
              {canEdit ? (
                <div className="flex space-x-2 justify-end opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                    {appt.status === 'Scheduled' && (
                    <>
                        <button onClick={() => handleStatusChange(appt.id, 'Completed')} className="flex items-center px-3 py-2 bg-green-100 text-green-700 hover:bg-green-200 rounded-xl font-bold text-sm transition-colors" title="報到">
                            <CheckCircle className="w-4 h-4 mr-1" /> 報到
                        </button>
                        <button onClick={() => handleStatusChange(appt.id, 'Cancelled')} className="flex items-center px-3 py-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-xl font-bold text-sm transition-colors" title="請假">
                            <UserX className="w-4 h-4 mr-1" /> 請假
                        </button>
                    </>
                    )}
                    {(appt.status === 'Completed' || appt.status === 'Cancelled') && (
                    <button onClick={() => handleStatusChange(appt.id, 'Scheduled')} className="flex items-center px-3 py-2 bg-white border border-stone-200 text-stone-500 hover:bg-stone-50 rounded-xl font-bold text-sm transition-colors" title="重置">
                        <RotateCcw className="w-4 h-4 mr-1" /> 重置
                    </button>
                    )}
                    <button onClick={() => handleEditClick(appt)} className="p-2 text-stone-400 hover:text-blue-500 hover:bg-blue-50 rounded-xl transition-colors" title="編輯">
                        <Pencil className="w-5 h-5" />
                    </button>
                    <button onClick={() => handleDeleteAppointment(appt.id)} className="p-2 text-stone-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors" title="刪除">
                        <Trash2 className="w-5 h-5" />
                    </button>
                </div>
              ) : (
                  <div className="flex justify-end opacity-50">
                      <Lock className="w-5 h-5 text-stone-300" />
                  </div>
              )}
            </div>
          );
        } else {
          // Group Card
          const group = item as GroupedAppointmentBlock;
          const therapist = getTherapist(group.therapistId);
          const treatment = getTreatment(group.treatmentId);
          const period = getTimePeriodConfig(group.time);

          return (
            <div key={`${group.time}-${group.therapistId}`} className="bg-gradient-to-br from-white to-stone-50 rounded-3xl p-6 shadow-md border border-cheer-yellow/40 relative overflow-hidden group">
               <div className="absolute top-0 left-0 w-1.5 h-full bg-cheer-orange"></div>
               <div className="absolute top-0 right-0 p-4 opacity-5">
                  <Users className="w-32 h-32" />
               </div>
               
               <div className="relative z-10">
                 <div className="flex justify-between items-start mb-4 pl-2">
                    <div className="flex items-center space-x-4">
                      <div className={`px-4 py-2 rounded-xl shadow-sm border flex items-center space-x-2 bg-white ${period.className}`}>
                          <Clock className="w-4 h-4" />
                          <span className="font-bold text-lg">{group.time}</span>
                      </div>
                      <div>
                        <h3 className="font-bold text-xl text-stone-800 flex items-center">
                          {treatment?.name} <span className="ml-2 text-xs bg-stone-800 text-white px-2 py-0.5 rounded-full">團體</span>
                        </h3>
                        <div className="flex items-center space-x-2 mt-1">
                           <span className="flex items-center font-bold text-stone-600 bg-white px-2 py-0.5 rounded border border-stone-100 text-sm">
                               <div className="w-2 h-2 rounded-full mr-2" style={{backgroundColor: therapist?.color}}></div>
                               {therapist?.name}
                           </span>
                           <p className="text-stone-400 text-sm">• {group.appointments.length} 人</p>
                           {group.room && (
                              <span className="flex items-center text-xs font-bold bg-white border border-stone-200 px-2 py-0.5 rounded-md text-stone-600">
                                <DoorOpen className="w-3 h-3 mr-1" /> {group.room}
                              </span>
                           )}
                        </div>
                      </div>
                    </div>
                    
                    {canEdit && (
                        <button 
                        onClick={() => handleQuickAddGroup(group)}
                        className="bg-white text-stone-700 hover:bg-cheer-yellow transition-colors px-3 py-2 rounded-xl text-sm font-bold shadow-sm flex items-center border border-stone-200"
                        >
                        <Plus className="w-4 h-4 mr-1" /> 加入個案
                        </button>
                    )}
                 </div>

                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pl-2">
                    {group.appointments.map(appt => (
                      <div key={appt.id} className={`${getCardStyle(appt.status)} backdrop-blur rounded-2xl p-3 flex flex-col gap-2 border`}>
                        <div className="flex justify-between items-center">
                            <span className="font-semibold text-stone-700">{appt.patientName}</span>
                            <StatusBadge status={appt.status} />
                        </div>
                        <div className="flex justify-between items-center text-xs text-stone-500 font-bold -mt-1">
                             <div className="flex items-center"><DollarSign className="w-3 h-3 mr-0.5" />{appt.priceSnapshot}</div>
                             {appt.room && appt.room !== group.room && (
                                <span className="bg-white/60 px-1 rounded text-[10px] border border-stone-100">{appt.room}</span>
                             )}
                        </div>
                        {appt.notes && <div className="text-xs text-stone-400 italic bg-stone-50/50 p-1 rounded">{appt.notes}</div>}
                        
                        <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-stone-100/50">
                           {canEdit ? (
                               <>
                                {appt.status === 'Scheduled' && (
                                    <>
                                    <button onClick={() => handleStatusChange(appt.id, 'Completed')} className="p-1.5 text-green-600 hover:bg-green-100 rounded-lg" title="報到"><CheckCircle className="w-4 h-4" /></button>
                                    <button onClick={() => handleStatusChange(appt.id, 'Cancelled')} className="p-1.5 text-red-600 hover:bg-red-100 rounded-lg" title="請假"><UserX className="w-4 h-4" /></button>
                                    </>
                                )}
                                {(appt.status === 'Completed' || appt.status === 'Cancelled') && (
                                    <button onClick={() => handleStatusChange(appt.id, 'Scheduled')} className="p-1.5 text-stone-400 hover:bg-stone-100 rounded-lg" title="重置"><RotateCcw className="w-4 h-4" /></button>
                                )}
                                <button onClick={() => handleEditClick(appt)} className="p-1.5 text-blue-400 hover:bg-blue-50 rounded-lg" title="編輯"><Pencil className="w-4 h-4" /></button>
                                <button onClick={() => handleDeleteAppointment(appt.id)} className="p-1.5 text-stone-300 hover:bg-red-50 hover:text-red-500 rounded-lg" title="刪除"><Trash2 className="w-4 h-4" /></button>
                               </>
                           ) : <Lock className="w-4 h-4 text-stone-300" />}
                        </div>
                      </div>
                    ))}
                 </div>
               </div>
            </div>
          );
        }
      })}
    </div>
  );

  const WeekDetailedView = () => {
    const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 });
    const weekDays = eachDayOfInterval({ start: weekStart, end: weekEnd });

    return (
      <div className="overflow-x-auto pb-6">
        <div className="min-w-[800px] grid grid-cols-7 gap-3">
          {weekDays.map(day => {
            const dayStr = format(day, 'yyyy-MM-dd');
            const isTodayDate = isToday(day);
            const dayAppts = displayAppointments
               .filter(a => a.date === dayStr)
               .sort((a, b) => a.time.localeCompare(b.time));
            
            return (
              <div key={dayStr} className="flex flex-col gap-3">
                 <div 
                    onClick={() => { setCurrentDate(day); setViewMode('day'); }}
                    className={`p-3 rounded-2xl text-center border cursor-pointer hover:shadow-sm transition-all ${isTodayDate ? 'bg-cheer-yellow text-stone-900 border-cheer-orange/30 shadow' : 'bg-white text-stone-500 border-stone-200'}`}
                 >
                    <div className="text-xs font-bold uppercase mb-1">{format(day, 'EEE', { locale: zhTW })}</div>
                    <div className="text-2xl font-black">{format(day, 'd')}</div>
                 </div>

                 <div className="space-y-2">
                    {dayAppts.length === 0 && (
                        <div className="h-20 rounded-2xl border-2 border-dashed border-stone-100 flex items-center justify-center">
                            <span className="text-stone-300 text-xs font-bold">無預約</span>
                        </div>
                    )}
                    {dayAppts.map(appt => {
                        const therapist = getTherapist(appt.therapistId);
                        const treatment = getTreatment(appt.treatmentId);
                        return (
                            <div 
                                key={appt.id}
                                onClick={() => handleEditClick(appt)}
                                onMouseEnter={(e) => handleMouseEnter(e, appt)}
                                onMouseLeave={handleMouseLeave}
                                className={`p-3 rounded-2xl border cursor-pointer hover:shadow-md transition-all relative group bg-white ${getCardStyle(appt.status)}`}
                            >
                                <div className="flex justify-between items-start mb-2">
                                    <span className="font-bold text-stone-500 text-xs bg-stone-100 px-1.5 py-0.5 rounded-md">{appt.time}</span>
                                    {therapist && <div className="w-2 h-2 rounded-full" style={{ backgroundColor: therapist.color }} />}
                                </div>
                                <div className="font-bold text-stone-800 text-sm truncate mb-1">{appt.patientName}</div>
                                <div className="text-[10px] text-stone-400 truncate">{treatment?.name}</div>
                            </div>
                        );
                    })}
                 </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const MonthView = () => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const startDate = startOfWeek(monthStart, { weekStartsOn: 0 }); 
    const endDate = endOfWeek(monthEnd, { weekStartsOn: 0 });
    
    const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });
    const weekDays = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

    return (
      <div className="bg-white rounded-3xl shadow-xl shadow-stone-200/50 border border-stone-100 overflow-hidden">
        <div className="grid grid-cols-7 border-b border-stone-200 bg-stone-50">
          {weekDays.map((day, idx) => (
             <div key={day} className={`py-3 text-center text-xs font-bold tracking-wider uppercase ${idx === 0 ? 'text-red-400' : idx === 6 ? 'text-blue-400' : 'text-stone-500'}`}>
               {day}
             </div>
          ))}
        </div>
        <div className="grid grid-cols-7 auto-rows-fr bg-stone-200 gap-px border-b border-stone-200">
          {calendarDays.map((day, idx) => {
             const dayStr = format(day, 'yyyy-MM-dd');
             const dayAppts = displayAppointments.filter(a => a.date === dayStr);
             const isCurrentMonth = isSameMonth(day, monthStart);
             const isSat = isSaturday(day);
             const isSun = isSunday(day);
             const isTodayDate = isToday(day);
             
             return (
               <div 
                  key={dayStr} 
                  onClick={() => { setCurrentDate(day); setViewMode('day'); }}
                  className={`
                    min-h-[120px] p-2 cursor-pointer transition-all relative flex flex-col gap-1
                    ${isCurrentMonth ? 'bg-white hover:bg-stone-50' : 'bg-stone-50/60 hover:bg-stone-100 text-stone-300'}
                    ${isTodayDate ? 'ring-2 ring-inset ring-cheer-yellow z-10' : ''}
                  `}
               >
                  <div className="flex justify-between items-center mb-1">
                    <span className={`
                        text-sm font-bold w-7 h-7 flex items-center justify-center rounded-full
                        ${isTodayDate ? 'bg-cheer-yellow text-stone-900 shadow-md' : ''}
                        ${!isCurrentMonth ? 'text-stone-300' : isSat ? 'text-blue-500' : isSun ? 'text-red-500' : 'text-stone-600'}
                    `}>
                        {format(day, 'd')}
                    </span>
                    {dayAppts.length > 0 && (
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${isCurrentMonth ? 'bg-stone-100 text-stone-600' : 'bg-stone-100/50 text-stone-300'}`}>
                            {dayAppts.length}
                        </span>
                    )}
                  </div>
                  
                  <div className="flex flex-col gap-1 overflow-y-auto max-h-[80px] scrollbar-none">
                    {dayAppts.slice(0, 5).map((appt) => {
                        const therapist = getTherapist(appt.therapistId);
                        return (
                            <div 
                                key={appt.id} 
                                onMouseEnter={(e) => handleMouseEnter(e, appt)}
                                onMouseLeave={handleMouseLeave}
                                className="flex items-center space-x-1.5 px-1 py-0.5 rounded hover:bg-black/5 transition-colors relative group"
                            >
                                <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: therapist?.color || '#ccc' }}></div>
                                <span className={`text-[10px] font-medium truncate leading-tight ${!isCurrentMonth ? 'text-stone-300' : 'text-stone-600'}`}>
                                    {appt.patientName}
                                </span>
                            </div>
                        )
                    })}
                    {dayAppts.length > 5 && (
                        <span className="text-[10px] text-stone-400 pl-2">+ {dayAppts.length - 5} 更多</span>
                    )}
                  </div>
               </div>
             )
          })}
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* Floating Hover Card */}
      {hoveredAppt && (
        <div 
            className="fixed z-50 bg-white p-4 rounded-2xl shadow-2xl border border-stone-100 w-64 animate-in zoom-in-95 duration-200 pointer-events-none"
            style={{ 
                left: Math.min(window.innerWidth - 270, hoveredAppt.x), 
                top: Math.min(window.innerHeight - 200, hoveredAppt.y) 
            }}
        >
            <div className="flex justify-between items-start mb-2">
                <span className="font-black text-lg text-stone-800">{hoveredAppt.appt.patientName}</span>
                <StatusBadge status={hoveredAppt.appt.status} />
            </div>
            <div className="space-y-1.5">
                <div className="flex items-center text-sm font-bold text-cheer-orange bg-orange-50 p-1.5 rounded-lg">
                    <Clock className="w-4 h-4 mr-2" />
                    {hoveredAppt.appt.time}
                </div>
                <div className="flex items-center text-sm text-stone-600">
                    <Users className="w-4 h-4 mr-2 text-stone-400" />
                    {getTherapist(hoveredAppt.appt.therapistId)?.name}
                </div>
                <div className="flex items-center text-sm text-stone-600">
                    <List className="w-4 h-4 mr-2 text-stone-400" />
                    {getTreatment(hoveredAppt.appt.treatmentId)?.name}
                </div>
                {hoveredAppt.appt.room && (
                    <div className="flex items-center text-sm text-stone-600">
                        <DoorOpen className="w-4 h-4 mr-2 text-stone-400" />
                        {hoveredAppt.appt.room}
                    </div>
                )}
                {hoveredAppt.appt.notes && (
                    <div className="text-xs text-stone-500 italic mt-2 border-t pt-2 border-stone-100">
                        "{hoveredAppt.appt.notes}"
                    </div>
                )}
            </div>
        </div>
      )}

      {/* Header Controls */}
      <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
        <div className="flex items-center space-x-4 bg-white p-2 rounded-2xl shadow-sm border border-stone-100">
          <button onClick={() => setCurrentDate(addDays(currentDate, viewMode === 'month' ? -30 : viewMode === 'week' ? -7 : -1))} className="p-2 hover:bg-stone-100 rounded-xl"><ChevronLeft className="w-5 h-5" /></button>
          <div className="text-lg font-bold w-40 text-center text-stone-700">
             {format(currentDate, viewMode === 'day' ? 'MMM do (eee)' : 'MMMM yyyy', { locale: zhTW })}
          </div>
          <button onClick={() => setCurrentDate(addDays(currentDate, viewMode === 'month' ? 30 : viewMode === 'week' ? 7 : 1))} className="p-2 hover:bg-stone-100 rounded-xl"><ChevronRight className="w-5 h-5" /></button>
          <button onClick={() => setCurrentDate(new Date())} className="text-xs font-bold bg-cheer-yellow/20 text-stone-700 px-3 py-1 rounded-lg hover:bg-cheer-yellow/40 transition">今日</button>
        </div>

        <div className="flex items-center space-x-4 w-full md:w-auto">
          {/* View Mode Switcher */}
          <div className="flex bg-stone-100 p-1 rounded-xl">
             <button onClick={() => setViewMode('day')} className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'day' ? 'bg-white shadow-sm text-stone-800' : 'text-stone-500'}`}>日</button>
             <button onClick={() => setViewMode('week')} className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'week' ? 'bg-white shadow-sm text-stone-800' : 'text-stone-500'}`}>週</button>
             <button onClick={() => setViewMode('month')} className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'month' ? 'bg-white shadow-sm text-stone-800' : 'text-stone-500'}`}>月</button>
          </div>
          
          {/* Filter */}
          <div className="relative">
              <select 
                value={filterTherapistId} 
                onChange={(e) => setFilterTherapistId(e.target.value)}
                className="appearance-none bg-white border border-stone-200 text-stone-700 py-2 pl-4 pr-10 rounded-xl font-bold focus:outline-none focus:ring-2 focus:ring-cheer-yellow/50"
              >
                <option value="all">所有治療師</option>
                {therapists.map(t => (
                  <option key={t.id} value={t.id}>{t.name} ({getCategoryLabel(t.category)})</option>
                ))}
              </select>
              <Filter className="absolute right-3 top-2.5 w-4 h-4 text-stone-400 pointer-events-none" />
           </div>

           {/* Add Button */}
           {canEdit && (
             <button onClick={() => setIsAddModalOpen(true)} className="bg-stone-800 text-white p-2 rounded-xl hover:bg-stone-900 shadow-lg shadow-stone-500/20 transition-transform active:scale-95">
               <Plus className="w-6 h-6" />
             </button>
           )}
        </div>
      </div>

      <div className="animate-in fade-in duration-500">
        {viewMode === 'day' && <DayView />}
        {viewMode === 'week' && <WeekDetailedView />}
        {viewMode === 'month' && <MonthView />}
      </div>

      {/* Add Modal */}
      <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="新增預約">
         <div className="space-y-4">
            <div>
               <label className="text-xs font-bold text-stone-400 uppercase">個案姓名</label>
               <input 
                 className="w-full bg-stone-50 border-b border-stone-300 p-2 font-bold text-stone-800 focus:border-cheer-orange outline-none" 
                 value={newAppt.patientName}
                 onChange={e => setNewAppt({...newAppt, patientName: e.target.value})}
                 placeholder="輸入姓名"
               />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
               <div>
                  <label className="text-xs font-bold text-stone-400 uppercase">治療師</label>
                  <select 
                    className="w-full bg-stone-50 border-b border-stone-300 p-2 font-bold text-stone-800 outline-none"
                    value={newAppt.therapistId}
                    onChange={e => {
                        const t = therapists.find(th => th.id === e.target.value);
                        setNewAppt({
                            ...newAppt, 
                            therapistId: e.target.value, 
                            treatmentId: '', 
                            room: t?.category === 'rTMS' ? 'rTMS室' : '3-1'
                        });
                    }}
                  >
                     <option value="">選擇治療師</option>
                     {therapists.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
               </div>
               <div>
                  <label className="text-xs font-bold text-stone-400 uppercase">療程項目</label>
                  <select 
                     className="w-full bg-stone-50 border-b border-stone-300 p-2 font-bold text-stone-800 outline-none"
                     value={newAppt.treatmentId}
                     onChange={e => setNewAppt({...newAppt, treatmentId: e.target.value})}
                     disabled={!newAppt.therapistId}
                  >
                     <option value="">選擇項目</option>
                     {filteredTreatments.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
               </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-bold text-stone-400 uppercase">日期</label>
                  <input type="date" className="w-full bg-stone-50 border-b border-stone-300 p-2 font-bold outline-none" value={newAppt.date} onChange={e => setNewAppt({...newAppt, date: e.target.value})} />
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-400 uppercase">時間</label>
                  <input type="time" className="w-full bg-stone-50 border-b border-stone-300 p-2 font-bold outline-none" value={newAppt.time} onChange={e => setNewAppt({...newAppt, time: e.target.value})} />
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-400 uppercase">診間</label>
                  <select className="w-full bg-stone-50 border-b border-stone-300 p-2 font-bold outline-none" value={newAppt.room} onChange={e => setNewAppt({...newAppt, room: e.target.value})}>
                     {CLINIC_ROOMS.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
            </div>

            {isOtherTreatment && (
                <div className="grid grid-cols-2 gap-4 bg-yellow-50 p-3 rounded-xl border border-yellow-100">
                    <div>
                        <label className="text-xs font-bold text-yellow-600 uppercase">自訂實收 ($)</label>
                        <input type="number" className="w-full bg-white border border-yellow-200 rounded p-1" value={newAppt.customPrice} onChange={e => setNewAppt({...newAppt, customPrice: parseInt(e.target.value) || 0})} />
                    </div>
                    <div>
                        <label className="text-xs font-bold text-yellow-600 uppercase">自訂薪資 ($)</label>
                        <input type="number" className="w-full bg-white border border-yellow-200 rounded p-1" value={newAppt.customWage} onChange={e => setNewAppt({...newAppt, customWage: parseInt(e.target.value) || 0})} />
                    </div>
                </div>
            )}

            <div>
               <label className="text-xs font-bold text-stone-400 uppercase">備註事項</label>
               <textarea 
                 className="w-full bg-stone-50 border-b border-stone-300 p-2 text-sm outline-none resize-none h-20"
                 value={newAppt.notes}
                 onChange={e => setNewAppt({...newAppt, notes: e.target.value})}
               ></textarea>
            </div>

            <button onClick={() => handleSaveAppointment()} className="w-full bg-stone-800 text-white py-3 rounded-xl font-bold hover:bg-stone-900 transition-colors">
                確認新增
            </button>
         </div>
      </Modal>

      {/* Edit Modal */}
      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="編輯預約">
         {editingAppt && (
             <div className="space-y-4">
                 <div>
                    <label className="text-xs font-bold text-stone-400 uppercase">個案姓名</label>
                    <input 
                        className="w-full bg-stone-50 border-b border-stone-300 p-2 font-bold text-stone-800 outline-none" 
                        value={editingAppt.patientName}
                        onChange={e => setEditingAppt({...editingAppt, patientName: e.target.value})}
                    />
                 </div>
                 
                 <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="text-xs font-bold text-stone-400 uppercase">治療師</label>
                        <select 
                            className="w-full bg-stone-50 border-b border-stone-300 p-2 font-bold text-stone-800 outline-none"
                            value={editingAppt.therapistId}
                            onChange={e => setEditingAppt({...editingAppt, therapistId: e.target.value})}
                        >
                            {therapists.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="text-xs font-bold text-stone-400 uppercase">療程項目</label>
                        <select 
                            className="w-full bg-stone-50 border-b border-stone-300 p-2 font-bold text-stone-800 outline-none"
                            value={editingAppt.treatmentId}
                            onChange={e => setEditingAppt({...editingAppt, treatmentId: e.target.value})}
                        >
                             {editingTreatments.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                    </div>
                 </div>

                 <div className="grid grid-cols-3 gap-4">
                    <div>
                        <label className="text-xs font-bold text-stone-400 uppercase">日期</label>
                        <input type="date" className="w-full bg-stone-50 border-b border-stone-300 p-2 font-bold outline-none" value={editingAppt.date} onChange={e => setEditingAppt({...editingAppt, date: e.target.value})} />
                    </div>
                    <div>
                        <label className="text-xs font-bold text-stone-400 uppercase">時間</label>
                        <input type="time" className="w-full bg-stone-50 border-b border-stone-300 p-2 font-bold outline-none" value={editingAppt.time} onChange={e => setEditingAppt({...editingAppt, time: e.target.value})} />
                    </div>
                    <div>
                        <label className="text-xs font-bold text-stone-400 uppercase">診間</label>
                        <select className="w-full bg-stone-50 border-b border-stone-300 p-2 font-bold outline-none" value={editingAppt.room || '3-1'} onChange={e => setEditingAppt({...editingAppt, room: e.target.value})}>
                            {CLINIC_ROOMS.map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                    </div>
                 </div>

                 {isEditingOtherTreatment && (
                    <div className="grid grid-cols-2 gap-4 bg-yellow-50 p-3 rounded-xl border border-yellow-100">
                        <div>
                            <label className="text-xs font-bold text-yellow-600 uppercase">自訂實收 ($)</label>
                            <input type="number" className="w-full bg-white border border-yellow-200 rounded p-1" value={editingAppt.priceSnapshot} onChange={e => setEditingAppt({...editingAppt, priceSnapshot: parseInt(e.target.value) || 0})} />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-yellow-600 uppercase">自訂薪資 ($)</label>
                            <input type="number" className="w-full bg-white border border-yellow-200 rounded p-1" value={editingAppt.wageSnapshot} onChange={e => setEditingAppt({...editingAppt, wageSnapshot: parseInt(e.target.value) || 0})} />
                        </div>
                    </div>
                 )}

                 <div>
                    <label className="text-xs font-bold text-stone-400 uppercase">備註事項</label>
                    <textarea 
                        className="w-full bg-stone-50 border-b border-stone-300 p-2 text-sm outline-none resize-none h-20"
                        value={editingAppt.notes || ''}
                        onChange={e => setEditingAppt({...editingAppt, notes: e.target.value})}
                    ></textarea>
                 </div>

                 <div className="flex gap-4 pt-2">
                    <button 
                        onClick={() => {
                            if (handleDeleteAppointment(editingAppt.id)) {
                                setIsEditModalOpen(false);
                                setEditingAppt(null);
                            }
                        }} 
                        className="flex-1 bg-red-50 text-red-500 py-3 rounded-xl font-bold hover:bg-red-100 transition-colors flex items-center justify-center border border-red-100"
                    >
                        <Trash2 className="w-5 h-5 mr-2" />
                        刪除
                    </button>
                    <button 
                        onClick={() => handleEditSave()} 
                        className="flex-[2] bg-stone-800 text-white py-3 rounded-xl font-bold hover:bg-stone-900 transition-colors flex items-center justify-center shadow-lg shadow-stone-500/20"
                    >
                        <Save className="w-5 h-5 mr-2" />
                        儲存變更
                    </button>
                 </div>
             </div>
         )}
      </Modal>

      {/* Conflict Resolution Modal */}
      {conflictData && (
        <Modal isOpen={true} onClose={conflictData.onCancel} title="⚠️ 預約衝突">
            <div className="space-y-4">
                <div className="bg-red-50 p-4 rounded-xl border border-red-100 flex items-start">
                    <AlertTriangle className="w-6 h-6 text-red-500 mr-3 shrink-0" />
                    <div>
                        <h4 className="font-bold text-red-700 mb-1">時段無法安排</h4>
                        <p className="text-red-600 text-sm">{conflictData.message}</p>
                    </div>
                </div>
                
                {conflictData.existingAppt && (
                    <div className="bg-white p-4 rounded-xl border border-stone-200 opacity-70">
                        <div className="text-xs font-bold text-stone-400 uppercase mb-2">衝突的預約</div>
                        <div className="font-bold text-stone-700">{conflictData.existingAppt.patientName}</div>
                        <div className="text-sm text-stone-500">
                            {conflictData.existingAppt.time} - {getTherapist(conflictData.existingAppt.therapistId)?.name}
                        </div>
                    </div>
                )}

                <div className="flex gap-3 mt-4">
                    <button onClick={conflictData.onCancel} className="flex-1 py-3 bg-stone-100 text-stone-600 font-bold rounded-xl hover:bg-stone-200">
                        取消
                    </button>
                    <button onClick={conflictData.onForce} className="flex-1 py-3 bg-red-500 text-white font-bold rounded-xl hover:bg-red-600 shadow-lg shadow-red-200">
                        強制排入
                    </button>
                </div>
            </div>
        </Modal>
      )}
    </div>
  );
};
