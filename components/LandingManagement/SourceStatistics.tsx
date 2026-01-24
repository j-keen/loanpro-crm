import React, { useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Users, Tag, Trophy } from 'lucide-react';
import { Customer, DateFilterType } from '../../types';

interface SourceStatisticsProps {
  customers: Customer[];
}

const COLORS = [
  '#1e40af', // blue-800 (darkest - top source)
  '#2563eb', // blue-600
  '#3b82f6', // blue-500
  '#60a5fa', // blue-400
  '#93c5fd', // blue-300
  '#bfdbfe', // blue-200
  '#dbeafe', // blue-100
  '#eff6ff', // blue-50 (lightest)
];

const SourceStatistics: React.FC<SourceStatisticsProps> = ({ customers }) => {
  const [timeFilter, setTimeFilter] = useState<DateFilterType>('month');

  // Filter customers by time
  const filteredCustomers = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    return customers.filter(c => {
      const d = new Date(c.createdAt);
      switch (timeFilter) {
        case 'today':
          return d >= todayStart;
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
        case 'all':
          return true;
        default:
          return true;
      }
    });
  }, [customers, timeFilter]);

  // Aggregate by source
  const sourceData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredCustomers.forEach(c => {
      const source = c.source || '(없음)';
      counts[source] = (counts[source] || 0) + 1;
    });

    // Sort by count descending
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [filteredCustomers]);

  // Calculate totals and percentages
  const total = filteredCustomers.length;

  return (
    <div className="space-y-6">
      {/* Time Filter */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-700">접수처별 유입 현황</h3>

        {/* Mobile: Dropdown */}
        <select
          className="sm:hidden px-3 py-2 bg-slate-100 border border-slate-200
                     rounded-lg text-sm font-medium text-slate-700
                     focus:outline-none focus:ring-2 focus:ring-blue-500"
          value={timeFilter}
          onChange={(e) => setTimeFilter(e.target.value as DateFilterType)}
        >
          <option value="today">오늘</option>
          <option value="week">1주일</option>
          <option value="month">당월</option>
          <option value="prevMonth">전월</option>
          <option value="all">전체</option>
        </select>

        {/* Desktop: Button group */}
        <div className="hidden sm:flex bg-slate-100 p-1 rounded-lg">
          {(['today', 'week', 'month', 'prevMonth', 'all'] as const).map(filter => (
            <button
              key={filter}
              onClick={() => setTimeFilter(filter)}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${
                timeFilter === filter
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {{
                today: '오늘',
                week: '1주일',
                month: '당월',
                prevMonth: '전월',
                all: '전체',
              }[filter]}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Cards - Mobile: vertical stack with horizontal layout, Desktop: 3 columns */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        {/* Card 1: 총 접수 건수 */}
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl p-4 sm:p-5 border border-blue-100">
          <div className="flex items-center sm:items-start justify-between gap-3">
            <div className="sm:hidden p-2 bg-blue-200/50 rounded-lg">
              <Users size={20} className="text-blue-600" />
            </div>
            <div className="flex-1 sm:flex-none text-right sm:text-left">
              <p className="text-sm text-blue-600 font-medium mb-0.5 sm:mb-1">총 접수 건수</p>
              <p className="text-2xl sm:text-3xl font-bold text-blue-700">{total.toLocaleString()}</p>
            </div>
            <div className="hidden sm:block p-2.5 bg-blue-200/50 rounded-lg">
              <Users size={22} className="text-blue-600" />
            </div>
          </div>
        </div>
        {/* Card 2: 접수처 수 */}
        <div className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-xl p-4 sm:p-5 border border-slate-200">
          <div className="flex items-center sm:items-start justify-between gap-3">
            <div className="sm:hidden p-2 bg-slate-200/50 rounded-lg">
              <Tag size={20} className="text-slate-600" />
            </div>
            <div className="flex-1 sm:flex-none text-right sm:text-left">
              <p className="text-sm text-slate-600 font-medium mb-0.5 sm:mb-1">접수처 수</p>
              <p className="text-2xl sm:text-3xl font-bold text-slate-700">{sourceData.length}</p>
            </div>
            <div className="hidden sm:block p-2.5 bg-slate-200/50 rounded-lg">
              <Tag size={22} className="text-slate-600" />
            </div>
          </div>
        </div>
        {/* Card 3: 최다 유입처 */}
        <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 rounded-xl p-4 sm:p-5 border border-indigo-100">
          <div className="flex items-center sm:items-start justify-between gap-3">
            <div className="sm:hidden p-2 bg-indigo-200/50 rounded-lg">
              <Trophy size={20} className="text-indigo-600" />
            </div>
            <div className="flex-1 sm:flex-none text-right sm:text-left">
              <p className="text-sm text-indigo-600 font-medium mb-0.5 sm:mb-1">최다 유입처</p>
              <p className="text-2xl sm:text-3xl font-bold text-indigo-700 truncate">
                {sourceData[0]?.name || '-'}
              </p>
            </div>
            <div className="hidden sm:block p-2.5 bg-indigo-200/50 rounded-lg">
              <Trophy size={22} className="text-indigo-600" />
            </div>
          </div>
        </div>
      </div>

      {total === 0 ? (
        <div className="text-center py-12 text-slate-500">
          선택한 기간에 접수된 고객이 없습니다
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Bar Chart */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 h-80">
            <h4 className="text-sm font-medium text-slate-600 mb-4">접수처별 건수</h4>
            <ResponsiveContainer width="100%" height="90%">
              <BarChart
                data={sourceData.slice(0, 10)}
                layout="vertical"
                margin={{ left: 80, right: 20, top: 10, bottom: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                <XAxis type="number" />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={75}
                  tick={{ fontSize: 12 }}
                />
                <Tooltip
                  formatter={(value: number) => [`${value}건`, '접수']}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0' }}
                />
                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                  {sourceData.slice(0, 10).map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Detail Table */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
              <h4 className="text-sm font-medium text-slate-600">상세 통계</h4>
            </div>
            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 sticky top-0">
                  <tr>
                    <th className="text-left px-4 py-2 text-slate-600 font-medium">접수처</th>
                    <th className="text-right px-4 py-2 text-slate-600 font-medium">건수</th>
                    <th className="text-right px-4 py-2 text-slate-600 font-medium">비율</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sourceData.map((item, index) => (
                    <tr key={item.name} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full flex-shrink-0"
                            style={{ backgroundColor: COLORS[index % COLORS.length] }}
                          />
                          <span className="text-slate-700">{item.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-800">
                        {item.value.toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${total > 0 ? (item.value / total) * 100 : 0}%`,
                                backgroundColor: COLORS[index % COLORS.length],
                              }}
                            />
                          </div>
                          <span className="text-sm font-medium text-slate-600 w-14 text-right">
                            {total > 0 ? ((item.value / total) * 100).toFixed(1) : 0}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SourceStatistics;
