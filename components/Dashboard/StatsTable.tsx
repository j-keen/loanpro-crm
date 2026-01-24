import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Users, Building2 } from 'lucide-react';

export interface MemberStats {
  id: string;
  name: string;
  total: number;
  completed: number;
  completionRate: number;
}

export interface TeamStats {
  id: string;
  name: string;
  total: number;
  completed: number;
  completionRate: number;
  members?: MemberStats[];
}

interface StatsTableProps {
  data: TeamStats[] | MemberStats[];
  type: 'team' | 'member';
  title?: string;
  expandable?: boolean;
  onRowClick?: (id: string) => void;
}

const StatsTable: React.FC<StatsTableProps> = ({
  data,
  type,
  title,
  expandable = false,
  onRowClick
}) => {
  const [expandedTeams, setExpandedTeams] = useState<Set<string>>(new Set());

  const toggleExpand = (teamId: string) => {
    const newExpanded = new Set(expandedTeams);
    if (newExpanded.has(teamId)) {
      newExpanded.delete(teamId);
    } else {
      newExpanded.add(teamId);
    }
    setExpandedTeams(newExpanded);
  };

  const getCompletionRateColor = (rate: number) => {
    if (rate >= 80) return 'text-emerald-700 bg-emerald-100/50';
    if (rate >= 60) return 'text-amber-700 bg-amber-100/50';
    return 'text-rose-700 bg-rose-100/50';
  };

  const Icon = type === 'team' ? Building2 : Users;

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-card hover:shadow-card-hover transition-shadow duration-300 md:h-full flex flex-col overflow-hidden">
      {title && (
        <div className="p-6 pb-2 flex-shrink-0">
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <div className="bg-slate-100 p-1.5 rounded-lg text-slate-500">
              <Icon size={18} />
            </div>
            {title}
          </h3>
        </div>
      )}
      <div className="md:flex-1 overflow-x-auto md:overflow-y-auto custom-scrollbar px-4 md:px-6 pb-4 md:pb-6 pt-2">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-white z-10">
            <tr className="border-b border-slate-100">
              {expandable && <th className="w-8"></th>}
              <th className="text-left py-4 px-2 font-semibold text-slate-500 text-xs uppercase tracking-wider">
                {type === 'team' ? '팀' : '이름'}
              </th>
              <th className="text-right py-4 px-2 font-semibold text-slate-500 text-xs uppercase tracking-wider">담당</th>
              <th className="text-right py-4 px-2 font-semibold text-slate-500 text-xs uppercase tracking-wider">완료</th>
              <th className="text-right py-4 px-2 font-semibold text-slate-500 text-xs uppercase tracking-wider">완료율</th>
            </tr>
          </thead>
          <tbody>
            {(data as TeamStats[]).map((item) => (
              <React.Fragment key={item.id}>
                <tr
                  className={`border-b border-slate-50 last:border-0 hover:bg-slate-50/80 transition-colors group ${onRowClick || expandable ? 'cursor-pointer' : ''
                    }`}
                  onClick={() => {
                    if (expandable && 'members' in item) {
                      toggleExpand(item.id);
                    } else if (onRowClick) {
                      onRowClick(item.id);
                    }
                  }}
                >
                  {expandable && (
                    <td className="py-3 px-1 text-center">
                      {'members' in item && item.members && item.members.length > 0 ? (
                        <div className={`p-1 rounded-md transition-colors ${expandedTeams.has(item.id) ? 'bg-slate-100 text-slate-600' : 'text-slate-400 group-hover:text-slate-600'}`}>
                          {expandedTeams.has(item.id) ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        </div>
                      ) : null}
                    </td>
                  )}
                  <td className="py-4 px-2 font-semibold text-slate-700">{item.name}</td>
                  <td className="py-4 px-2 text-right text-slate-600">{item.total.toLocaleString()}</td>
                  <td className="py-4 px-2 text-right text-slate-600">{item.completed.toLocaleString()}</td>
                  <td className="py-4 px-2 text-right">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${getCompletionRateColor(item.completionRate)}`}>
                      {item.completionRate.toFixed(0)}%
                    </span>
                  </td>
                </tr>
                {/* Expanded member rows */}
                {expandable && 'members' in item && expandedTeams.has(item.id) && item.members?.map((member) => (
                  <tr
                    key={member.id}
                    className="bg-slate-50/30 border-b border-slate-50 transition-colors"
                  >
                    {expandable && <td></td>}
                    <td className="py-3 px-2 pl-8 text-slate-600 flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-slate-200"></div>
                      {member.name}
                    </td>
                    <td className="py-3 px-2 text-right text-slate-500 font-light">{member.total.toLocaleString()}</td>
                    <td className="py-3 px-2 text-right text-slate-500 font-light">{member.completed.toLocaleString()}</td>
                    <td className="py-3 px-2 text-right">
                      <span className={`px-2 py-0.5 rounded text-xs opacity-90 ${getCompletionRateColor(member.completionRate)}`}>
                        {member.completionRate.toFixed(0)}%
                      </span>
                    </td>
                  </tr>
                ))}
              </React.Fragment>
            ))}
          </tbody>
        </table>
        {data.length === 0 && (
          <p className="text-sm text-slate-400 text-center py-8">데이터가 없습니다</p>
        )}
      </div>
    </div>
  );
};

export default StatsTable;
