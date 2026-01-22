import React, { useState, useEffect } from 'react';
import { Calendar, Clock, AlertCircle } from 'lucide-react';
import { Notice, TeamMember } from '../../types';
import { fetchNotices } from '../../services/noticeService';

interface NoticeScheduleListProps {
    profile: TeamMember | null;
    onClose: () => void;
}

type TabType = 'active' | 'upcoming' | 'past';

export const NoticeScheduleList: React.FC<NoticeScheduleListProps> = ({ profile, onClose }) => {
    const [notices, setNotices] = useState<Notice[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<TabType>('active');

    useEffect(() => {
        if (!profile) return;
        const loadAll = async () => {
            setLoading(true);
            try {
                // Fetch all notices including expired and future ones
                const data = await fetchNotices(profile.id, profile.teamId, profile.role, true);
                setNotices(data);
            } catch (err) {
                console.error('Failed to load schedule:', err);
            } finally {
                setLoading(false);
            }
        };
        loadAll();
    }, [profile]);

    // Filter notices based on tabs
    const now = new Date();
    const filteredNotices = notices.filter(n => {
        const start = n.expiresAtStart ? new Date(n.expiresAtStart) : null;
        const end = n.expiresAtEnd ? new Date(n.expiresAtEnd) : (n.expiresAt ? new Date(n.expiresAt) : null);
        const createdAt = new Date(n.createdAt);

        // Effective start date is expiresAtStart or createdAt
        const effectiveStart = start || createdAt;

        if (activeTab === 'upcoming') {
            return start && start > now;
        } else if (activeTab === 'past') {
            return end && end < now;
        } else {
            // active: started AND (no end OR end > now)
            return effectiveStart <= now && (!end || end > now);
        }
    });

    const getStatusLabel = (n: Notice) => {
        const start = n.expiresAtStart ? new Date(n.expiresAtStart) : null;
        const end = n.expiresAtEnd ? new Date(n.expiresAtEnd) : (n.expiresAt ? new Date(n.expiresAt) : null);

        if (start && start > now) return { label: '예약', color: 'bg-purple-100 text-purple-700' };
        if (end && end < now) return { label: '종료', color: 'bg-slate-100 text-slate-500' };
        return { label: '진행중', color: 'bg-green-100 text-green-700' };
    };

    return (
        <div className="bg-slate-50 rounded-lg border border-slate-200 mt-2 overflow-hidden animate-in slide-in-from-top-2">
            <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <Calendar size={16} className="text-blue-500" />
                    공지 일정 관리
                </h3>
                <button onClick={onClose} className="text-xs text-slate-500 hover:text-slate-800 underline">
                    닫기
                </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-slate-200 bg-white">
                {(['active', 'upcoming', 'past'] as const).map(tab => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`flex-1 py-2 text-xs font-medium border-b-2 transition-colors ${activeTab === tab
                                ? 'border-blue-500 text-blue-600'
                                : 'border-transparent text-slate-500 hover:bg-slate-50'
                            }`}
                    >
                        {tab === 'active' ? '진행중' : tab === 'upcoming' ? '예약됨' : '종료됨'}
                    </button>
                ))}
            </div>

            {/* List */}
            <div className="max-h-60 overflow-y-auto custom-scrollbar p-2">
                {loading ? (
                    <div className="text-center py-8 text-xs text-slate-400">로딩 중...</div>
                ) : filteredNotices.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-400">
                        {activeTab === 'upcoming' ? '예약된 공지가 없습니다.' :
                            activeTab === 'past' ? '종료된 공지가 없습니다.' : '진행 중인 공지가 없습니다.'}
                    </div>
                ) : (
                    <div className="space-y-1">
                        {filteredNotices.map(notice => {
                            const status = getStatusLabel(notice);
                            return (
                                <div key={notice.id} className="bg-white p-3 rounded border border-slate-100 flex items-center gap-3 hover:border-blue-200 transition-colors">
                                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${status.color}`}>
                                        {status.label}
                                    </span>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-sm font-medium text-slate-800 truncate">{notice.title}</div>
                                        <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-400">
                                            <span className="flex items-center gap-1">
                                                <Clock size={10} />
                                                {notice.expiresAtStart ? new Date(notice.expiresAtStart).toLocaleDateString() : '즉시'}
                                                {' ~ '}
                                                {notice.expiresAtEnd ? new Date(notice.expiresAtEnd).toLocaleDateString() : '무기한'}
                                            </span>
                                            <span>·</span>
                                            <span>{notice.authorName}</span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};
