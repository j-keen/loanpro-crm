import React from 'react';
import { LucideIcon } from 'lucide-react';
import Tooltip from './Tooltip';

interface KPICardProps {
  title: string;
  value: number | string;
  icon: LucideIcon;
  iconColor: string;
  change?: number; // 전월 대비 변화율 (%)
  changeLabel?: string; // 변화 단위 (%, %p, 일 등)
  format?: 'number' | 'percent' | 'days';
  tooltip?: string; // 마우스 롤오버 설명
  delta?: number; // 실시간 변화량 (+3, -2 등)
}

const KPICard: React.FC<KPICardProps> = ({
  title,
  value,
  icon: Icon,
  iconColor,
  change,
  changeLabel = '%',
  format = 'number',
  tooltip,
  delta,
}) => {
  // 값 포맷팅
  const formatValue = () => {
    if (format === 'percent') {
      return typeof value === 'number' ? `${value.toFixed(1)}%` : value;
    }
    if (format === 'days') {
      return typeof value === 'number' ? `${value.toFixed(1)}일` : value;
    }
    return typeof value === 'number' ? value.toLocaleString() : value;
  };

  // 변화율 표시 (전월 대비)
  const renderChange = () => {
    if (change === undefined || change === null) return (
      <div className="h-6"></div>
    );

    const isPositive = change > 0;
    const isNegative = change < 0;

    let badgeClass = 'bg-slate-100 text-slate-500';
    let arrow = '';

    if (isPositive) {
      badgeClass = 'bg-emerald-50 text-emerald-600';
      arrow = '↑';
    } else if (isNegative) {
      badgeClass = 'bg-rose-50 text-rose-600';
      arrow = '↓';
    }

    const absChange = Math.abs(change);

    return (
      <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold ${badgeClass}`}>
        <span>{arrow} {absChange > 0 ? absChange.toFixed(1) : ''}{changeLabel}</span>
        <span className="text-[10px] opacity-80 font-normal">vs 전월</span>
      </div>
    );
  };

  // 실시간 변화량 뱃지
  const renderDeltaBadge = () => {
    if (delta === undefined || delta === 0) return null;

    const isPositive = delta > 0;
    const badgeColor = isPositive
      ? 'bg-emerald-500 text-white'
      : 'bg-rose-500 text-white';

    return (
      <span
        className={`absolute -top-2 -right-2 px-2 py-0.5 text-xs font-bold rounded-full
                    ${badgeColor} shadow-lg animate-pulse z-10`}
      >
        {isPositive ? '+' : ''}{delta}
      </span>
    );
  };

  const getIconBgClass = (colorClass: string) => {
    if (colorClass.includes('blue')) return 'bg-blue-50';
    if (colorClass.includes('emerald')) return 'bg-emerald-50';
    if (colorClass.includes('amber')) return 'bg-amber-50';
    if (colorClass.includes('red')) return 'bg-red-50';
    if (colorClass.includes('indigo')) return 'bg-indigo-50';
    if (colorClass.includes('purple')) return 'bg-purple-50';
    return 'bg-slate-50';
  };

  const cardContent = (
    <div className="relative bg-white rounded-2xl p-6 shadow-card hover:shadow-card-hover transition-all duration-300 border border-slate-100 group">
      {renderDeltaBadge()}

      <div className="flex justify-between items-start mb-4">
        <div className={`p-3 rounded-2xl ${getIconBgClass(iconColor)} group-hover:scale-110 transition-transform duration-300`}>
          <Icon size={24} className={iconColor} strokeWidth={2} />
        </div>
        {renderChange()}
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium text-slate-400">{title}</span>
        <span className="text-3xl font-bold text-slate-800 tracking-tight">{formatValue()}</span>
      </div>
    </div>
  );

  // 툴팁이 있으면 Tooltip으로 감싸고, 없으면 그냥 렌더링
  if (tooltip) {
    return (
      <Tooltip content={tooltip} position="bottom">
        {cardContent}
      </Tooltip>
    );
  }

  return cardContent;
};

export default KPICard;
