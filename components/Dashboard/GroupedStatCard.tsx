import React from 'react';
import { LucideIcon, TrendingUp, TrendingDown, Minus } from 'lucide-react';

export interface StatItem {
    label: string;
    value: number | string;
    icon: LucideIcon;
    iconColor: string;
    iconBg: string;
    change?: number;
    changeLabel?: string;
    delta?: { increased: boolean; value: number };
    format?: 'number' | 'percent' | 'days';
}

interface GroupedStatCardProps {
    title?: string;
    items: StatItem[];
    columns?: number;
}

export const GroupedStatCard: React.FC<GroupedStatCardProps> = ({ title, items, columns }) => {
    const gridCols = columns ? `grid-cols-${columns}` : `grid-cols-${items.length}`;

    const formatValue = (value: number | string, format?: 'number' | 'percent' | 'days') => {
        if (typeof value === 'string') return value;
        if (format === 'percent') return `${value.toFixed(1)}%`;
        if (format === 'days') return `${value.toFixed(1)}일`;
        return value.toLocaleString();
    };

    return (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm h-full flex flex-col">
            {title && (
                <div className="px-5 py-3 border-b border-slate-100">
                    <h3 className="text-sm font-bold text-slate-600">{title}</h3>
                </div>
            )}
            <div className={`flex-1 grid ${gridCols} divide-x divide-slate-100`}>
                {items.map((item, idx) => (
                    <div key={idx} className="p-5 flex flex-col justify-between hover:bg-slate-50/50 transition-colors relative group">
                        {/* Header: Icon & Label */}
                        <div className="flex items-center gap-3 mb-2">
                            <div className={`p-2.5 rounded-xl ${item.iconBg} ring-1 ring-black/5`}>
                                <item.icon size={22} className={item.iconColor} />
                            </div>
                            <span className="text-sm font-medium text-slate-500">{item.label}</span>
                        </div>

                        {/* Value */}
                        <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-extrabold text-slate-800 tracking-tight">
                                {formatValue(item.value, item.format)}
                            </span>

                            {/* Change Indicator */}
                            {item.change !== undefined && (
                                <div className={`flex items-center text-xs font-bold px-1.5 py-0.5 rounded ${item.change > 0 ? 'text-emerald-600 bg-emerald-50' :
                                        item.change < 0 ? 'text-rose-600 bg-rose-50' : 'text-slate-400 bg-slate-100'
                                    }`}>
                                    {item.change > 0 ? <TrendingUp size={12} className="mr-0.5" /> :
                                        item.change < 0 ? <TrendingDown size={12} className="mr-0.5" /> :
                                            <Minus size={12} className="mr-0.5" />}
                                    {Math.abs(item.change).toFixed(1)}%
                                </div>
                            )}
                        </div>

                        {/* Realtime Delta Badge (Absolute Top Right) */}
                        {item.delta && item.delta.value > 0 && (
                            <div className="absolute top-4 right-4 animate-in zoom-in duration-300">
                                <span className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm ${item.delta.increased ? 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200' :
                                        'bg-slate-100 text-slate-600'
                                    }`}>
                                    {item.delta.increased ? '+' : ''}{item.delta.value}
                                </span>
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};
