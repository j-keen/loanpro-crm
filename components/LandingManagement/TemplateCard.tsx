import React from 'react';
import { FileText, Globe, ExternalLink, Copy, Pencil, Trash2, Building2, Users, Target, Star, Rocket, LucideIcon } from 'lucide-react';
import { LandingTemplate } from '../../types';

// 팀별 테마 (색상 + 아이콘)
interface TeamTheme {
  gradient: string;
  icon: LucideIcon;
  badge: string;
}

const TEAM_THEMES: TeamTheme[] = [
  { gradient: 'from-blue-500 to-indigo-600', icon: Building2, badge: 'bg-blue-50 text-blue-600' },
  { gradient: 'from-emerald-500 to-teal-600', icon: Users, badge: 'bg-emerald-50 text-emerald-600' },
  { gradient: 'from-orange-500 to-red-600', icon: Target, badge: 'bg-orange-50 text-orange-600' },
  { gradient: 'from-purple-500 to-pink-600', icon: Star, badge: 'bg-purple-50 text-purple-600' },
  { gradient: 'from-amber-500 to-yellow-600', icon: Rocket, badge: 'bg-amber-50 text-amber-700' },
];

// teamId 기반 테마 선택 (해시 함수)
const getTeamTheme = (teamId?: string): TeamTheme => {
  if (!teamId) return TEAM_THEMES[0];
  // teamId의 문자 코드 합으로 인덱스 결정
  const hash = teamId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return TEAM_THEMES[hash % TEAM_THEMES.length];
};

interface TemplateCardProps {
  template: LandingTemplate;
  teamName?: string;
  onClick: () => void;
  onCopy: () => void;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

const TemplateCard: React.FC<TemplateCardProps> = ({
  template,
  teamName,
  onClick,
  onCopy,
  onOpen,
  onEdit,
  onDelete
}) => {
  // 팀별 테마 가져오기
  const theme = getTeamTheme(template.teamId);
  const ThemeIcon = theme.icon;

  // Format date
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div
      onClick={onClick}
      className="bg-white border border-slate-200 rounded-xl overflow-hidden cursor-pointer
                 hover:shadow-lg hover:border-blue-300 transition-all duration-200 group"
    >
      {/* SNS Preview Header - 팀별 테마 적용 */}
      <div className={`h-14 bg-gradient-to-br ${theme.gradient} flex items-center justify-center relative`}>
        <div className="text-center text-white">
          <div className="w-6 h-6 bg-white/20 rounded-full mx-auto flex items-center justify-center
                          group-hover:scale-110 transition-transform">
            <ThemeIcon size={12} />
          </div>
        </div>
        {/* Title preview overlay */}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/30 to-transparent px-2 py-1">
          <p className="text-white text-[10px] font-medium truncate">
            {template.title || '빠른 대출 상담'}
          </p>
        </div>
      </div>

      {/* Card Content */}
      <div className="p-3">
        {/* Template Name */}
        <h3 className="font-semibold text-sm text-slate-800 mb-1 group-hover:text-blue-600 transition-colors truncate">
          {template.name}
        </h3>

        {/* Team Badge - 팀별 테마 색상 적용 */}
        {teamName && (
          <span className={`inline-flex items-center px-1.5 py-0.5 text-[10px] rounded mb-1 ${theme.badge}`}>
            {teamName}
          </span>
        )}

        {/* Details */}
        <div className="text-xs">
          <div className="flex items-center gap-1 text-slate-500">
            <span className="text-slate-400">생성:</span>
            <span className="text-slate-600">{formatDate(template.createdAt)}</span>
          </div>
        </div>

        {/* URL Preview */}
        <div className="mt-2 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1 text-[10px] text-slate-400">
            <Globe size={10} />
            <span className="truncate">{window.location.host}</span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="px-3 pb-3 pt-0">
        <div className="flex items-center gap-0.5 border-t border-slate-100 pt-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
            className="flex-1 flex items-center justify-center gap-0.5 px-1.5 py-1 text-[10px] text-slate-600 hover:bg-slate-100 rounded transition-colors"
            title="새 탭에서 열기"
          >
            <ExternalLink size={12} />
            <span>열기</span>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onCopy();
            }}
            className="flex-1 flex items-center justify-center gap-0.5 px-1.5 py-1 text-[10px] text-slate-600 hover:bg-slate-100 rounded transition-colors"
            title="URL 복사"
          >
            <Copy size={12} />
            <span>복사</span>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="flex-1 flex items-center justify-center gap-0.5 px-1.5 py-1 text-[10px] text-slate-600 hover:bg-slate-100 rounded transition-colors"
            title="수정"
          >
            <Pencil size={12} />
            <span>수정</span>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="flex-1 flex items-center justify-center gap-0.5 px-1.5 py-1 text-[10px] text-red-500 hover:bg-red-50 rounded transition-colors"
            title="삭제"
          >
            <Trash2 size={12} />
            <span>삭제</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default TemplateCard;
