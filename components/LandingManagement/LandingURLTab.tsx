import React, { useState, useCallback } from 'react';
import { Plus, Check } from 'lucide-react';
import { Team, LandingTemplate } from '../../types';
import TemplateCard from './TemplateCard';
import TemplateModal from './TemplateModal';

interface LandingURLTabProps {
  teams: Team[];
  templates: LandingTemplate[];
  onAddTemplate: (template: Omit<LandingTemplate, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateTemplate: (template: LandingTemplate) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
}

const LandingURLTab: React.FC<LandingURLTabProps> = ({
  teams,
  templates,
  onAddTemplate,
  onUpdateTemplate,
  onDeleteTemplate,
}) => {
  const [selectedTemplate, setSelectedTemplate] = useState<LandingTemplate | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Get team name by ID
  const getTeamName = (teamId?: string) => {
    if (!teamId) return undefined;
    return teams.find(t => t.id === teamId)?.name;
  };

  // Generate URL for a template
  const generateUrl = useCallback((template: LandingTemplate) => {
    const baseUrl = window.location.origin + window.location.pathname;
    const params = new URLSearchParams();
    if (template.source) params.set('source', template.source);
    if (template.title) params.set('title', template.title);
    if (template.description) params.set('desc', template.description);
    const queryString = params.toString();
    return `${baseUrl}#/landing${queryString ? '?' + queryString : ''}`;
  }, []);

  // Copy URL to clipboard
  const handleCopyUrl = useCallback(async (template: LandingTemplate) => {
    try {
      await navigator.clipboard.writeText(generateUrl(template));
      setCopiedId(template.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  }, [generateUrl]);

  // Open URL in new tab
  const handleOpenUrl = useCallback((template: LandingTemplate) => {
    window.open(generateUrl(template), '_blank');
  }, [generateUrl]);

  // Handle delete from card
  const handleDeleteFromCard = useCallback(async (template: LandingTemplate) => {
    if (window.confirm(`"${template.name}" 템플릿을 삭제하시겠습니까?`)) {
      await onDeleteTemplate(template.id);
    }
  }, [onDeleteTemplate]);

  // Open modal for creating new template
  const handleCreateNew = () => {
    setSelectedTemplate(null);
    setIsModalOpen(true);
  };

  // Open modal for viewing/editing existing template
  const handleCardClick = (template: LandingTemplate) => {
    setSelectedTemplate(template);
    setIsModalOpen(true);
  };

  // Close modal
  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedTemplate(null);
  };

  return (
    <div className="space-y-6">
      {/* Header with count */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">
          총 {templates.length}개의 템플릿
        </p>
      </div>

      {/* Card Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {/* New Template Card - 모바일: 가로형, 데스크톱: 세로형 */}
        <div
          onClick={handleCreateNew}
          className="bg-white border-2 border-dashed border-slate-300 rounded-xl overflow-hidden cursor-pointer
                     hover:border-blue-400 hover:bg-blue-50/30 transition-all duration-200 group
                     flex flex-row sm:flex-col items-center sm:justify-center min-h-[56px] sm:min-h-[140px]"
        >
          {/* 모바일: 얇은 색상 띠, 데스크톱: 아이콘 */}
          <div className="w-2 shrink-0 h-full bg-slate-200 group-hover:bg-blue-300 sm:w-auto sm:h-auto sm:bg-transparent sm:mb-2 transition-colors">
            <div className="hidden sm:flex w-10 h-10 bg-slate-100 rounded-full items-center justify-center
                            group-hover:bg-blue-100 transition-colors">
              <Plus size={20} className="text-slate-400 group-hover:text-blue-500 transition-colors" />
            </div>
          </div>
          <div className="flex-1 sm:flex-none flex items-center sm:block sm:text-center px-3 sm:px-0">
            <Plus size={16} className="sm:hidden text-slate-400 group-hover:text-blue-500 mr-2" />
            <div>
              <span className="text-slate-500 text-sm font-medium group-hover:text-blue-600 transition-colors block">
                새 템플릿
              </span>
              <span className="text-[10px] text-slate-400 block">
                클릭하여 생성
              </span>
            </div>
          </div>
        </div>

        {/* Template Cards */}
        {templates.map(template => (
          <TemplateCard
            key={template.id}
            template={template}
            teamName={getTeamName(template.teamId)}
            onClick={() => handleCardClick(template)}
            onCopy={() => handleCopyUrl(template)}
            onOpen={() => handleOpenUrl(template)}
            onEdit={() => handleCardClick(template)}
            onDelete={() => handleDeleteFromCard(template)}
          />
        ))}
      </div>

      {/* Empty State (when no templates, shows below the "new" card) */}
      {templates.length === 0 && (
        <div className="text-center py-8">
          <p className="text-slate-500">아직 저장된 템플릿이 없습니다</p>
          <p className="text-sm text-slate-400 mt-1">
            위의 "새 템플릿 만들기" 카드를 클릭하여 첫 번째 템플릿을 만들어보세요
          </p>
        </div>
      )}

      {/* Modal */}
      <TemplateModal
        isOpen={isModalOpen}
        template={selectedTemplate}
        teams={teams}
        onClose={handleCloseModal}
        onSave={onAddTemplate}
        onUpdate={onUpdateTemplate}
        onDelete={onDeleteTemplate}
      />
    </div>
  );
};

export default LandingURLTab;
