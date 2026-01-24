import React, { useMemo, useState, useCallback } from 'react';
import { Customer, CustomerStatus, DateFilterType, TeamMember, Team, ActivityLog } from '../types';
import { FileText, CheckCircle, AlertTriangle, TrendingUp, RefreshCw, Users, ChevronDown } from 'lucide-react';
import { KPICard, AlertPanel, AlertItem, ActivityFeed, ActivityItem, StatsTable, TeamStats, MemberStats, NoticeBoard, UrgentNoticeModal } from './Dashboard/index';
// import { GroupedStatCard } from './Dashboard/GroupedStatCard'; // Reverted
import { useNotices } from '../hooks/useNotices';
import { useDashboardPolling } from '../hooks/useDashboardPolling';
import { useDashboardDelta } from '../hooks/useDashboardDelta';
import { useRealtimeTrigger } from '../hooks/useRealtimeTrigger';
import { useActivityLogs } from '../hooks/useActivityLogs';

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

    return { total, completed, potential, blacklist, completionRate };
  }, [filteredData]);

  const prevStats = useMemo(() => {
    const total = prevMonthData.length;
    const completed = prevMonthData.filter(c => c.status === CustomerStatus.Completed).length;
    const potential = prevMonthData.filter(c => c.status === CustomerStatus.Potential).length;
    const blacklist = prevMonthData.filter(c => c.category === '사고자(블랙)').length;
    const completionRate = total > 0 ? (completed / total) * 100 : 0;

    return { total, completed, potential, blacklist, completionRate };
  }, [prevMonthData]);

  const changes = useMemo(() => {
    const calcChange = (current: number, prev: number) => prev === 0 ? (current > 0 ? 100 : 0) : ((current - prev) / prev) * 100;
    return {
      total: calcChange(stats.total, prevStats.total),
      completed: calcChange(stats.completed, prevStats.completed),
      potential: calcChange(stats.potential, prevStats.potential),
      blacklist: calcChange(stats.blacklist, prevStats.blacklist),
      completionRate: stats.completionRate - prevStats.completionRate,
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

  // Activities (새 activity_logs 테이블 사용)
  // Staff는 team 카테고리 제외 (팀 관련 활동 조회 불가)
  const {
    activities: activityLogs,
    loading: activitiesLoading,
    hasMore: activitiesHasMore,
    loadMore: loadMoreActivities,
  } = useActivityLogs({
    limit: 20,
    autoRefresh: true,
    actionCategories: isStaff ? ['auth', 'customer'] : undefined,
  });

  // ActivityLog를 ActivityItem 형식으로 변환
  const activities = useMemo((): ActivityItem[] => {
    return activityLogs.map((log: ActivityLog): ActivityItem => {
      // action_type을 ActivityItem의 action으로 매핑
      const actionMap: Record<string, ActivityItem['action']> = {
        login: 'login',
        logout: 'logout',
        customer_create: 'customer_add',
        customer_update: 'customer_edit',
        customer_delete: 'customer_delete',
        status_change: 'status_change',
        assignment_change: 'assignment',
        memo_add: 'memo_add',
        memo_update: 'memo_add',
        memo_delete: 'customer_edit',
        team_create: 'team_add',
        member_create: 'member_add',
        member_delete: 'member_delete',
        landing_submission: 'landing_submission',
      };

      return {
        id: log.id,
        timestamp: log.createdAt,
        memberName: log.memberName || (log.actionType === 'landing_submission' ? '랜딩접수' : '시스템'),
        teamName: log.teamName,
        action: actionMap[log.actionType] || 'customer_edit',
        detail: log.detail,
      };
    });
  }, [activityLogs]);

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
    <div className="p-3 md:p-6 h-full flex flex-col bg-slate-50/50 overflow-y-auto md:overflow-hidden">
      {/* 1. Top Bar - Responsive */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-3 md:mb-5 flex-shrink-0 gap-2 sm:gap-0">
        <div className="flex items-center gap-2 md:gap-3">
          <h2 className="text-lg md:text-2xl font-bold text-slate-800 tracking-tight">{getDashboardTitle()}</h2>
          {previewMode && <button onClick={() => setPreviewMode(null)} className="text-[10px] md:text-xs text-rose-600 font-bold bg-rose-50 px-1.5 md:px-2 py-0.5 md:py-1 rounded-md">종료</button>}
        </div>
        <div className="flex items-center gap-1.5 md:gap-2 overflow-x-auto scrollbar-hide">
          {isAdmin && (
            <div className="relative group z-30 flex-shrink-0">
              <button className="flex items-center gap-1 md:gap-2 px-2 md:px-3 py-1 md:py-1.5 text-[10px] md:text-xs font-bold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap">
                <span className="hidden sm:inline">뷰 변경</span><span className="sm:hidden">뷰</span> <ChevronDown size={12} className="md:w-[14px] md:h-[14px]" />
              </button>
              <div className="absolute right-0 top-full mt-1 w-40 md:w-48 bg-white border border-slate-200 rounded-xl shadow-xl p-1 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
                {previewOptions.map((opt, i) => (
                  <button key={i} onClick={() => opt.role === 'Admin' ? setPreviewMode(null) : setPreviewMode({ role: opt.role, teamId: opt.teamId, memberId: opt.memberId })}
                    className="w-full text-left px-2 md:px-3 py-1.5 md:py-2 text-[10px] md:text-xs rounded-lg hover:bg-slate-50 text-slate-700 font-medium">
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex bg-white border border-slate-200 p-0.5 md:p-1 rounded-lg shadow-sm flex-shrink-0">
            {(['today', 'week', 'month', 'all'] as const).map(f => (
              <button key={f} onClick={() => setTimeFilter(f)} className={`px-2 md:px-3 py-1 md:py-1.5 text-[10px] md:text-xs font-bold rounded-md transition-all whitespace-nowrap ${timeFilter === f ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-slate-600'}`}>
                {{ today: '오늘', week: '주간', month: '월간', all: '전체' }[f]}
              </button>
            ))}
          </div>
          <button onClick={async () => { onRefetch && await handleRefresh() }} className={`p-1.5 md:p-2 bg-white border border-slate-200 rounded-lg text-slate-400 hover:text-blue-600 hover:border-blue-200 flex-shrink-0 ${isPolling ? 'animate-spin' : ''}`}>
            <RefreshCw size={14} className="md:w-4 md:h-4" />
          </button>
        </div>
      </div>

      {/* 2. Key Metrics Row - Original order: 접수, 가망, 완료, 완료율, 사고/블랙 */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2 md:gap-4 mb-4 md:mb-6 flex-shrink-0">
        <KPICard title="접수" value={stats.total} icon={FileText} iconColor="text-blue-500" change={changes.total} delta={deltas?.total} tooltip="기간 내 접수된 전체 고객 수" />
        <KPICard title="가망" value={stats.potential} icon={Users} iconColor="text-amber-500" change={changes.potential} delta={deltas?.potential} tooltip="현재 진행 중인 가망 고객 수" />
        <KPICard title="완료" value={stats.completed} icon={CheckCircle} iconColor="text-emerald-500" change={changes.completed} delta={deltas?.completed} tooltip="처리가 완료된 고객 수" />
        <KPICard title="완료율" value={stats.completionRate} icon={TrendingUp} iconColor="text-indigo-500" change={changes.completionRate} format="percent" tooltip="접수 대비 완료 비율" />
        <KPICard title="사고/블랙" value={stats.blacklist} icon={AlertTriangle} iconColor="text-red-500" change={changes.blacklist} delta={deltas?.blacklist} tooltip="등록된 사고 및 블랙리스트 건수" />
      </div>

      {/* 3. Main Layout - Responsive: flex-col on mobile (single scroll), grid on desktop */}
      <div className="flex flex-col gap-4 pb-4 md:flex-1 md:min-h-0 md:grid md:grid-cols-2 lg:md:grid-cols-4 md:gap-6 md:pb-2">

        {/* Col 1: Notices (Priority on mobile) */}
        <div className="md:h-full flex flex-col md:overflow-hidden">
          <NoticeBoard
            notices={notices} profile={profile} teams={teams} unreadCount={unreadCount}
            onAddNotice={addNotice} onEditNotice={editNotice} onDeleteNotice={removeNotice} onPinNotice={pinNotice} onMarkAsRead={markAsRead}
            onViewReadStatus={isAdmin || isManager ? getReadStatus : undefined}
          />
        </div>

        {/* Col 2: Alerts */}
        <div className="md:h-full flex flex-col md:overflow-y-auto custom-scrollbar gap-3 md:gap-4">
          {alerts.length > 0 ? (
            <AlertPanel alerts={alerts} />
          ) : (
            <div className="bg-white rounded-lg border border-slate-200 border-dashed flex items-center justify-center text-slate-400 text-xs md:text-sm p-6 md:p-8 md:h-full">
              <div className="text-center">
                <CheckCircle size={24} className="mx-auto mb-1 md:mb-2 text-slate-200 md:w-8 md:h-8" />
                <p>알림 없음</p>
              </div>
            </div>
          )}
        </div>

        {/* Col 3: Team Performance - Hidden on mobile for Staff */}
        <div className={`md:h-full flex flex-col md:overflow-y-auto custom-scrollbar ${isStaff ? 'hidden md:flex' : ''}`}>
          <StatsTable data={teamStats} type="team" title="팀별 실적 현황" expandable={effectiveRole === 'Admin'} />
          {effectiveRole === 'Manager' && (
            <div className="mt-3 md:mt-4">
              <StatsTable data={memberStats} type="member" title="팀원별 실적" />
            </div>
          )}
        </div>

        {/* Col 4: Activity Feed - Hidden on mobile */}
        <div className="hidden lg:flex h-full flex-col min-h-0 overflow-y-auto custom-scrollbar">
          <ActivityFeed
            activities={activities}
            showTeam={effectiveRole === 'Admin'}
            loading={activitiesLoading}
            hasMore={activitiesHasMore}
            onLoadMore={loadMoreActivities}
          />
        </div>

      </div>

      {/* Urgent Notice Modal Overlay */}
      {urgentNotices.length > 0 && <UrgentNoticeModal notices={urgentNotices} onConfirm={confirmUrgentNotice} />}
    </div>
  );
};

export default Dashboard;
