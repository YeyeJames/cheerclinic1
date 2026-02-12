
import React, { useState } from 'react';
import { User, Account } from '../types';
import { Lock, ArrowRight, AlertCircle, User as UserIcon } from 'lucide-react';

interface LoginViewProps {
  onLogin: (user: User) => void;
  accounts: Account[];
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin, accounts }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // 1. Super Admin Hardcoded Check
    if (username === 'chin' && password === 'akv2600') {
      onLogin({
        username: 'chin',
        name: 'Dr. Chin (Admin)',
        role: 'Admin'
      });
      return;
    }

    // 2. Check against stored accounts
    const account = accounts.find(acc => acc.username === username);
    if (account && account.password === password) {
      onLogin({
        username: account.username,
        name: account.name,
        role: account.role,
        linkedTherapistId: account.linkedTherapistId
      });
      return;
    }

    setError('帳號或密碼錯誤');
  };

  return (
    <div className="min-h-screen bg-[#fdfaf6] flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl p-8 md:p-12 relative overflow-hidden border border-white/50">
        
        {/* Decorative Circle */}
        <div className="absolute top-[-50px] right-[-50px] w-40 h-40 bg-cheer-yellow rounded-full blur-3xl opacity-50"></div>
        <div className="absolute bottom-[-20px] left-[-20px] w-32 h-32 bg-cheer-orange rounded-full blur-3xl opacity-30"></div>

        <div className="relative z-10 text-center mb-10">
           <div className="w-16 h-16 bg-gradient-to-br from-cheer-yellow to-cheer-orange rounded-2xl mx-auto mb-4 shadow-lg shadow-cheer-orange/30 flex items-center justify-center text-2xl animate-in zoom-in duration-500">
             ☀️
           </div>
           <h1 className="text-3xl font-extrabold text-stone-800 tracking-tight">佳樂診所</h1>
           <p className="text-stone-400 mt-2 font-medium">排程管理與薪資系統</p>
        </div>

        <form onSubmit={handleSubmit} className="relative z-10 space-y-6">
          <div className="space-y-1">
             <label className="text-xs font-bold text-stone-400 ml-4 uppercase tracking-wider">帳號</label>
             <div className="relative">
                <input 
                    type="text" 
                    value={username} 
                    onChange={e => { setUsername(e.target.value); setError(''); }}
                    className="w-full bg-stone-50 border-transparent focus:bg-white focus:border-cheer-orange focus:ring-4 focus:ring-cheer-yellow/20 rounded-2xl px-6 py-4 outline-none font-bold text-stone-700 transition-all shadow-inner pl-12"
                    placeholder="輸入帳號"
                />
                <UserIcon className="absolute left-4 top-4 text-stone-300 w-5 h-5" />
             </div>
          </div>
          <div className="space-y-1">
             <label className="text-xs font-bold text-stone-400 ml-4 uppercase tracking-wider">密碼</label>
             <div className="relative">
                <input 
                    type="password" 
                    value={password} 
                    onChange={e => { setPassword(e.target.value); setError(''); }}
                    className="w-full bg-stone-50 border-transparent focus:bg-white focus:border-cheer-orange focus:ring-4 focus:ring-cheer-yellow/20 rounded-2xl px-6 py-4 outline-none font-bold text-stone-700 transition-all shadow-inner pl-12"
                    placeholder="輸入密碼"
                />
                <Lock className="absolute left-4 top-4 text-stone-300 w-5 h-5" />
             </div>
          </div>

          {error && (
            <div className="flex items-center text-red-500 text-sm font-bold bg-red-50 p-3 rounded-xl animate-in fade-in slide-in-from-top-2">
              <AlertCircle className="w-4 h-4 mr-2" />
              {error}
            </div>
          )}

          <button 
            type="submit" 
            className="w-full bg-stone-800 hover:bg-stone-900 text-white font-bold py-4 rounded-2xl shadow-xl shadow-stone-500/20 flex items-center justify-center group transition-all transform hover:scale-[1.02]"
          >
            <span>登入系統</span>
            <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </button>
        </form>

        <div className="mt-8 text-center">
          <p className="text-xs text-stone-300 font-semibold">內部專用系統 • Cheer Clinic © 2024</p>
        </div>
      </div>
    </div>
  );
};
