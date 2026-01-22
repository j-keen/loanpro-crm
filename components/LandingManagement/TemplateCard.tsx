import React from 'react';
import { FileText, Globe, ExternalLink, Copy, Pencil, Trash2 } from 'lucide-react';
import { LandingTemplate } from '../../types';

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
      {/* SNS Preview Header */}
      <div className="h-24 bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center relative">
        <div className="text-center text-white">
          <div className="w-8 h-8 bg-white/20 rounded-full mx-auto mb-1 flex items-center justify-center
                          group-hover:scale-110 transition-transform">
            <FileText size={16} />
          </div>
          <span className="text-xs font-medium opacity-90">LoanPro CRM</span>
        </div>
        {/* Title preview overlay */}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/30 to-transparent px-3 py-2">
          <p className="text-white text-xs font-medium truncate">
            {template.title || '빠른 대출 상담'}
          </p>
        </div>
      </div>

      {/* Card Content */}
      <div className="p-4">
        {/* Template Name */}
        <h3 className="font-semibold text-slate-800 mb-2 group-hover:text-blue-600 transition-colors">
          {template.name}
        </h3>

        {/* Team Badge */}
        {teamName && (
          <span className="inline-flex items-center px-2 py-0.5 text-xs bg-blue-50 text-blue-600 rounded mb-2">
            {teamName}
          </span>
        )}

        {/* Details */}
        <div className="text-sm">
          <div className="flex items-center gap-2 text-slate-500">
            <span className="text-slate-400">생성일:</span>
            <span className="text-slate-600">{formatDate(template.createdAt)}</span>
          </div>
        </div>

        {/* URL Preview */}
        <div className="mt-3 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-1 text-xs text-slate-400">
            <Globe size={10} />
            <span className="truncate">{window.location.host}</span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="px-4 pb-4 pt-0">
        <div className="flex items-center gap-1 border-t border-slate-100 pt-3">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
            className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded transition-colors"
            title="새 탭에서 열기"
          >
            <ExternalLink size={14} />
            <span>열기</span>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onCopy();
            }}
            className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded transition-colors"
            title="URL 복사"
          >
            <Copy size={14} />
            <span>복사</span>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded transition-colors"
            title="수정"
          >
            <Pencil size={14} />
            <span>수정</span>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 text-xs text-red-500 hover:bg-red-50 rounded transition-colors"
            title="삭제"
          >
            <Trash2 size={14} />
            <span>삭제</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default TemplateCard;
