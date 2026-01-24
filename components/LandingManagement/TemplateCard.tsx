import React from 'react';
import { FileText, Globe, ExternalLink, Copy, Pencil, Trash2, Building2, Users, Target, Star, Rocket, LucideIcon } from 'lucide-react';
import { LandingTemplate } from '../../types';

// 테마 색상 프리셋 (TemplateModal.tsx와 동일)
const THEME_PRESETS = [
  { key: 'blue', gradient: 'from-blue-500 to-indigo-700', badge: 'bg-blue-50 text-blue-600' },
  { key: 'emerald', gradient: 'from-emerald-500 to-teal-700', badge: 'bg-emerald-50 text-emerald-600' },
  { key: 'violet', gradient: 'from-violet-500 to-purple-700', badge: 'bg-violet-50 text-violet-600' },
  { key: 'rose', gradient: 'from-rose-500 to-pink-700', badge: 'bg-rose-50 text-rose-600' },
  { key: 'amber', gradient: 'from-amber-500 to-orange-700', badge: 'bg-amber-50 text-amber-600' },
  { key: 'cyan', gradient: 'from-cyan-500 to-blue-700', badge: 'bg-cyan-50 text-cyan-600' },
  { key: 'slate', gradient: 'from-slate-600 to-slate-900', badge: 'bg-slate-100 text-slate-600' },
] as const;

// 팀별 테마 (색상 + 아이콘) - fallback용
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

// teamId 기반 테마 선택 (해시 함수) - fallback용
const getTeamTheme = (teamId?: string): TeamTheme => {
  if (!teamId) return TEAM_THEMES[0];
  const hash = teamId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return TEAM_THEMES[hash % TEAM_THEMES.length];
};

// 템플릿의 테마 색상 정보 가져오기
interface ThemeInfo {
  gradient: string | null;
  badge: string;
  customColor?: string;
}

const getThemeFromTemplate = (template: LandingTemplate): ThemeInfo => {
  // 1. themeColor가 있으면 프리셋에서 찾기
  if (template.themeColor && template.themeColor !== 'custom') {
    const preset = THEME_PRESETS.find(p => p.key === template.themeColor);
    if (preset) {
      return { gradient: preset.gradient, badge: preset.badge };
    }
  }
  // 2. 커스텀이면 customColor 사용
  if (template.themeColor === 'custom' && template.customColor) {
    return { gradient: null, badge: 'bg-slate-100 text-slate-600', customColor: template.customColor };
  }
  // 3. fallback: teamId 해시 (하위 호환)
  const teamTheme = getTeamTheme(template.teamId);
  return { gradient: teamTheme.gradient, badge: teamTheme.badge };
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
  // 템플릿 테마 색상 가져오기
  const themeInfo = getThemeFromTemplate(template);
  // 아이콘용 팀 테마 (fallback)
  const teamTheme = getTeamTheme(template.teamId);
  const ThemeIcon = teamTheme.icon;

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
                 hover:shadow-lg hover:border-blue-300 transition-all duration-200 group
                 flex flex-row sm:flex-col"
    >
      {/* SNS Preview Header - 테마 색상 적용 (모바일: 얇은 색상 띠, 데스크톱: 커버) */}
      <div
        className={`w-2 shrink-0 sm:w-full sm:h-14 sm:flex items-center justify-center relative ${themeInfo.gradient ? `bg-gradient-to-br ${themeInfo.gradient}` : ''}`}
        style={!themeInfo.gradient && themeInfo.customColor ? { background: `linear-gradient(to bottom right, ${themeInfo.customColor}, ${themeInfo.customColor}dd)` } : undefined}
      >
        {/* 아이콘 - 데스크톱에서만 표시 */}
        <div className="hidden sm:block text-center text-white">
          <div className="w-6 h-6 bg-white/20 rounded-full mx-auto flex items-center justify-center
                          group-hover:scale-110 transition-transform">
            <ThemeIcon size={12} />
          </div>
        </div>
        {/* Title preview overlay - 데스크톱에서만 표시 */}
        <div className="hidden sm:block absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/30 to-transparent px-2 py-1">
          <p className="text-white text-[10px] font-medium truncate">
            {template.title || '빠른 대출 상담'}
          </p>
        </div>
      </div>

      {/* Card Content + Actions */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Card Content */}
        <div className="p-2 sm:p-3 flex-1">
          {/* Template Name */}
          <h3 className="font-semibold text-sm text-slate-800 group-hover:text-blue-600 transition-colors truncate">
            {template.name}
          </h3>

          {/* Team Badge + Date - 모바일에서 한 줄로 */}
          <div className="flex items-center gap-2 mt-1">
            {teamName && (
              <span className={`inline-flex items-center px-1.5 py-0.5 text-[10px] rounded ${themeInfo.badge}`}>
                {teamName}
              </span>
            )}
            <span className="text-[10px] text-slate-400">{formatDate(template.createdAt)}</span>
          </div>

          {/* URL Preview - 데스크톱에서만 표시 */}
          <div className="hidden sm:block mt-2 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-1 text-[10px] text-slate-400">
              <Globe size={10} />
              <span className="truncate">{window.location.host}</span>
            </div>
          </div>
        </div>

        {/* Action Buttons - 모바일: 가로 1줄, 데스크톱: 2x2 그리드 */}
        <div className="px-2 pb-2 sm:px-3 sm:pb-3 pt-0">
          <div className="flex sm:grid sm:grid-cols-2 gap-1 border-t border-slate-100 pt-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpen();
              }}
              className="flex items-center justify-center gap-1 px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded transition-colors"
              title="새 탭에서 열기"
            >
              <ExternalLink size={14} />
              <span className="hidden sm:inline">열기</span>
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onCopy();
              }}
              className="flex items-center justify-center gap-1 px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded transition-colors"
              title="URL 복사"
            >
              <Copy size={14} />
              <span className="hidden sm:inline">복사</span>
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              className="flex items-center justify-center gap-1 px-2 py-1.5 text-xs text-blue-600 hover:bg-blue-50 rounded transition-colors"
              title="수정"
            >
              <Pencil size={14} />
              <span className="hidden sm:inline">수정</span>
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="flex items-center justify-center gap-1 px-2 py-1.5 text-xs text-red-500 hover:bg-red-50 rounded transition-colors"
              title="삭제"
            >
              <Trash2 size={14} />
              <span className="hidden sm:inline">삭제</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TemplateCard;
