import React from 'react';
import { Activity, CheckCircle, MessageSquare, UserPlus, UserMinus, Users, Edit, Trash2, LogIn, LogOut, Loader2, Globe } from 'lucide-react';

export interface ActivityItem {
  id: string;
  timestamp: string;
  memberName: string;
  teamName?: string;
  action: 'status_change' | 'memo_add' | 'customer_add' | 'customer_edit' | 'customer_delete' | 'assignment' | 'login' | 'logout' | 'team_add' | 'member_add' | 'member_delete' | 'landing_submission';
  detail: string;
}

interface ActivityFeedProps {
  activities: ActivityItem[];
  title?: string;
  showTeam?: boolean;
  maxItems?: number;
  loading?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
}

const ActivityFeed: React.FC<ActivityFeedProps> = ({
  activities,
  title = '실시간 활동',
  showTeam = false,
  maxItems,
  loading = false,
  hasMore = false,
  onLoadMore
}) => {
  const getActionIcon = (action: ActivityItem['action']) => {
    switch (action) {
      case 'status_change':
        return <CheckCircle size={12} className="text-emerald-500" />;
      case 'memo_add':
        return <MessageSquare size={12} className="text-blue-500" />;
      case 'customer_add':
        return <UserPlus size={12} className="text-indigo-500" />;
      case 'customer_edit':
        return <Edit size={12} className="text-amber-500" />;
      case 'customer_delete':
        return <Trash2 size={12} className="text-red-500" />;
      case 'assignment':
        return <UserPlus size={12} className="text-purple-500" />;
      case 'login':
        return <LogIn size={12} className="text-green-500" />;
      case 'logout':
        return <LogOut size={12} className="text-slate-500" />;
      case 'team_add':
        return <Users size={12} className="text-blue-500" />;
      case 'member_add':
        return <UserPlus size={12} className="text-green-500" />;
      case 'member_delete':
        return <UserMinus size={12} className="text-red-500" />;
      case 'landing_submission':
        return <Globe size={12} className="text-cyan-500" />;
      default:
        return <Activity size={12} className="text-slate-400" />;
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();

    if (isToday) {
      return date.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    }
    // 오늘이 아니면 날짜도 표시
    return date.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' }) + ' ' +
           date.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
  };

  const displayActivities = maxItems ? activities.slice(0, maxItems) : activities;

  // 로딩 중이고 활동이 없을 때
  if (loading && displayActivities.length === 0) {
    return (
      <div className="bg-white rounded-lg border border-slate-200 p-5 shadow-sm h-full flex flex-col justify-center">
        <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2 justify-center">
          <Activity size={16} className="text-slate-400" />
          {title}
        </h3>
        <div className="flex items-center justify-center py-4">
          <Loader2 size={20} className="animate-spin text-slate-400" />
          <span className="ml-2 text-xs text-slate-400">불러오는 중...</span>
        </div>
      </div>
    );
  }

  if (displayActivities.length === 0) {
    return (
      <div className="bg-white rounded-lg border border-slate-200 p-5 shadow-sm h-full flex flex-col justify-center">
        <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2 justify-center">
          <Activity size={16} className="text-slate-400" />
          {title}
        </h3>
        <p className="text-xs text-slate-400 text-center py-4">최근 활동이 없습니다</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg border border-slate-200 shadow-sm h-full flex flex-col overflow-hidden">
      <div className="p-5 pb-3 border-b border-slate-50 flex-shrink-0">
        <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
          <Activity size={16} className="text-amber-500" />
          {title}
        </h3>
      </div>
      <div className="p-5 pt-3 space-y-2 flex-1 overflow-y-auto custom-scrollbar">
        {displayActivities.map((activity) => (
          <div
            key={activity.id}
            className="flex items-start gap-2 text-xs py-2.5 border-b border-slate-50 last:border-0"
          >
            <span className="text-slate-400 w-16 flex-shrink-0 text-[11px]">
              {formatTime(activity.timestamp)}
            </span>
            <span className="mt-0.5">{getActionIcon(activity.action)}</span>
            <div className="flex-1 min-w-0">
              <span className="text-slate-700 font-medium">
                {showTeam && activity.teamName && (
                  <span className="text-slate-400">{activity.teamName} </span>
                )}
                {activity.memberName}
              </span>
              <span className="text-slate-500">: {activity.detail}</span>
            </div>
          </div>
        ))}

        {/* 더 보기 버튼 */}
        {hasMore && onLoadMore && (
          <div className="pt-2">
            <button
              onClick={onLoadMore}
              disabled={loading}
              className="w-full py-2 text-xs text-slate-500 hover:text-slate-700 hover:bg-slate-50 rounded-md transition-colors disabled:opacity-50 flex items-center justify-center gap-1"
            >
              {loading ? (
                <>
                  <Loader2 size={12} className="animate-spin" />
                  불러오는 중...
                </>
              ) : (
                '더 보기'
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ActivityFeed;
