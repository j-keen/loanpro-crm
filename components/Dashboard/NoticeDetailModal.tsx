import React, { useState, useEffect } from 'react';
import { X, Clock, Pin, Edit2, Trash2, Eye, Check, AlertCircle } from 'lucide-react';
import { Notice, TeamMember, Team } from '../../types';
import { useModalBackButton } from '../../hooks/useModalBackButton';

interface NoticeDetailModalProps {
    notice: Notice;
    profile: TeamMember | null;
    onClose: () => void;
    onEdit?: (notice: Notice) => void;
    onDelete?: (noticeId: string) => Promise<void>;
    onPin?: (noticeId: string, isPinned: boolean) => Promise<void>;
    onViewReadStatus?: (noticeId: string) => Promise<Array<{ memberId: string; memberName: string; readAt: string }>>;
    teams?: Team[]; // Added to calculate target audience
}

export const NoticeDetailModal: React.FC<NoticeDetailModalProps> = ({
    notice,
    profile,
    onClose,
    onEdit,
    onDelete,
    onPin,
    onViewReadStatus,
    teams = [],
}) => {
    const [readStatus, setReadStatus] = useState<Array<{ memberId: string; memberName: string; readAt: string }> | null>(null);
    const [loadingStatus, setLoadingStatus] = useState(false);

    // 모바일 뒤로가기 버튼으로 모달 닫기
    useModalBackButton({
        isOpen: true, // 이 컴포넌트가 렌더링되면 항상 열린 상태
        onClose,
        modalId: `notice-detail-${notice.id}`,
    });

    const isAdmin = profile?.role === 'Admin';
    const isManager = profile?.role === 'Manager';
    const isAuthor = notice.createdBy === profile?.id;
    const canManage = isAdmin || isManager;
    const canEdit = isAdmin || isAuthor;

    useEffect(() => {
        // Escape key closes modal
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [onClose]);

    // Load read status if authorized
    useEffect(() => {
        if (canManage && onViewReadStatus) {
            setLoadingStatus(true);
            onViewReadStatus(notice.id)
                .then(data => setReadStatus(data))
                .catch(err => console.error('Failed to load read status', err))
                .finally(() => setLoadingStatus(false));
        }
    }, [notice.id, canManage, onViewReadStatus]);

    // Calculate Target Members
    // Flatten all members from teams provided
    const allMembers = React.useMemo(() => {
        return teams.flatMap(team => team.members.map(m => ({ ...m, teamName: team.name })));
    }, [teams]);

    const targetMembers = React.useMemo(() => {
        if (!teams || teams.length === 0) return [];

        if (notice.targetType === 'all') {
            return allMembers;
        } else if (notice.targetType === 'team' && notice.targetId) {
            const team = teams.find(t => t.id === notice.targetId);
            return team ? team.members.map(m => ({ ...m, teamName: team.name })) : [];
        } else if (notice.targetType === 'role' && notice.targetRole) {
            return allMembers.filter(m => m.role === notice.targetRole);
        }
        return [];
    }, [notice, teams, allMembers]);

    // Split into Read and Unread
    const unreadMembers = React.useMemo(() => {
        if (!readStatus) return [];
        const readMemberIds = new Set(readStatus.map(r => r.memberId));
        return targetMembers.filter(m => !readMemberIds.has(m.id));
    }, [targetMembers, readStatus]);

    return (
        <div className="fixed inset-0 bg-black/60 flex items-end md:items-center justify-center z-50 backdrop-blur-sm md:p-4">
            <div className="bg-white rounded-t-2xl md:rounded-xl shadow-2xl w-full md:max-w-2xl max-h-[90vh] flex flex-col relative animate-in slide-in-from-bottom md:fade-in md:zoom-in duration-200">
                {/* Mobile drag handle */}
                <div className="md:hidden w-12 h-1.5 bg-gray-300 rounded-full mx-auto my-2 flex-shrink-0" />

                {/* Header - Responsive */}
                <div className="flex items-start justify-between p-3 md:p-6 border-b border-slate-100">
                    <div className="pr-6 md:pr-8 flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 md:gap-2 mb-1.5 md:mb-2 flex-wrap">
                            <span className={`inline-flex items-center gap-1 px-1.5 md:px-2 py-0.5 rounded text-[10px] md:text-xs font-medium
                ${notice.priority === 'urgent' ? 'bg-red-100 text-red-700' :
                                    notice.priority === 'important' ? 'bg-amber-100 text-amber-700' :
                                        'bg-slate-100 text-slate-600'}`}>
                                {notice.priority === 'urgent' ? '긴급' : notice.priority === 'important' ? '중요' : '일반'}
                            </span>
                            {notice.isPinned && (
                                <span className="flex items-center gap-0.5 md:gap-1 px-1.5 md:px-2 py-0.5 bg-blue-50 text-blue-600 rounded text-[10px] md:text-xs font-medium">
                                    <Pin size={10} className="md:w-3 md:h-3" /> 고정
                                </span>
                            )}
                        </div>
                        <h2 className="text-base md:text-xl font-bold text-slate-900 leading-snug">{notice.title}</h2>
                        <div className="flex items-center gap-1.5 md:gap-3 mt-1.5 md:mt-2 text-xs md:text-sm text-slate-500 flex-wrap">
                            <span className="font-medium text-slate-700">{notice.authorName}</span>
                            <span>·</span>
                            <span>{new Date(notice.createdAt).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' })}</span>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1.5 md:p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors absolute right-2 md:right-4 top-3 md:top-4"
                    >
                        <X size={18} className="md:w-5 md:h-5" />
                    </button>
                </div>

                {/* Content - Responsive */}
                <div className="flex-1 overflow-y-auto p-3 md:p-6 custom-scrollbar">
                    <div className="prose prose-sm max-w-none text-slate-800 whitespace-pre-wrap leading-relaxed text-sm md:text-base">
                        {notice.content}
                    </div>

                    {/* Meta Info */}
                    <div className="mt-4 md:mt-8 pt-3 md:pt-6 border-t border-slate-100 flex flex-wrap gap-2 md:gap-4 text-[10px] md:text-xs text-slate-500">
                        {notice.expiresAt && (
                            <div className="flex items-center gap-1 md:gap-1.5">
                                <Clock size={12} className="text-slate-400 md:w-[14px] md:h-[14px]" />
                                <span>만료: {new Date(notice.expiresAt).toLocaleDateString('ko-KR')}</span>
                            </div>
                        )}
                        <div className="flex items-center gap-1 md:gap-1.5">
                            <span>대상: {notice.targetType === 'all' ? '전체' :
                                notice.targetType === 'team' ? '팀 (지정)' :
                                    `직급 (${notice.targetRole})`}</span>
                        </div>
                    </div>

                </div>


                {/* Detailed Read Status for Admin/Manager - Hidden on mobile for space */}
                {canManage && (
                    <div className="hidden md:block mt-6 bg-slate-50 rounded-lg p-4 border border-slate-100">
                        <div className="flex items-center justify-between mb-3">
                            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                                <Eye size={14} /> 읽음 현황
                            </h4>
                            {readStatus && (
                                <span className="text-[10px] text-slate-500 font-medium">
                                    {readStatus.length}명 확인 / 전체 {targetMembers.length}명
                                </span>
                            )}
                        </div>

                        {loadingStatus ? (
                            <div className="text-xs text-slate-400 py-2">읽음 정보 불러오는 중...</div>
                        ) : (
                            <div className="space-y-4">
                                {/* Read Members */}
                                <div>
                                    <div className="text-[10px] text-emerald-600 font-bold mb-2 flex items-center gap-1">
                                        <Check size={10} strokeWidth={3} /> 확인완료 ({readStatus?.length || 0})
                                    </div>
                                    {readStatus && readStatus.length > 0 ? (
                                        <div className="flex flex-wrap gap-2">
                                            {readStatus.map(view => (
                                                <div key={view.memberId} className="flex items-center gap-1 px-2 py-1 bg-emerald-50 border border-emerald-100 rounded text-xs text-emerald-700" title={`${new Date(view.readAt).toLocaleString()} 읽음`}>
                                                    <Check size={10} className="text-emerald-500" />
                                                    <span className="font-medium">{view.memberName}</span>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="text-[10px] text-slate-400 italic">아직 확인한 사람이 없습니다.</div>
                                    )}
                                </div>

                                {/* Unread Members */}
                                {unreadMembers.length > 0 && (
                                    <div className="pt-3 border-t border-slate-200/50">
                                        <div className="text-[10px] text-slate-400 font-bold mb-2 flex items-center gap-1">
                                            <AlertCircle size={10} /> 미확인 ({unreadMembers.length})
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {unreadMembers.map(member => (
                                                <div key={member.id} className="flex items-center gap-1 px-2 py-1 bg-slate-100 border border-slate-200 rounded text-xs text-slate-400 opacity-70">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                                                    {member.name}
                                                    {member.teamName && <span className="text-[9px] text-slate-300">({member.teamName})</span>}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* Actions Footer - Responsive */}
                {(canEdit || canManage) && (
                    <div className="p-3 md:p-4 border-t border-slate-100 bg-slate-50 md:rounded-b-xl flex justify-end gap-1.5 md:gap-2 pb-safe flex-wrap">
                        {canManage && onPin && (
                            <button
                                onClick={() => onPin(notice.id, !notice.isPinned)}
                                className={`flex items-center gap-1 md:gap-1.5 px-2 md:px-3 py-1.5 md:py-2 text-[10px] md:text-xs font-medium rounded-lg transition-colors ${notice.isPinned
                                    ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                                    }`}
                            >
                                <Pin size={12} className="md:w-[14px] md:h-[14px]" />
                                <span className="hidden sm:inline">{notice.isPinned ? '고정 해제' : '상단 고정'}</span>
                                <span className="sm:hidden">{notice.isPinned ? '해제' : '고정'}</span>
                            </button>
                        )}

                        {canEdit && onEdit && (
                            <button
                                onClick={() => {
                                    onClose();
                                    onEdit(notice);
                                }}
                                className="flex items-center gap-1 md:gap-1.5 px-2 md:px-3 py-1.5 md:py-2 text-[10px] md:text-xs font-medium bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors"
                            >
                                <Edit2 size={12} className="md:w-[14px] md:h-[14px]" />
                                수정
                            </button>
                        )}

                        {canEdit && onDelete && (
                            <button
                                onClick={async () => {
                                    if (confirm('정말로 이 공지를 삭제하시겠습니까?')) {
                                        await onDelete(notice.id);
                                        onClose();
                                    }
                                }}
                                className="flex items-center gap-1 md:gap-1.5 px-2 md:px-3 py-1.5 md:py-2 text-[10px] md:text-xs font-medium bg-white text-red-600 border border-slate-200 hover:bg-red-50 hover:border-red-200 rounded-lg transition-colors"
                            >
                                <Trash2 size={12} className="md:w-[14px] md:h-[14px]" />
                                삭제
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};
