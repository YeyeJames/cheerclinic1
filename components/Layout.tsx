import React, { useState } from 'react';
import { Calendar, Users, BarChart3, Settings, LogOut, Menu, Cloud, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import { User } from '../types';
import { SyncStatus } from '../services/cloudService';

interface LayoutProps {
  children: React.ReactNode;
  user: User;
  onLogout: () => void;
  currentView: string;
  onNavigate: (view: string) => void;
  syncStatus: SyncStatus;
  onManualSync: () => void;
  lastSyncTime: Date | null;
}

export const Layout: React.FC<LayoutProps> = ({ 
  children, user, onLogout, currentView, onNavigate, 
  syncStatus, onManualSync, lastSyncTime 
}) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const NavItem = ({ view, icon: Icon, label }: { view: string; icon: any; label: string }) => (
    <button
      onClick={() => {
        onNavigate(view);
        setIsMobileMenuOpen(false);
      }}
      className={`w-full flex items-center space-x-3 px-6 py-4 rounded-2xl transition-all duration-300 group
        ${currentView === view 
          ? 'bg-gradient-to-r from-cheer-yellow to-cheer-orange text-stone-800 shadow-lg shadow-cheer-orange/30 font-bold' 
          : 'text-stone-500 hover:bg-stone-100'}`}
    >
      <Icon className={`w-6 h-6 ${currentView === view ? 'text-stone-800' : 'text-stone-400 group-hover:text-stone-600'}`} />
      <span className="text-lg tracking-wide">{label}</span>
    </button>
  );

  // Sync Status Component
  const SyncIndicator = () => {
    let icon = <Cloud className="w-5 h-5 text-stone-400" />;
    let text = '雲端備份';
    let colorClass = 'bg-white border-stone-200 text-stone-500';

    if (syncStatus === 'syncing') {
      icon = <RefreshCw className="w-5 h-5 text-blue-500 animate-spin" />;
      text = '同步中...';
      colorClass = 'bg-blue-50 border-blue-100 text-blue-600';
    } else if (syncStatus === 'success') {
      icon = <CheckCircle2 className="w-5 h-5 text-green-500" />;
      text = lastSyncTime ? `已備份 ${lastSyncTime.getHours().toString().padStart(2,'0')}:${lastSyncTime.getMinutes().toString().padStart(2,'0')}` : '已備份';
      colorClass = 'bg-green-50 border-green-100 text-green-700';
    } else if (syncStatus === 'error') {
      icon = <AlertCircle className="w-5 h-5 text-red-500" />;
      text = '備份失敗';
      colorClass = 'bg-red-50 border-red-100 text-red-600';
    }

    return (
        <button 
            onClick={onManualSync}
            disabled={syncStatus === 'syncing'}
            className={`flex items-center space-x-2 px-3 py-2 rounded-xl border shadow-sm transition-all text-sm font-bold ${colorClass} hover:opacity-80`}
            title="點擊立即手動備份"
        >
            {icon}
            <span className="hidden md:inline">{text}</span>
        </button>
    );
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#fdfaf6] no-print">
      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between p-4 bg-white/80 backdrop-blur-md sticky top-0 z-30 shadow-sm">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-cheer-yellow to-cheer-orange"></div>
          <span className="font-bold text-xl text-stone-700">佳樂診所</span>
        </div>
        <div className="flex items-center space-x-2">
            <SyncIndicator />
            <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="p-2 text-stone-600">
            <Menu />
            </button>
        </div>
      </div>

      {/* Sidebar Navigation */}
      <aside className={`
        fixed inset-y-0 left-0 z-40 w-72 bg-white/80 backdrop-blur-xl border-r border-stone-100 transform transition-transform duration-300 ease-in-out md:translate-x-0 md:static md:h-screen
        ${isMobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}
      `}>
        <div className="p-8 hidden md:flex items-center space-x-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cheer-yellow to-cheer-orange shadow-lg shadow-cheer-orange/20 flex items-center justify-center">
             <span className="text-xl">☀️</span>
          </div>
          <div>
            <h1 className="font-bold text-2xl text-stone-800 leading-none">Cheer</h1>
            <span className="text-xs text-stone-400 font-semibold tracking-wider uppercase">佳樂診所管理系統</span>
          </div>
        </div>

        <nav className="px-4 space-y-2">
          <NavItem view="schedule" icon={Calendar} label="預約排程" />
          {user.role === 'Admin' && (
            <>
              <NavItem view="reports" icon={BarChart3} label="報表與薪資" />
              <NavItem view="settings" icon={Settings} label="系統設定" />
            </>
          )}
        </nav>

        <div className="absolute bottom-8 left-0 w-full px-4">
          <div className="bg-stone-50 rounded-2xl p-4 flex flex-col gap-4 border border-stone-100">
            <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-full bg-stone-200 flex items-center justify-center text-stone-500">
                    <Users size={20} />
                </div>
                <div>
                    <p className="font-bold text-stone-700 text-sm">{user.username}</p>
                    <p className="text-xs text-stone-400">{user.role === 'Admin' ? '管理員' : '一般職員'}</p>
                </div>
                </div>
                <button onClick={onLogout} className="text-stone-400 hover:text-red-500 transition-colors" title="登出">
                <LogOut size={20} />
                </button>
            </div>
            {/* Desktop Cloud Status */}
            <div className="hidden md:flex justify-center border-t border-stone-200 pt-3">
                 <SyncIndicator />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-x-hidden overflow-y-auto relative h-[calc(100vh-64px)] md:h-screen">
        <div className="container mx-auto px-4 py-8 md:px-8 max-w-7xl">
          {children}
        </div>
      </main>

      {/* Mobile Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-stone-900/20 backdrop-blur-sm z-30 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}
    </div>
  );
};