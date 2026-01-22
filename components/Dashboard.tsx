import React, { useMemo, useState, useCallback } from 'react';
import { Customer, CustomerStatus, DateFilterType, TeamMember, Team } from '../types';
import { FileText, CheckCircle, AlertTriangle, TrendingUp, Clock, RefreshCw, Users, ChevronDown } from 'lucide-react';
import { KPICard, AlertPanel, AlertItem, ActivityFeed, ActivityItem, StatsTable, TeamStats, MemberStats, NoticeBoard, UrgentNoticeModal } from './Dashboard/index';
// import { GroupedStatCard } from './Dashboard/GroupedStatCard'; // Reverted
import { useNotices } from '../hooks/useNotices';
import { useDashboardPolling } from '../hooks/useDashboardPolling';
import { useDashboardDelta } from '../hooks/useDashboardDelta';
import { useRealtimeTrigger } from '../hooks/useRealtimeTrigger';

interface DashboardProps {
  customers: Customer[];
  profile: TeamMember | null;
  teams?: Team[];
  members?: TeamMember[];
  onRefetch?: () => Promise<void>;
}

const Dashboard: React.FC<DashboardProps> = ({ customers, profile, teams = [], members = [], onRefetch }) => {
  const isStaff = profile?.role === 'Staff';
  const isManager = profile?.role === 'Manager';
  const isAdmin = profile?.role === 'Admin';
  const [timeFilter, setTimeFilter] = useState<DateFilterType>('month');

  // Admin 전용: 직급 전환
  const [previewMode, setPreviewMode] = useState<{
    role: 'Admin' | 'Manager' | 'Staff';
    teamId?: string;
    memberId?: string;
  } | null>(null);

  // 공지사항 훅
  const {
    notices,
    urgentNotices,
    unreadCount,
    addNotice,
    editNotice,
    removeNotice,
    pinNotice,
    markAsRead,
    getReadStatus,
    confirmUrgentNotice,
    refetch: refetchNotices,
  } = useNotices({
    memberId: profile?.id || '',
    memberTeamId: profile?.teamId || '',
    memberRole: profile?.role || '',
  });

  // 통합 리프레시 함수
  const handleRefresh = useCallback(async () => {
    await Promise.all([
      onRefetch?.(),
      refetchNotices?.(),
    ]);
  }, [onRefetch, refetchNotices]);

  // Realtime & Polling
  useRealtimeTrigger(handleRefresh, 'customers', 'INSERT');
  const { lastUpdated, isPolling } = useDashboardPolling(handleRefresh, {
    interval: 600000,
    enabled: !!onRefetch,
  });

  const effectiveRole = previewMode?.role || profile?.role;
  const effectiveTeamId = previewMode?.teamId || profile?.teamId;
  const effectiveMemberId = previewMode?.memberId || profile?.id;

  // Helpers & Data Logic
  const filterByPeriod = (data: Customer[], filter: DateFilterType) => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    return data.filter(c => {
      const d = new Date(c.createdAt);
      switch (filter) {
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
  };

  const roleFilteredData = useMemo(() => {
    if (effectiveRole === 'Admin') return customers;
    if (effectiveRole === 'Manager') return customers.filter(c => c.assignedTeamId === effectiveTeamId);
    return customers.filter(c => c.assignedMemberId === effectiveMemberId);
  }, [customers, effectiveRole, effectiveTeamId, effectiveMemberId]);

  const filteredData = useMemo(() => filterByPeriod(roleFilteredData, timeFilter), [roleFilteredData, timeFilter]);
  const prevMonthData = useMemo(() => filterByPeriod(roleFilteredData, 'prevMonth'), [roleFilteredData]);

  const stats = useMemo(() => {
    const total = filteredData.length;
    const completed = filteredData.filter(c => c.status === CustomerStatus.Completed).length;
    const potential = filteredData.filter(c => c.status === CustomerStatus.Potential).length;
    const blacklist = filteredData.filter(c => c.category === '사고자(블랙)').length;
    const completionRate = total > 0 ? (completed / total) * 100 : 0;

    const completedCustomers = filteredData.filter(c => c.status === CustomerStatus.Completed && c.updatedAt);
    let avgDays = 0;
    if (completedCustomers.length > 0) {
      const totalDays = completedCustomers.reduce((sum, c) => {
        const created = new Date(c.createdAt);
        const updated = new Date(c.updatedAt);
        const diff = (updated.getTime() - created.getTime()) / (1000 * 60 * 60 * 24);
        return sum + Math.max(0, diff);
      }, 0);
      avgDays = totalDays / completedCustomers.length;
    }
    return { total, completed, potential, blacklist, completionRate, avgDays };
  }, [filteredData]);

  const prevStats = useMemo(() => {
    const total = prevMonthData.length;
    const completed = prevMonthData.filter(c => c.status === CustomerStatus.Completed).length;
    const potential = prevMonthData.filter(c => c.status === CustomerStatus.Potential).length;
    const blacklist = prevMonthData.filter(c => c.category === '사고자(블랙)').length;
    const completionRate = total > 0 ? (completed / total) * 100 : 0;

    const completedCustomers = prevMonthData.filter(c => c.status === CustomerStatus.Completed && c.updatedAt);
    let avgDays = 0;
    if (completedCustomers.length > 0) {
      const totalDays = completedCustomers.reduce((sum, c) => {
        const diff = (new Date(c.updatedAt!).getTime() - new Date(c.createdAt).getTime()) / 86400000;
        return sum + Math.max(0, diff);
      }, 0);
      avgDays = totalDays / completedCustomers.length;
    }
    return { total, completed, potential, blacklist, completionRate, avgDays };
  }, [prevMonthData]);

  const changes = useMemo(() => {
    const calcChange = (current: number, prev: number) => prev === 0 ? (current > 0 ? 100 : 0) : ((current - prev) / prev) * 100;
    return {
      total: calcChange(stats.total, prevStats.total),
      completed: calcChange(stats.completed, prevStats.completed),
      potential: calcChange(stats.potential, prevStats.potential),
      blacklist: calcChange(stats.blacklist, prevStats.blacklist),
      completionRate: stats.completionRate - prevStats.completionRate,
      avgDays: prevStats.avgDays - stats.avgDays,
    };
  }, [stats, prevStats]);

  const { deltas } = useDashboardDelta({
    total: stats.total, completed: stats.completed, potential: stats.potential, blacklist: stats.blacklist,
  });

  const alerts = useMemo((): AlertItem[] => {
    const items: AlertItem[] = [];
    if (effectiveRole === 'Staff') {
      const callbacks = filteredData.filter(c => c.status === CustomerStatus.Redial).length;
      if (callbacks > 0) items.push({ id: '1', type: 'callback', message: '재통화 예정', count: callbacks, severity: 'warning' });
    } else if (effectiveRole === 'Manager') {
      const unassigned = filteredData.filter(c => !c.assignedMemberId).length;
      const callbacks = filteredData.filter(c => c.status === CustomerStatus.Redial).length;
      if (unassigned > 0) items.push({ id: '1', type: 'unassigned', message: '미배정 고객', count: unassigned, severity: 'warning' });
      if (callbacks > 0) items.push({ id: '2', type: 'callback', message: '재통화 누락', count: callbacks });
    } else {
      const unassigned = customers.filter(c => !c.assignedTeamId).length;
      const blacklistNew = filteredData.filter(c => c.category === '사고자(블랙)').length;
      if (unassigned > 0) items.push({ id: '1', type: 'unassigned', message: '시스템 미배정', count: unassigned, severity: 'error' });
      if (blacklistNew > 0) items.push({ id: '2', type: 'blacklist', message: '블랙리스트', count: blacklistNew, severity: 'warning' });
    }
    return items;
  }, [effectiveRole, filteredData, customers]);

  // Team Stats
  const teamStats = useMemo((): TeamStats[] => {
    return teams.map(team => {
      const teamCustomers = customers.filter(c => c.assignedTeamId === team.id);
      const completed = teamCustomers.filter(c => c.status === CustomerStatus.Completed).length;
      const total = teamCustomers.length;
      const shouldShowMembers = effectiveRole === 'Admin' || (effectiveRole === 'Manager' && team.id === effectiveTeamId);
      const memberStats: MemberStats[] = shouldShowMembers ? team.members.map(member => {
        const mCust = teamCustomers.filter(c => c.assignedMemberId === member.id);
        const mComp = mCust.filter(c => c.status === CustomerStatus.Completed).length;
        return { id: member.id, name: member.name, total: mCust.length, completed: mComp, completionRate: mCust.length > 0 ? (mComp / mCust.length) * 100 : 0 };
      }) : [];
      return { id: team.id, name: team.name, total, completed, completionRate: total > 0 ? (completed / total) * 100 : 0, members: memberStats };
    });
  }, [teams, customers, effectiveRole, effectiveTeamId]);

  // Member Stats (Manager)
  const memberStats = useMemo((): MemberStats[] => {
    if (effectiveRole !== 'Manager') return [];
    const teamMembers = members.filter(m => m.teamId === effectiveTeamId);
    return teamMembers.map(member => {
      const memberCustomers = filteredData.filter(c => c.assignedMemberId === member.id);
      const completed = memberCustomers.filter(c => c.status === CustomerStatus.Completed).length;
      const total = memberCustomers.length;
      return {
        id: member.id,
        name: member.name,
        total,
        completed,
        completionRate: total > 0 ? (completed / total) * 100 : 0
      };
    });
  }, [members, filteredData, effectiveRole, effectiveTeamId]);

  // Activities
  const activities = useMemo((): ActivityItem[] => {
    const items: ActivityItem[] = [];
    const relevant = effectiveRole === 'Admin' ? customers : filteredData;
    relevant.slice(0, 30).forEach(customer => {
      customer.history?.slice(0, 1).forEach(h => {
        items.push({
          id: h.id, timestamp: h.date, memberName: h.agentName || '시스템',
          action: h.action.includes('상태') ? 'status_change' : h.action.includes('메모') ? 'memo_add' : h.action.includes('등록') ? 'customer_add' : 'customer_edit',
          detail: h.detail
        });
      });
    });
    return items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 15);
  }, [customers, filteredData, effectiveRole]);

  // View Options
  const getDashboardTitle = () => {
    if (previewMode) return previewMode.role === 'Manager' ? '팀장 시점 미리보기' : '팀원 시점 미리보기';
    if (effectiveRole === 'Staff') return '개인 대시보드';
    if (effectiveRole === 'Manager') return '팀 대시보드';
    return '통합 대시보드';
  };

  const previewOptions = useMemo(() => {
    if (!isAdmin) return [];
    const options: Array<{ label: string; role: 'Admin' | 'Manager' | 'Staff'; teamId?: string; memberId?: string }> = [
      { label: '내 대시보드', role: 'Admin' }
    ];
    teams.forEach(t => options.push({ label: `Manager (${t.name})`, role: 'Manager', teamId: t.id }));
    members.filter(m => m.role === 'Staff').slice(0, 5).forEach(m => options.push({ label: `Staff (${m.name})`, role: 'Staff', teamId: m.teamId, memberId: m.id }));
    return options;
  }, [isAdmin, teams, members]);

  return (
    <div className="p-6 h-full flex flex-col bg-slate-50/50 overflow-hidden">
      {/* 1. Top Bar */}
      <div className="flex items-center justify-between mb-5 flex-shrink-0">
        <div className="flex items-center gap-3">
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">{getDashboardTitle()}</h2>
          {previewMode && <button onClick={() => setPreviewMode(null)} className="text-xs text-rose-600 font-bold bg-rose-50 px-2 py-1 rounded-md">미리보기 종료</button>}
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <div className="relative group z-30">
              <button className="flex items-center gap-2 px-3 py-1.5 text-xs font-bold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50">
                뷰 변경 <ChevronDown size={14} />
              </button>
              <div className="absolute right-0 top-full mt-1 w-48 bg-white border border-slate-200 rounded-xl shadow-xl p-1 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
                {previewOptions.map((opt, i) => (
                  <button key={i} onClick={() => opt.role === 'Admin' ? setPreviewMode(null) : setPreviewMode({ role: opt.role, teamId: opt.teamId, memberId: opt.memberId })}
                    className="w-full text-left px-3 py-2 text-xs rounded-lg hover:bg-slate-50 text-slate-700 font-medium">
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex bg-white border border-slate-200 p-1 rounded-lg shadow-sm">
            {(['today', 'week', 'month', 'all'] as const).map(f => (
              <button key={f} onClick={() => setTimeFilter(f)} className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${timeFilter === f ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-slate-600'}`}>
                {{ today: '오늘', week: '이번주', month: '이번달', all: '전체' }[f]}
              </button>
            ))}
          </div>
          <button onClick={async () => { onRefetch && await handleRefresh() }} className={`p-2 bg-white border border-slate-200 rounded-lg text-slate-400 hover:text-blue-600 hover:border-blue-200 ${isPolling ? 'animate-spin' : ''}`}>
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {/* 2. Key Metrics Row (Individual Cards) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6 flex-shrink-0">
        <KPICard title="접수" value={stats.total} icon={FileText} iconColor="text-blue-500" change={changes.total} delta={deltas?.total} />
        <KPICard title="완료" value={stats.completed} icon={CheckCircle} iconColor="text-emerald-500" change={changes.completed} delta={deltas?.completed} />
        <KPICard title="가망" value={stats.potential} icon={Users} iconColor="text-amber-500" change={changes.potential} delta={deltas?.potential} />
        <KPICard title="완료율" value={stats.completionRate} icon={TrendingUp} iconColor="text-indigo-500" change={changes.completionRate} format="percent" />
        <KPICard title="평균소요일" value={stats.avgDays} icon={Clock} iconColor="text-purple-500" change={changes.avgDays} format="days" />
        <KPICard title="사고/블랙" value={stats.blacklist} icon={AlertTriangle} iconColor="text-red-500" change={changes.blacklist} delta={deltas?.blacklist} />
      </div>

      {/* 3. Main Layout Grid (4 Equal Columns) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-4 gap-6 pb-2">

        {/* Col 1: Notices (Full Height) */}
        <div className="h-full flex flex-col min-h-0">
          <NoticeBoard
            notices={notices} profile={profile} teams={teams} unreadCount={unreadCount}
            onAddNotice={addNotice} onEditNotice={editNotice} onDeleteNotice={removeNotice} onPinNotice={pinNotice} onMarkAsRead={markAsRead}
            onViewReadStatus={isAdmin || isManager ? getReadStatus : undefined}
          />
        </div>

        {/* Col 2: Alerts (Sidebar Style) */}
        <div className="h-full flex flex-col min-h-0 overflow-y-auto custom-scrollbar gap-4">
          {alerts.length > 0 ? (
            <AlertPanel alerts={alerts} />
          ) : (
            <div className="h-full bg-white rounded-lg border border-slate-200 border-dashed flex items-center justify-center text-slate-400 text-sm p-8">
              <div className="text-center">
                <CheckCircle size={32} className="mx-auto mb-2 text-slate-200" />
                <p>알림 없음</p>
              </div>
            </div>
          )}
        </div>

        {/* Col 3: Team Performance (Visible to All) */}
        <div className="h-full flex flex-col min-h-0 overflow-y-auto custom-scrollbar">
          <StatsTable data={teamStats} type="team" title="팀별 실적 현황" expandable={effectiveRole === 'Admin'} />
          {effectiveRole === 'Manager' && (
            <div className="mt-4">
              <StatsTable data={memberStats} type="member" title="팀원별 실적" />
            </div>
          )}
        </div>

        {/* Col 4: Activity Feed */}
        <div className="h-full flex flex-col min-h-0 overflow-y-auto custom-scrollbar">
          <ActivityFeed activities={activities} showTeam={effectiveRole === 'Admin'} />
        </div>

      </div>

      {/* Urgent Notice Modal Overlay */}
      {urgentNotices.length > 0 && <UrgentNoticeModal notices={urgentNotices} onConfirm={confirmUrgentNotice} />}
    </div>
  );
};

export default Dashboard;
