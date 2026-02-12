import React, { useState, useMemo } from 'react';
import { Appointment, Therapist, Treatment } from '../types';
import { format, startOfMonth, endOfMonth, parseISO, isWithinInterval } from 'date-fns';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend } from 'recharts';
import { Printer, Download } from 'lucide-react';

interface ReportsViewProps {
  appointments: Appointment[];
  therapists: Therapist[];
  treatments: Treatment[];
}

export const ReportsView: React.FC<ReportsViewProps> = ({ appointments, therapists, treatments }) => {
  const [reportMonth, setReportMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [activeTab, setActiveTab] = useState<'dashboard' | 'payroll'>('dashboard');

  const filteredAppointments = useMemo(() => {
    const start = startOfMonth(parseISO(`${reportMonth}-01`));
    const end = endOfMonth(parseISO(`${reportMonth}-01`));
    return appointments.filter(a => {
        const d = parseISO(a.date);
        return isWithinInterval(d, { start, end }) && a.status === 'Completed';
    });
  }, [appointments, reportMonth]);

  const stats = useMemo(() => {
    const totalRevenue = filteredAppointments.reduce((sum, a) => sum + (a.priceSnapshot || 0), 0);
    const totalWage = filteredAppointments.reduce((sum, a) => sum + (a.wageSnapshot || 0), 0);
    const count = filteredAppointments.length;
    
    // Category Stats
    const catData: Record<string, number> = {};
    filteredAppointments.forEach(a => {
        const t = treatments.find(tr => tr.id === a.treatmentId);
        if (t) {
            catData[t.category] = (catData[t.category] || 0) + 1;
        }
    });
    const pieData = Object.keys(catData).map(k => ({ name: k, value: catData[k] }));

    // Therapist Performance
    const therData: Record<string, number> = {};
    filteredAppointments.forEach(a => {
        const t = therapists.find(th => th.id === a.therapistId);
        if (t) {
            therData[t.name] = (therData[t.name] || 0) + (a.priceSnapshot || 0);
        }
    });
    const barData = Object.keys(therData).map(k => ({ name: k, revenue: therData[k] }));

    return { totalRevenue, totalWage, count, pieData, barData };
  }, [filteredAppointments, therapists, treatments]);

  const payrollData = useMemo(() => {
    const data: Record<string, { therapist: Therapist, appointments: Appointment[], totalWage: number }> = {};
    
    therapists.forEach(t => {
        const apps = filteredAppointments.filter(a => a.therapistId === t.id);
        if (apps.length > 0) {
            const wage = apps.reduce((sum, a) => sum + (a.wageSnapshot || 0), 0);
            data[t.id] = { therapist: t, appointments: apps, totalWage: wage };
        }
    });
    return Object.values(data);
  }, [therapists, filteredAppointments]);

  const COLORS = ['#f9e076', '#ffb85f', '#60a5fa', '#34d399'];

  const exportCSV = () => {
    const headers = ['日期', '時間', '個案姓名', '治療師', '項目', '實收', '薪資'];
    const rows = filteredAppointments.map(a => {
        const t = therapists.find(th => th.id === a.therapistId);
        const tr = treatments.find(tr => tr.id === a.treatmentId);
        return [a.date, a.time, a.patientName, t?.name, tr?.name, a.priceSnapshot, a.wageSnapshot];
    });
    
    let csvContent = "\uFEFF" + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cheer_report_${reportMonth}.csv`;
    link.click();
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6 no-print">
        <div className="flex space-x-4 items-center">
            <input 
                type="month" 
                value={reportMonth} 
                onChange={(e) => setReportMonth(e.target.value)}
                className="bg-white border border-stone-200 rounded-xl px-4 py-2 font-bold text-stone-700"
            />
            <div className="flex bg-stone-100 p-1 rounded-xl">
                 <button onClick={() => setActiveTab('dashboard')} className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'dashboard' ? 'bg-white shadow-sm text-stone-800' : 'text-stone-500'}`}>數據儀表板</button>
                 <button onClick={() => setActiveTab('payroll')} className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'payroll' ? 'bg-white shadow-sm text-stone-800' : 'text-stone-500'}`}>薪資單</button>
            </div>
        </div>
        <div className="flex space-x-2">
            <button onClick={exportCSV} className="flex items-center px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl font-bold">
                <Download className="w-4 h-4 mr-2" /> 匯出 CSV
            </button>
            {activeTab === 'payroll' && (
                <button onClick={handlePrint} className="flex items-center px-4 py-2 bg-stone-800 hover:bg-stone-900 text-white rounded-xl font-bold">
                    <Printer className="w-4 h-4 mr-2" /> 列印
                </button>
            )}
        </div>
      </div>

      {activeTab === 'dashboard' && (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-stone-100">
                    <h3 className="text-stone-400 font-bold uppercase text-xs tracking-wider">總營收</h3>
                    <p className="text-4xl font-extrabold text-stone-800 mt-2">${stats.totalRevenue.toLocaleString()}</p>
                </div>
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-stone-100">
                    <h3 className="text-stone-400 font-bold uppercase text-xs tracking-wider">總人次</h3>
                    <p className="text-4xl font-extrabold text-cheer-orange mt-2">{stats.count}</p>
                </div>
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-stone-100">
                    <h3 className="text-stone-400 font-bold uppercase text-xs tracking-wider">預估薪資支出</h3>
                    <p className="text-4xl font-extrabold text-stone-600 mt-2">${stats.totalWage.toLocaleString()}</p>
                </div>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-96">
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-stone-100 flex flex-col">
                    <h3 className="font-bold text-stone-700 mb-4">各類別佔比</h3>
                    <div className="flex-1">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie data={stats.pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                                    {stats.pieData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip />
                                <Legend />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-stone-100 flex flex-col">
                    <h3 className="font-bold text-stone-700 mb-4">治療師業績</h3>
                    <div className="flex-1">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={stats.barData}>
                                <XAxis dataKey="name" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} />
                                <YAxis stroke="#888888" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `$${value}`} />
                                <Tooltip cursor={{fill: '#fcfcfc'}} />
                                <Bar dataKey="revenue" fill="#f9e076" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>
        </div>
      )}

      {activeTab === 'payroll' && (
        <div className="space-y-8">
            <div className="no-print bg-yellow-50 text-yellow-800 p-4 rounded-xl border border-yellow-200 mb-4 text-sm">
                提示：點擊右上角「列印」按鈕可產生 A4 橫式薪資單。
            </div>
            
            {/* Screen View */}
            <div className="grid grid-cols-1 gap-6 no-print">
                {payrollData.map((data) => (
                    <div key={data.therapist.id} className="bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden">
                        <div className="bg-stone-50 px-6 py-4 border-b border-stone-200 flex justify-between items-center">
                            <h3 className="font-bold text-lg text-stone-800">{data.therapist.name}</h3>
                            <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-sm font-bold">應付薪資: ${data.totalWage.toLocaleString()}</span>
                        </div>
                        <table className="w-full text-left text-sm">
                            <thead className="bg-stone-50 text-stone-500">
                                <tr>
                                    <th className="px-6 py-2">日期</th>
                                    <th className="px-6 py-2">個案</th>
                                    <th className="px-6 py-2 text-right">費用</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-100">
                                {data.appointments.map(a => (
                                    <tr key={a.id}>
                                        <td className="px-6 py-2">{a.date}</td>
                                        <td className="px-6 py-2">{a.patientName}</td>
                                        <td className="px-6 py-2 text-right font-mono">${a.wageSnapshot}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ))}
            </div>

            {/* Print View (Hidden on screen) */}
            <div className="print-only">
                <div className="grid grid-cols-2 gap-8">
                    {payrollData.map((data, index) => (
                        <div key={data.therapist.id} className="border border-gray-300 p-8 h-[95vh] relative break-inside-avoid page-break-after-always">
                             <div className="text-center mb-6 border-b-2 border-black pb-4">
                                 <h1 className="text-2xl font-bold">佳樂診所 Cheer Clinic</h1>
                                 <p className="text-sm uppercase tracking-widest mt-1">薪資明細表</p>
                                 <p className="text-xs mt-2">{format(new Date(), 'yyyy-MM')}</p>
                             </div>
                             
                             <div className="flex justify-between mb-4 text-sm">
                                <div>
                                    <span className="font-bold">治療師：</span> {data.therapist.name}
                                </div>
                                <div>
                                    <span className="font-bold">編號：</span> {data.therapist.id}
                                </div>
                             </div>

                             <table className="w-full text-xs border-collapse">
                                <thead>
                                    <tr className="border-b border-black">
                                        <th className="py-1 text-left">日期</th>
                                        <th className="py-1 text-left">時間</th>
                                        <th className="py-1 text-left">項目</th>
                                        <th className="py-1 text-right">金額</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {data.appointments.map(a => {
                                        const treatmentName = treatments.find(t => t.id === a.treatmentId)?.name || 'Unknown';
                                        return (
                                            <tr key={a.id} className="border-b border-gray-100">
                                                <td className="py-1">{a.date}</td>
                                                <td className="py-1">{a.time}</td>
                                                <td className="py-1">{treatmentName}</td>
                                                <td className="py-1 text-right">${a.wageSnapshot}</td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                             </table>

                             <div className="absolute bottom-8 left-8 right-8 border-t-2 border-black pt-2 flex justify-between items-center">
                                 <div className="text-xs text-gray-500">製表日期：{format(new Date(), 'yyyy-MM-dd')}</div>
                                 <div className="text-xl font-bold">總計: ${data.totalWage.toLocaleString()}</div>
                             </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
      )}
    </div>
  );
};