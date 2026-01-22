import React from 'react';
import { Activity, CheckCircle, MessageSquare, UserPlus, Edit, Trash2 } from 'lucide-react';

export interface ActivityItem {
  id: string;
  timestamp: string;
  memberName: string;
  teamName?: string;
  action: 'status_change' | 'memo_add' | 'customer_add' | 'customer_edit' | 'customer_delete' | 'assignment';
  detail: string;
}

interface ActivityFeedProps {
  activities: ActivityItem[];
  title?: string;
  showTeam?: boolean;
  maxItems?: number;
}

const ActivityFeed: React.FC<ActivityFeedProps> = ({
  activities,
  title = '실시간 활동',
  showTeam = false,
  maxItems = 10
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
      default:
        return <Activity size={12} className="text-slate-400" />;
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
  };

  const displayActivities = activities.slice(0, maxItems);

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
            <span className="text-slate-400 w-10 flex-shrink-0">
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
      </div>
    </div>
  );
};

export default ActivityFeed;
