import React, { useState } from 'react';
import { Megaphone, Pin, Plus, Edit2, Calendar, Clock, CheckCircle, Search } from 'lucide-react';
import { Notice, NoticePriority, NoticeTargetType, TeamMember, Team } from '../../types';
import { NoticeDetailModal } from './NoticeDetailModal';
import { UsageHelp } from './UsageHelp';

interface NoticeBoardProps {
  notices: Notice[];
  profile: TeamMember | null;
  teams: Team[];
  unreadCount: number;
  onAddNotice: (notice: Omit<Notice, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Notice>;
  onEditNotice: (noticeId: string, updates: Partial<Notice>) => Promise<Notice>;
  onDeleteNotice: (noticeId: string) => Promise<void>;
  onPinNotice: (noticeId: string, isPinned: boolean) => Promise<void>;
  onMarkAsRead: (noticeId: string) => Promise<void>;
  onViewReadStatus?: (noticeId: string) => Promise<Array<{ memberId: string; memberName: string; readAt: string }>>;
}

const priorityConfig: Record<NoticePriority, { label: string; icon: React.ReactNode; bgColor: string; textColor: string }> = {
  normal: { label: '일반', icon: null, bgColor: 'bg-slate-100', textColor: 'text-slate-600' },
  important: { label: '중요', icon: null, bgColor: 'bg-amber-100', textColor: 'text-amber-700' },
  urgent: { label: '긴급', icon: null, bgColor: 'bg-red-100', textColor: 'text-red-700' },
};

type TabType = 'active' | 'upcoming' | 'past';

export const NoticeBoard: React.FC<NoticeBoardProps> = ({
  notices,
  profile,
  teams,
  unreadCount,
  onAddNotice,
  onEditNotice,
  onDeleteNotice,
  onPinNotice,
  onMarkAsRead,
  onViewReadStatus,
}) => {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState<Notice | null>(null);
  const [selectedNotice, setSelectedNotice] = useState<Notice | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('active');
  const [searchQuery, setSearchQuery] = useState('');

  const isAdmin = profile?.role === 'Admin';
  const isManager = profile?.role === 'Manager';
  const canManage = isAdmin || isManager;

  const handleNoticeClick = async (notice: Notice) => {
    setSelectedNotice(notice);
    if (!notice.isRead) {
      await onMarkAsRead(notice.id);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) {
      return date.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    } else if (days < 7) {
      return `${days}일 전`;
    } else {
      return date.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' });
    }
  };

  // Filter notices for tabs & search
  const now = new Date();
  const filteredNotices = notices.filter(n => {
    // 1. Search Filter (Global - ignores tabs)
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return (
        n.title.toLowerCase().includes(query) ||
        (n.content && n.content.toLowerCase().includes(query)) ||
        n.authorName?.toLowerCase().includes(query)
      );
    }

    // 2. Tab Filter (Only if no search)
    const start = n.expiresAtStart ? new Date(n.expiresAtStart) : null;
    const end = n.expiresAtEnd ? new Date(n.expiresAtEnd) : (n.expiresAt ? new Date(n.expiresAt) : null);

    // Determine status
    const isUpcoming = start && start > now;
    const isPast = end && end < now;
    // Active if not upcoming and not past
    const isActive = !isUpcoming && !isPast;

    if (activeTab === 'upcoming') {
      return isUpcoming;
    } else if (activeTab === 'past') {
      return isPast;
    } else {
      // active
      return isActive;
    }
  }).sort((a, b) => {
    // 3. Sorting Logic per Tab
    if (activeTab === 'upcoming') {
      // Sort by Start Date Ascending (Nearest first)
      const startA = a.expiresAtStart ? new Date(a.expiresAtStart).getTime() : 0;
      const startB = b.expiresAtStart ? new Date(b.expiresAtStart).getTime() : 0;
      return startA - startB;
    } else if (activeTab === 'past') {
      // Sort by End Date Descending (Most recently ended first)
      const endA = a.expiresAtEnd ? new Date(a.expiresAtEnd).getTime() : (a.expiresAt ? new Date(a.expiresAt).getTime() : 0);
      const endB = b.expiresAtEnd ? new Date(b.expiresAtEnd).getTime() : (b.expiresAt ? new Date(b.expiresAt).getTime() : 0);
      return endB - endA;
    } else {
      // Active: Pinned first, then Newest Created first
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
  });

  // Calculate counts for tabs (ignoring search to show total available)
  const getTabCount = (tab: TabType) => {
    return notices.filter(n => {
      const start = n.expiresAtStart ? new Date(n.expiresAtStart) : null;
      const end = n.expiresAtEnd ? new Date(n.expiresAtEnd) : (n.expiresAt ? new Date(n.expiresAt) : null);

      const isUpcoming = start && start > now;
      const isPast = end && end < now;
      const isActive = !isUpcoming && !isPast;

      if (tab === 'upcoming') return isUpcoming;
      if (tab === 'past') return isPast;
      return isActive;
    }).length;
  };

  return (
    <div className="bg-white rounded-lg border border-slate-200 md:h-full flex flex-col shadow-sm relative">
      {/* Header - Responsive */}
      <div className="flex items-center justify-between p-2.5 md:p-4 flex-shrink-0">
        <div className="flex items-center gap-1.5 md:gap-2">
          <Megaphone size={14} className="text-blue-600 md:w-4 md:h-4" />
          <h3 className="font-semibold text-slate-800 text-xs md:text-sm">공지사항</h3>
          <div className="hidden md:block"><UsageHelp /></div>

          {/* Mini Search Bar - Hidden on mobile */}
          <div className="relative hidden sm:flex ml-2 items-center">
            <Search size={14} className="absolute left-2 text-slate-400" />
            <input
              type="text"
              placeholder="제목, 내용, 작성자..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-7 pr-2 py-1 bg-slate-50 border border-slate-200 rounded-full text-xs w-24 md:w-32 focus:w-36 md:focus:w-48 transition-all focus:outline-none focus:border-blue-300 focus:ring-1 focus:ring-blue-100 placeholder:text-slate-400"
            />
          </div>
        </div>
        {canManage && (
          <button
            onClick={() => { setEditingNotice(null); setIsFormOpen(true); }}
            className="flex items-center gap-0.5 md:gap-1 px-1.5 md:px-2 py-0.5 md:py-1 text-[10px] md:text-xs text-blue-600 hover:bg-blue-50 rounded transition-colors"
          >
            <Plus size={12} className="md:w-[14px] md:h-[14px]" />
            <span className="hidden sm:inline">새 </span>공지
          </button>
        )}
      </div>

      {/* Tabs - Responsive */}
      <div className="flex px-2.5 md:px-4 border-b border-slate-100 gap-2 md:gap-4 overflow-x-auto scrollbar-hide">
        {(['active', 'upcoming', 'past'] as const).map(tab => {
          const count = getTabCount(tab);
          const label = tab === 'active' ? '진행중' : tab === 'upcoming' ? '예약' : '지난';
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`pb-1.5 md:pb-2 text-[10px] md:text-xs font-medium border-b-2 transition-colors flex items-center gap-0.5 md:gap-1 flex-shrink-0 ${activeTab === tab
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-400 hover:text-slate-600'
                }`}
            >
              {label}
              <span className={`text-[9px] md:text-[10px] px-1 md:px-1.5 py-0.5 rounded-full ${activeTab === tab ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-500'
                }`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Notice List - Responsive: no internal scroll on mobile */}
      <div className="md:flex-1 md:overflow-y-auto custom-scrollbar">
        {filteredNotices.length === 0 ? (
          <div className="flex items-center justify-center h-full text-slate-400 text-xs md:text-sm p-4">
            {searchQuery ? '검색 결과가 없습니다' :
              activeTab === 'upcoming' ? '예약된 공지가 없습니다' :
                activeTab === 'past' ? '종료된 공지가 없습니다' : '등록된 공지가 없습니다'}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filteredNotices.map(notice => {
              const config = priorityConfig[notice.priority];
              return (
                <li key={notice.id} className={`hover:bg-slate-50 transition-colors active:bg-slate-100 ${!notice.isRead && activeTab === 'active' ? 'bg-blue-50/30' : ''}`}>
                  <button
                    onClick={() => handleNoticeClick(notice)}
                    className="w-full p-2.5 md:p-3 text-left"
                  >
                    <div className="flex items-start gap-1.5 md:gap-2">
                      {/* Pin Icon */}
                      {notice.isPinned && (
                        <Pin size={12} className="text-blue-600 mt-0.5 flex-shrink-0 fill-blue-600/20 md:w-[14px] md:h-[14px]" />
                      )}

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 md:gap-2 mb-0.5 md:mb-1">
                          <span className={`inline-flex items-center px-1 md:px-1.5 py-0.5 rounded text-[9px] md:text-[10px] font-bold ${config.bgColor} ${config.textColor}`}>
                            {config.label}
                          </span>
                          {!notice.isRead && activeTab === 'active' && (
                            <span className="w-1.5 h-1.5 bg-blue-500 rounded-full" />
                          )}
                        </div>
                        <h4 className={`text-xs md:text-sm truncate leading-tight ${!notice.isRead && activeTab === 'active' ? 'text-slate-900 font-semibold' : 'text-slate-600 font-medium'}`}>
                          {notice.title}
                        </h4>
                        {notice.content && (
                          <p className="text-[10px] md:text-xs text-slate-500 mt-0.5 line-clamp-1 overflow-hidden">
                            {notice.content}
                          </p>
                        )}
                        <div className="flex items-center gap-1 md:gap-1.5 mt-1 md:mt-1.5 text-[10px] md:text-xs text-slate-400 flex-wrap">
                          <span className="text-slate-500">{notice.authorName || '알 수 없음'}</span>
                          <span>·</span>
                          <span>{formatDate(notice.createdAt)}</span>
                          {/* Show expiry in search results or non-active tabs */}
                          {(activeTab !== 'active' || searchQuery) && notice.expiresAtEnd && (
                            <span className="text-[9px] md:text-[10px] bg-slate-100 px-1 rounded">
                              ~{new Date(notice.expiresAtEnd).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Notice Detail Modal */}
      {selectedNotice && (
        <NoticeDetailModal
          notice={selectedNotice}
          profile={profile}
          onClose={() => setSelectedNotice(null)}
          onEdit={(notice) => {
            setEditingNotice(notice);
            setIsFormOpen(true);
          }}
          onDelete={onDeleteNotice}
          onPin={onPinNotice}
          onViewReadStatus={onViewReadStatus}
          teams={teams}
        />
      )}

      {/* Notice Form Modal */}
      {isFormOpen && (
        <NoticeForm
          notice={editingNotice}
          profile={profile}
          teams={teams}
          onSubmit={async (data) => {
            if (editingNotice) {
              await onEditNotice(editingNotice.id, data);
            } else {
              await onAddNotice({
                ...data,
                createdBy: profile?.id || '',
              });
            }
            setIsFormOpen(false);
            setEditingNotice(null);
          }}
          onClose={() => { setIsFormOpen(false); setEditingNotice(null); }}
        />
      )}
    </div>
  );
};

// Simplified Notice Form Component
interface NoticeFormProps {
  notice: Notice | null;
  profile: TeamMember | null;
  teams: Team[];
  onSubmit: (data: Partial<Notice>) => Promise<void>;
  onClose: () => void;
}

const NoticeForm: React.FC<NoticeFormProps> = ({ notice, profile, teams, onSubmit, onClose }) => {
  const [title, setTitle] = useState(notice?.title || '');
  const [content, setContent] = useState(notice?.content || '');
  const [priority, setPriority] = useState<NoticePriority>(notice?.priority || 'normal');
  const [targetType, setTargetType] = useState<NoticeTargetType>(notice?.targetType || 'all');
  const [targetId, setTargetId] = useState(notice?.targetId || '');
  const [targetRole, setTargetRole] = useState(notice?.targetRole || '');
  const [submitting, setSubmitting] = useState(false);
  const [isPinned, setIsPinned] = useState(notice?.isPinned || false);

  const formatDateTimeLocal = (isoString?: string) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    const offset = date.getTimezoneOffset() * 60000;
    const localISOTime = (new Date(date.getTime() - offset)).toISOString().slice(0, 16);
    return localISOTime;
  };

  const now = new Date();
  const getNowString = () => {
    const offset = now.getTimezoneOffset() * 60000;
    return (new Date(now.getTime() - offset)).toISOString().slice(0, 16);
  };

  const [expiresAtStart, setExpiresAtStart] = useState(formatDateTimeLocal(notice?.expiresAtStart) || getNowString());
  const [expiresAtEnd, setExpiresAtEnd] = useState(formatDateTimeLocal(notice?.expiresAtEnd || notice?.expiresAt) || '');

  const isManager = profile?.role === 'Manager';
  const availableTeams = isManager ? teams.filter(t => t.id === profile?.teamId) : teams;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setSubmitting(true);
    try {
      const startISO = expiresAtStart ? new Date(expiresAtStart).toISOString() : undefined;
      const endISO = expiresAtEnd ? new Date(expiresAtEnd).toISOString() : undefined;

      await onSubmit({
        title: title.trim(),
        content: content.trim() || undefined,
        priority,
        targetType,
        targetId: targetType === 'team' ? targetId : undefined,
        targetRole: targetType === 'role' ? targetRole : undefined,
        expiresAt: endISO,
        expiresAtStart: startISO,
        expiresAtEnd: endISO,
        isPinned,
      });
    } catch (err) {
      console.error('Failed to submit notice:', err);
      alert('공지 등록에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const applyPreset = (type: 'hour' | 'day', amount: number) => {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000;
    const currentLocal = (new Date(now.getTime() - offset)).toISOString().slice(0, 16);
    if (!expiresAtStart) setExpiresAtStart(currentLocal);

    const baseDate = new Date();

    if (type === 'hour') {
      baseDate.setHours(baseDate.getHours() + amount);
    } else {
      baseDate.setDate(baseDate.getDate() + amount);
    }

    const endLocal = (new Date(baseDate.getTime() - offset)).toISOString().slice(0, 16);
    setExpiresAtEnd(endLocal);
  };

  const setEndOfDay = (daysFromToday: number) => {
    const now = new Date();
    const target = new Date(now);
    target.setDate(now.getDate() + daysFromToday);
    target.setHours(23, 59, 59, 999);

    const offset = target.getTimezoneOffset() * 60000;
    const endLocal = (new Date(target.getTime() - offset)).toISOString().slice(0, 16);

    setExpiresAtEnd(endLocal);
  };

  React.useEffect(() => {
    const handleEscKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEscKey);
    return () => window.removeEventListener('keydown', handleEscKey);
  }, [onClose]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 flex items-end md:items-center justify-center z-[60] backdrop-blur-sm"
      onClick={handleBackdropClick}
    >
      <div className="bg-white w-full md:rounded-xl rounded-t-2xl shadow-2xl md:w-full md:max-w-lg md:mx-4 max-h-[90vh] flex flex-col animate-in slide-in-from-bottom md:fade-in md:zoom-in-95 duration-200">
        {/* Mobile drag handle */}
        <div className="md:hidden w-12 h-1.5 bg-gray-300 rounded-full mx-auto my-2 flex-shrink-0" />
        <div className="p-3 md:p-5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base md:text-lg font-bold text-slate-900 flex items-center gap-2">
            {notice ? <Edit2 size={16} className="text-blue-500 md:w-[18px] md:h-[18px]" /> : <Plus size={16} className="text-blue-500 md:w-[18px] md:h-[18px]" />}
            {notice ? '공지 수정' : '새 공지 작성'}
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-3 md:p-4 space-y-2.5 md:space-y-3 custom-scrollbar">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">제목</label>
            <input type="text" value={title} onChange={e => setTitle(e.target.value)} required autoFocus
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500/50 outline-none transition-shadow" placeholder="제목 입력" />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <button type="button" onClick={() => setPriority('normal')}
                className={`flex-1 py-2 text-xs rounded border transition-colors ${priority === 'normal' ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'}`}>
                일반
              </button>
              <button type="button" onClick={() => setPriority('important')}
                className={`flex-1 py-2 text-xs rounded border transition-colors ${priority === 'important' ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-slate-500 border-slate-200 hover:bg-amber-50'}`}>
                중요
              </button>
              <button type="button" onClick={() => setPriority('urgent')}
                className={`flex-1 py-2 text-xs rounded border transition-colors ${priority === 'urgent' ? 'bg-red-500 text-white border-red-500' : 'bg-white text-slate-500 border-slate-200 hover:bg-red-50'}`}>
                긴급
              </button>
            </div>
            <div className={`text-[11px] p-2 rounded border animate-in fade-in slide-in-from-top-1 ${priority === 'normal' ? 'bg-slate-50 text-slate-500 border-slate-100' :
              priority === 'important' ? 'bg-amber-50 text-amber-700 border-amber-100' :
                'bg-red-50 text-red-700 border-red-100'
              }`}>
              {priority === 'normal' && 'ℹ️ 일반적인 공지사항으로 목록에 표시됩니다.'}
              {priority === 'important' && '📢 목록 상단에 강조되어 표시되며, 주목도가 높습니다.'}
              {priority === 'urgent' && '🚨 모든 사용자에게 즉시 팝업으로 알림이 전송됩니다.'}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">대상</label>
              <select value={targetType} onChange={e => setTargetType(e.target.value as any)}
                className="w-full px-3 py-2 border rounded-lg text-sm outline-none">
                <option value="all">전체</option>
                <option value="team">팀 지정</option>
                <option value="role">직급 지정</option>
              </select>
            </div>
            {targetType === 'team' && (
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">팀 선택</label>
                <select value={targetId} onChange={e => setTargetId(e.target.value)} required
                  className="w-full px-3 py-2 border rounded-lg text-sm outline-none">
                  <option value="">선택</option>
                  {availableTeams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            )}
            {targetType === 'role' && (
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">직급 선택</label>
                <select value={targetRole} onChange={e => setTargetRole(e.target.value)} required
                  className="w-full px-3 py-2 border rounded-lg text-sm outline-none">
                  <option value="">선택</option>
                  <option value="Admin">관리자</option>
                  <option value="Manager">팀장</option>
                  <option value="Staff">팀원</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">내용</label>
            <textarea value={content} onChange={e => setContent(e.target.value)} rows={4}
              className="w-full px-3 py-2 border rounded-lg text-sm outline-none resize-none" placeholder="내용 입력..." />
          </div>

          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
              <input type="checkbox" checked={isPinned} onChange={e => setIsPinned(e.target.checked)} className="rounded text-blue-600" />
              상단 고정
            </label>
          </div>

          <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                📅 게시 기간 설정
              </label>
            </div>

            {/* Presets - Organized Grid */}
            <div>

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setEndOfDay(0)} className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs hover:border-blue-400 hover:text-blue-600 text-slate-600 transition-colors">오늘까지</button>
                <button type="button" onClick={() => setEndOfDay(1)} className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs hover:border-blue-400 hover:text-blue-600 text-slate-600 transition-colors">내일까지</button>
                <div className="w-px h-6 bg-slate-200 mx-1" />
                <button type="button" onClick={() => applyPreset('hour', 1)} className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs hover:border-blue-400 hover:text-blue-600 text-slate-600 transition-colors">+1시간</button>
                <button type="button" onClick={() => applyPreset('hour', 3)} className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs hover:border-blue-400 hover:text-blue-600 text-slate-600 transition-colors">+3시간</button>
                <div className="w-px h-6 bg-slate-200 mx-1" />
                <button type="button" onClick={() => applyPreset('day', 7)} className="px-2.5 py-1.5 bg-white border border-slate-200 rounded text-xs hover:border-blue-400 hover:text-blue-600 text-slate-600 transition-colors">+1주일</button>
              </div>
            </div>

            {/* Date Inputs */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">게시 시작 (예약)</label>
                <div className="relative">
                  <input
                    type="datetime-local"
                    value={expiresAtStart}
                    onChange={e => setExpiresAtStart(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded bg-white text-xs font-mono outline-none focus:border-blue-500 transition-colors"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">게시 종료 (만료)</label>
                <div className="relative">
                  <input
                    type="datetime-local"
                    value={expiresAtEnd}
                    onChange={e => setExpiresAtEnd(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded bg-white text-xs font-mono outline-none focus:border-blue-500 transition-colors"
                  />
                  {!expiresAtEnd && (
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 bg-white px-1 pointer-events-none">무기한</span>
                  )}
                </div>
              </div>
            </div>

            <div className="text-[10px] text-slate-400 pt-1.5 border-t border-slate-100 text-center">
              시작일 미입력 시 즉시 게시 · 종료일 미입력 시 영구 게시
            </div>
          </div>
        </form>

        <div className="p-3 md:p-4 border-t gap-2 md:gap-3 flex pb-safe">
          <button type="button" onClick={onClose} className="flex-1 py-2 md:py-2.5 border rounded-lg text-xs md:text-sm hover:bg-slate-50">취소</button>
          <button type="button" onClick={handleSubmit} disabled={submitting} className="flex-[2] py-2 md:py-2.5 bg-blue-600 text-white rounded-lg text-xs md:text-sm hover:bg-blue-700 font-bold shadow-lg shadow-blue-200">
            {submitting ? '저장 중...' : '확인'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default NoticeBoard;
