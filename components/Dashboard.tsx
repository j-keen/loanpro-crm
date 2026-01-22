import React, { useMemo, useState } from 'react';
import { Customer, CustomerStatus, DateFilterType, TeamMember } from '../types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Calendar, Users, FileText, CheckCircle, AlertTriangle } from 'lucide-react';

interface DashboardProps {
  customers: Customer[];
  profile: TeamMember | null;
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

const Dashboard: React.FC<DashboardProps> = ({ customers, profile }) => {
  const isStaff = profile?.role === 'Staff';
  const [timeFilter, setTimeFilter] = useState<DateFilterType>('today');

  // Filter Logic
  const filteredData = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    return customers.filter(c => {
      const d = new Date(c.createdAt);
      switch(timeFilter) {
        case 'today': return d >= todayStart;
        case 'week': 
          const weekAgo = new Date(now);
          weekAgo.setDate(now.getDate() - 7);
          return d >= weekAgo;
        case 'month':
          const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
          return d >= monthStart;
        case 'prevMonth':
          const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          const prevEnd = new Date(now.getFullYear(), now.getMonth(), 0);
          return d >= prevStart && d <= prevEnd;
        case 'all': return true;
        default: return true;
      }
    });
  }, [customers, timeFilter]);

  // Aggregate Stats
  const stats = useMemo(() => {
    return {
      total: filteredData.length,
      completed: filteredData.filter(c => c.status === CustomerStatus.Completed).length,
      potential: filteredData.filter(c => c.status === CustomerStatus.Potential).length,
      blacklist: filteredData.filter(c => c.category === '사고자(블랙)').length,
    };
  }, [filteredData]);

  // Chart Data Preparation
  const statusData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredData.forEach(c => {
      counts[c.status] = (counts[c.status] || 0) + 1;
    });
    return Object.keys(counts).map(key => ({ name: key, value: counts[key] }));
  }, [filteredData]);

  const sourceData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredData.forEach(c => {
      counts[c.source] = (counts[c.source] || 0) + 1;
    });
    return Object.keys(counts).map(key => ({ name: key, value: counts[key] }));
  }, [filteredData]);

  return (
    <div className="p-6 h-full overflow-y-auto custom-scrollbar">
      {/* Time Filter Bar */}
      <div className="flex items-center justify-between mb-8 bg-white p-4 rounded-lg shadow-sm border border-gray-100">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Calendar className="text-primary" />
            {isStaff ? '내 담당 고객 현황' : '실시간 현황'}
          </h2>
          {isStaff && (
            <p className="text-sm text-gray-500 mt-1">담당으로 배정된 고객만 표시됩니다</p>
          )}
        </div>
        <div className="flex bg-slate-100 p-1 rounded-lg">
          {(['today', 'week', 'month', 'prevMonth', 'all'] as const).map((filter) => (
            <button
              key={filter}
              onClick={() => setTimeFilter(filter)}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${
                timeFilter === filter ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {{
                today: '오늘',
                week: '일주일',
                month: '당월',
                prevMonth: '전월',
                all: '전체'
              }[filter]}
            </button>
          ))}
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <StatCard title="접수 건수" value={stats.total} icon={<FileText />} color="bg-blue-500" />
        <StatCard title="완료 건수" value={stats.completed} icon={<CheckCircle />} color="bg-green-500" />
        <StatCard title="가망 고객" value={stats.potential} icon={<Users />} color="bg-yellow-500" />
        <StatCard title="사고/블랙" value={stats.blacklist} icon={<AlertTriangle />} color="bg-red-500" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100 h-96">
          <h3 className="text-lg font-semibold mb-4 text-slate-700">상태별 현황</h3>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={statusData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="value" fill="#2563eb" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100 h-96">
          <h3 className="text-lg font-semibold mb-4 text-slate-700">유입 경로별 현황</h3>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={sourceData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                outerRadius={100}
                fill="#8884d8"
                dataKey="value"
              >
                {sourceData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ title, value, icon, color }: { title: string; value: number; icon: React.ReactNode; color: string }) => (
  <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100 flex items-center justify-between">
    <div>
      <p className="text-sm text-slate-500 font-medium mb-1">{title}</p>
      <h4 className="text-3xl font-bold text-slate-800">{value.toLocaleString()}</h4>
    </div>
    <div className={`p-3 rounded-full text-white shadow-lg shadow-opacity-20 ${color}`}>
      {React.cloneElement(icon as React.ReactElement, { size: 24 })}
    </div>
  </div>
);

export default Dashboard;
