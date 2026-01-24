import React from 'react';
import { Bell, Phone, UserPlus, Users, AlertTriangle, Clock } from 'lucide-react';

export interface AlertItem {
  id: string;
  type: 'callback' | 'unassigned' | 'new_assignment' | 'low_performance' | 'blacklist' | 'anomaly';
  message: string;
  count?: number;
  severity?: 'info' | 'warning' | 'error';
}

interface AlertPanelProps {
  alerts: AlertItem[];
  title?: string;
}

const AlertPanel: React.FC<AlertPanelProps> = ({ alerts, title = '주요 알림' }) => {
  const getAlertIcon = (type: AlertItem['type']) => {
    switch (type) {
      case 'callback':
        return <Phone size={14} className="text-amber-500" />;
      case 'unassigned':
        return <Users size={14} className="text-blue-500" />;
      case 'new_assignment':
        return <UserPlus size={14} className="text-emerald-500" />;
      case 'low_performance':
        return <Clock size={14} className="text-orange-500" />;
      case 'blacklist':
        return <AlertTriangle size={14} className="text-red-500" />;
      case 'anomaly':
        return <AlertTriangle size={14} className="text-purple-500" />;
      default:
        return <Bell size={14} className="text-slate-500" />;
    }
  };

  const getSeverityColor = (severity?: AlertItem['severity']) => {
    switch (severity) {
      case 'error':
        return 'bg-red-50 border-red-100';
      case 'warning':
        return 'bg-amber-50 border-amber-100';
      default:
        return 'bg-white border-slate-100';
    }
  };

  if (alerts.length === 0) {
    return (
      <div className="bg-white rounded-lg border border-slate-200 p-5 shadow-sm md:h-full flex flex-col justify-center">
        <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2 justify-center">
          <Bell size={16} className="text-slate-400" />
          {title}
        </h3>
        <p className="text-xs text-slate-400 text-center py-4">알림이 없습니다</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg border border-slate-200 shadow-sm md:h-full flex flex-col overflow-hidden">
      <div className="p-5 pb-3 border-b border-slate-50 flex-shrink-0">
        <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
          <Bell size={16} className="text-slate-400" />
          {title}
          <span className="ml-auto text-xs bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
            {alerts.length}
          </span>
        </h3>
      </div>
      <div className="p-4 md:p-5 pt-3 space-y-2.5 md:space-y-3 md:flex-1 md:overflow-y-auto custom-scrollbar">
        {alerts.map((alert) => (
          <div
            key={alert.id}
            className={`flex items-center gap-2 p-3 rounded-lg border ${getSeverityColor(alert.severity)} transition-colors hover:bg-slate-50`}
          >
            {getAlertIcon(alert.type)}
            <span className="text-xs text-slate-600 flex-1">{alert.message}</span>
            {alert.count !== undefined && (
              <span className="text-xs font-medium text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded">
                {alert.count}건
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default AlertPanel;
