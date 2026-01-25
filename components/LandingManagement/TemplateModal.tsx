import React, { useState, useMemo, useEffect } from 'react';
import { X, Copy, ExternalLink, Trash2, Check, Globe, Save, CheckCircle2, AlertTriangle, Palette } from 'lucide-react';
import { Team, LandingTemplate } from '../../types';
import { useModalBackButton } from '../../hooks/useModalBackButton';

type ModalMode = 'view' | 'edit' | 'create';
type SettingsTab = 'basic' | 'theme' | 'modal';

// 테마 색상 프리셋
const THEME_PRESETS = [
  { key: 'blue', label: '블루', gradient: 'from-blue-500 to-indigo-700', button: 'bg-blue-600 hover:bg-blue-700', color: '#3b82f6' },
  { key: 'emerald', label: '에메랄드', gradient: 'from-emerald-500 to-teal-700', button: 'bg-emerald-600 hover:bg-emerald-700', color: '#10b981' },
  { key: 'violet', label: '바이올렛', gradient: 'from-violet-500 to-purple-700', button: 'bg-violet-600 hover:bg-violet-700', color: '#8b5cf6' },
  { key: 'rose', label: '로즈', gradient: 'from-rose-500 to-pink-700', button: 'bg-rose-600 hover:bg-rose-700', color: '#f43f5e' },
  { key: 'amber', label: '앰버', gradient: 'from-amber-500 to-orange-700', button: 'bg-amber-600 hover:bg-amber-700', color: '#f59e0b' },
  { key: 'cyan', label: '시안', gradient: 'from-cyan-500 to-blue-700', button: 'bg-cyan-600 hover:bg-cyan-700', color: '#06b6d4' },
  { key: 'slate', label: '슬레이트', gradient: 'from-slate-600 to-slate-900', button: 'bg-slate-700 hover:bg-slate-800', color: '#475569' },
  { key: 'custom', label: '커스텀', gradient: null, button: null, color: null },
] as const;

interface TemplateModalProps {
  isOpen: boolean;
  template: LandingTemplate | null; // null = create mode
  teams: Team[];
  onClose: () => void;
  onSave: (data: Omit<LandingTemplate, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdate?: (template: LandingTemplate) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

interface FormData {
  name: string;
  source: string;
  title: string;
  description: string;
  teamId: string;
  // 테마 색상
  themeColor: string;
  customColor: string;
  // 모달 커스터마이징
  successTitle: string;
  successMessage: string;
  duplicateTitle: string;
  duplicateMessage: string;
}

const TemplateModal: React.FC<TemplateModalProps> = ({
  isOpen,
  template,
  teams,
  onClose,
  onSave,
  onUpdate,
  onDelete,
}) => {
  const [mode, setMode] = useState<ModalMode>('edit');
  const [activeTab, setActiveTab] = useState<SettingsTab>('basic');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [mobileView, setMobileView] = useState<'form' | 'preview'>('form');

  const [form, setForm] = useState<FormData>({
    name: '',
    source: '',
    title: '빠른 대출 상담',
    description: '정보를 입력하시면 5분 내로 연락드립니다.',
    teamId: '',
    themeColor: 'blue',
    customColor: '#3b82f6',
    successTitle: '접수 완료',
    successMessage: '빠른 시일 내에 연락드리겠습니다.',
    duplicateTitle: '이미 등록된 연락처',
    duplicateMessage: '담당자가 확인 후 연락드리겠습니다.',
  });

  // 모바일 뒤로가기 버튼으로 모달 닫기
  useModalBackButton({
    isOpen,
    onClose,
    modalId: 'template-modal',
  });

  // Reset form when template changes or modal opens
  useEffect(() => {
    if (isOpen) {
      if (template) {
        setForm({
          name: template.name,
          source: template.source,
          title: template.title,
          description: template.description,
          teamId: template.teamId || '',
          themeColor: template.themeColor || 'blue',
          customColor: template.customColor || '#3b82f6',
          successTitle: template.successTitle || '접수 완료',
          successMessage: template.successMessage || '빠른 시일 내에 연락드리겠습니다.',
          duplicateTitle: template.duplicateTitle || '이미 등록된 연락처',
          duplicateMessage: template.duplicateMessage || '담당자가 확인 후 연락드리겠습니다.',
        });
        setMode('edit');
      } else {
        setForm({
          name: '',
          source: '',
          title: '빠른 대출 상담',
          description: '정보를 입력하시면 5분 내로 연락드립니다.',
          teamId: '',
          themeColor: 'blue',
          customColor: '#3b82f6',
          successTitle: '접수 완료',
          successMessage: '빠른 시일 내에 연락드리겠습니다.',
          duplicateTitle: '이미 등록된 연락처',
          duplicateMessage: '담당자가 확인 후 연락드리겠습니다.',
        });
        setSelectedMemberId('');
        setMode('create');
      }
    }
  }, [isOpen, template]);

  // ESC 키로 모달 닫기
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Get selected team's members
  const selectedTeam = useMemo(() => {
    return teams.find(t => t.id === form.teamId);
  }, [teams, form.teamId]);

  // 현재 선택된 테마 색상 정보
  const currentTheme = useMemo(() => {
    const preset = THEME_PRESETS.find(p => p.key === form.themeColor);
    if (preset && preset.gradient) {
      return {
        gradient: preset.gradient,
        button: preset.button,
      };
    }
    // 커스텀 색상일 경우
    return {
      gradient: null,
      button: null,
      customColor: form.customColor,
    };
  }, [form.themeColor, form.customColor]);

  // Auto-fill source when team/member selected (create mode only)
  const handleTeamChange = (teamId: string) => {
    setForm(prev => ({ ...prev, teamId }));
    setSelectedMemberId('');
    const team = teams.find(t => t.id === teamId);
    if (team && mode === 'create') {
      const newSource = `${team.name}_기본접수`;
      setForm(prev => ({ ...prev, teamId, source: newSource, name: newSource }));
    } else {
      setForm(prev => ({ ...prev, teamId }));
    }
  };

  const handleMemberChange = (memberId: string) => {
    setSelectedMemberId(memberId);
    const team = teams.find(t => t.id === form.teamId);
    const member = team?.members.find(m => m.id === memberId);
    if (team && member && mode === 'create') {
      const newSource = `${team.name}_${member.name}`;
      setForm(prev => ({ ...prev, source: newSource, name: newSource }));
    }
  };

  const handleSourceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setForm(prev => ({ ...prev, source: value, name: value }));
  };

  // Generate URL
  const generatedUrl = useMemo(() => {
    const baseUrl = window.location.origin + window.location.pathname;
    const params = new URLSearchParams();
    if (form.source) params.set('source', form.source);
    if (form.title) params.set('title', form.title);
    if (form.description) params.set('desc', form.description);
    // 테마 색상 파라미터
    if (form.themeColor && form.themeColor !== 'blue') {
      params.set('theme', form.themeColor);
      if (form.themeColor === 'custom' && form.customColor) {
        params.set('color', form.customColor.replace('#', ''));
      }
    }
    // 모달 커스터마이징 파라미터
    if (form.successTitle && form.successTitle !== '접수 완료') params.set('successTitle', form.successTitle);
    if (form.successMessage && form.successMessage !== '빠른 시일 내에 연락드리겠습니다.') params.set('successMsg', form.successMessage);
    if (form.duplicateTitle && form.duplicateTitle !== '이미 등록된 연락처') params.set('dupTitle', form.duplicateTitle);
    if (form.duplicateMessage && form.duplicateMessage !== '담당자가 확인 후 연락드리겠습니다.') params.set('dupMsg', form.duplicateMessage);
    const queryString = params.toString();
    return `${baseUrl}#/landing${queryString ? '?' + queryString : ''}`;
  }, [form.source, form.title, form.description, form.themeColor, form.customColor, form.successTitle, form.successMessage, form.duplicateTitle, form.duplicateMessage]);

  // Copy URL to clipboard
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  // Open in new tab
  const handleOpenNewTab = () => {
    window.open(generatedUrl, '_blank');
  };

  // Save (create) or update
  const handleSave = async () => {
    if (!form.teamId) {
      alert('팀을 선택해주세요.');
      return;
    }
    if (!form.source.trim()) return;

    // Ensure name is present (fallback to source if empty)
    const nameToSave = form.name.trim() || form.source.trim();

    setSaving(true);
    try {
      if (mode === 'create') {
        await onSave({
          name: nameToSave,
          source: form.source,
          title: form.title,
          description: form.description,
          teamId: form.teamId || undefined,
          themeColor: form.themeColor || 'blue',
          customColor: form.themeColor === 'custom' ? form.customColor : undefined,
          successTitle: form.successTitle || undefined,
          successMessage: form.successMessage || undefined,
          duplicateTitle: form.duplicateTitle || undefined,
          duplicateMessage: form.duplicateMessage || undefined,
        });
        onClose();
      } else if (mode === 'edit' && template && onUpdate) {
        await onUpdate({
          ...template,
          name: nameToSave,
          source: form.source,
          title: form.title,
          description: form.description,
          teamId: form.teamId || undefined,
          themeColor: form.themeColor || 'blue',
          customColor: form.themeColor === 'custom' ? form.customColor : undefined,
          successTitle: form.successTitle || undefined,
          successMessage: form.successMessage || undefined,
          duplicateTitle: form.duplicateTitle || undefined,
          duplicateMessage: form.duplicateMessage || undefined,
          updatedAt: new Date().toISOString(),
        });
        onClose();
      }
    } catch (err) {
      console.error('Failed to save template:', err);
    } finally {
      setSaving(false);
    }
  };

  // Delete
  const handleDelete = async () => {
    if (!template || !onDelete) return;

    setDeleting(true);
    try {
      await onDelete(template.id);
      onClose();
    } catch (err) {
      console.error('Failed to delete template:', err);
    } finally {
      setDeleting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-semibold text-slate-800">
              {mode === 'create' ? '새 템플릿 만들기' : '템플릿 수정'}
            </h2>
            {template?.teamId && (
              <span className="inline-flex items-center px-2 py-0.5 text-xs bg-blue-50 text-blue-600 rounded">
                {teams.find(t => t.id === template.teamId)?.name}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Mobile View Toggle - md 미만에서만 표시 */}
        <div className="md:hidden flex border-b border-slate-200">
          <button
            onClick={() => setMobileView('form')}
            className={`flex-1 py-3 text-sm font-medium transition-colors ${
              mobileView === 'form'
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50/50'
                : 'text-slate-500'
            }`}
          >
            설정
          </button>
          <button
            onClick={() => setMobileView('preview')}
            className={`flex-1 py-3 text-sm font-medium transition-colors ${
              mobileView === 'preview'
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50/50'
                : 'text-slate-500'
            }`}
          >
            미리보기
          </button>
        </div>

        {/* Content - 2 Columns */}
        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">

          {/* Left Column: Preview Area */}
          <div className={`w-full md:w-5/12 bg-slate-100 p-4 md:p-6 overflow-y-auto flex-col items-center justify-start md:justify-center border-r border-slate-200 ${mobileView === 'form' ? 'hidden md:flex' : 'flex'}`}>
            <h3 className="text-sm font-medium text-slate-500 mb-4">
              {activeTab === 'modal' ? '완료 모달 미리보기' : '랜딩페이지 미리보기'}
            </h3>

            {activeTab !== 'modal' ? (
              /* Landing Page Preview */
              <>
                <div className="border border-slate-300 rounded-2xl overflow-hidden shadow-xl w-full max-w-[320px] bg-white">
                  {/* Fake Phone Header */}
                  <div className="bg-slate-800 h-6 w-full flex items-center justify-center gap-1">
                    <div className="w-10 h-3 bg-black rounded-full"></div>
                  </div>

                  {/* URL Bar */}
                  <div className="bg-slate-50 px-3 py-2 flex items-center gap-1 text-[10px] text-slate-400 border-b border-slate-100">
                    <Globe size={10} />
                    <span className="truncate flex-1">{window.location.host}/...</span>
                  </div>

                  {/* Landing Page Content */}
                  <div
                    className={`p-4 min-h-[320px] md:min-h-[400px] ${currentTheme.gradient ? `bg-gradient-to-br ${currentTheme.gradient}` : ''}`}
                    style={!currentTheme.gradient ? { background: `linear-gradient(to bottom right, ${form.customColor}, ${form.customColor}dd)` } : undefined}
                  >
                    <div className="bg-white rounded-lg p-4 shadow-lg mt-4">
                      {/* Preview Header */}
                      <div className="text-center mb-6">
                        <h4 className="text-lg font-bold text-slate-900 mb-2 leading-tight">
                          {form.title || '빠른 대출 상담'}
                        </h4>
                        <p className="text-xs text-slate-500">
                          {form.description || '정보를 입력하시면 5분 내로 연락드립니다.'}
                        </p>
                      </div>

                      {/* Preview Form (disabled) */}
                      <div className="space-y-4">
                        <div>
                          <label className="block text-[10px] font-medium text-gray-500 mb-1">연락처</label>
                          <div className="w-full border-gray-200 rounded-md p-2 text-sm border bg-gray-50 text-gray-400 text-center">
                            010-0000-0000
                          </div>
                        </div>
                        <button
                          disabled
                          className={`w-full text-white font-medium py-3 rounded-md text-sm opacity-90 shadow-md ${currentTheme.button || ''}`}
                          style={!currentTheme.button ? { backgroundColor: form.customColor } : undefined}
                        >
                          무료 상담 신청하기
                        </button>
                      </div>

                      {/* Preview Footer */}
                      <p className="text-[10px] text-gray-400 mt-6 text-center">
                        귀하의 정보는 암호화되어 안전하게 처리됩니다.
                      </p>
                    </div>
                  </div>
                </div>

                {/* URL Actions - 데스크톱: 미리보기 아래, 모바일: 하단 고정 */}
                <div className="hidden md:flex mt-6 flex-col gap-2 w-full max-w-[320px]">
                  <button
                    onClick={handleCopy}
                    className={`flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-medium transition-all text-sm w-full ${copied
                      ? 'bg-green-500 text-white'
                      : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                  >
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                    {copied ? '링크 복사됨' : '링크 복사'}
                  </button>
                  <button
                    onClick={handleOpenNewTab}
                    className="flex items-center justify-center gap-2 px-4 py-2 text-slate-500 hover:text-blue-600 text-sm transition-colors"
                  >
                    <ExternalLink size={14} />
                    새 탭에서 실제 화면 보기
                  </button>
                </div>

                {/* Mobile: 하단 고정 URL 버튼 */}
                <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 p-4 flex gap-2 shadow-lg z-10">
                  <button
                    onClick={handleCopy}
                    className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg font-medium transition-all text-sm ${copied
                      ? 'bg-green-500 text-white'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                      }`}
                  >
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                    {copied ? '복사됨' : '링크 복사'}
                  </button>
                  <button
                    onClick={handleOpenNewTab}
                    className="flex items-center justify-center gap-2 px-4 py-3 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg text-sm transition-colors"
                  >
                    <ExternalLink size={16} />
                    새 탭
                  </button>
                </div>
              </>
            ) : (
              /* Modal Previews */
              <div className="space-y-6 w-full max-w-[320px]">
                {/* Success Modal Preview */}
                <div>
                  <p className="text-xs text-slate-500 mb-2 text-center">✅ 신규 접수 성공 시</p>
                  <div className="bg-white rounded-xl shadow-lg p-6 text-center border border-slate-200">
                    <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                      <CheckCircle2 className="w-7 h-7 text-green-600" />
                    </div>
                    <h4 className="text-lg font-bold text-gray-800 mb-1">
                      {form.successTitle || '접수 완료'}
                    </h4>
                    <p className="text-gray-600 text-sm">
                      {form.successMessage || '빠른 시일 내에 연락드리겠습니다.'}
                    </p>
                    <button
                      disabled
                      className={`mt-4 w-full text-white font-medium py-2 rounded-lg text-sm opacity-90 ${currentTheme.button || ''}`}
                      style={!currentTheme.button ? { backgroundColor: form.customColor } : undefined}
                    >
                      확인
                    </button>
                  </div>
                </div>

                {/* Duplicate Modal Preview */}
                <div>
                  <p className="text-xs text-slate-500 mb-2 text-center">⚠️ 중복 연락처 발견 시</p>
                  <div className="bg-white rounded-xl shadow-lg p-6 text-center border border-slate-200">
                    <div className="w-14 h-14 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-3">
                      <AlertTriangle className="w-7 h-7 text-yellow-600" />
                    </div>
                    <h4 className="text-lg font-bold text-gray-800 mb-1">
                      {form.duplicateTitle || '이미 등록된 연락처'}
                    </h4>
                    <p className="text-gray-600 text-sm">
                      {form.duplicateMessage || '담당자가 확인 후 연락드리겠습니다.'}
                    </p>
                    <button
                      disabled
                      className={`mt-4 w-full text-white font-medium py-2 rounded-lg text-sm opacity-90 ${currentTheme.button || ''}`}
                      style={!currentTheme.button ? { backgroundColor: form.customColor } : undefined}
                    >
                      확인
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Edit Form */}
          <div className={`w-full md:w-7/12 flex-col overflow-hidden ${mobileView === 'preview' ? 'hidden md:flex' : 'flex'}`}>
            {/* Tab Navigation */}
            <div className="flex border-b border-slate-200 bg-white px-6 pt-4">
              <button
                onClick={() => setActiveTab('basic')}
                className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${activeTab === 'basic'
                    ? 'text-blue-600 border-blue-600'
                    : 'text-slate-500 border-transparent hover:text-slate-700 hover:border-slate-300'
                  }`}
              >
                기본 설정
              </button>
              <button
                onClick={() => setActiveTab('theme')}
                className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${activeTab === 'theme'
                    ? 'text-blue-600 border-blue-600'
                    : 'text-slate-500 border-transparent hover:text-slate-700 hover:border-slate-300'
                  }`}
              >
                테마 색상
              </button>
              <button
                onClick={() => setActiveTab('modal')}
                className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${activeTab === 'modal'
                    ? 'text-blue-600 border-blue-600'
                    : 'text-slate-500 border-transparent hover:text-slate-700 hover:border-slate-300'
                  }`}
              >
                완료 모달
              </button>
            </div>

            {/* Form Content */}
            <div className="flex-1 p-6 overflow-y-auto">
              <div className="max-w-xl mx-auto space-y-6">
                {activeTab === 'basic' ? (
                  /* Basic Settings Tab */
                  <>
                    <div className="space-y-4">
                      <h3 className="text-lg font-semibold text-slate-800 border-b border-slate-100 pb-2">
                        접수처 정보
                      </h3>

                      {/* Team Selection */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">
                            연결 팀 <span className="text-red-500">*</span>
                          </label>
                          <select
                            value={form.teamId}
                            onChange={(e) => handleTeamChange(e.target.value)}
                            className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                              !form.teamId ? 'border-red-300 bg-red-50' : 'border-slate-300'
                            }`}
                          >
                            <option value="">팀을 선택하세요 (필수)</option>
                            {teams.map(team => (
                              <option key={team.id} value={team.id}>{team.name}</option>
                            ))}
                          </select>
                        </div>

                        {/* Member Selection (only in create mode for auto-gen) */}
                        {mode === 'create' && selectedTeam && selectedTeam.members.length > 0 && (
                          <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">
                              담당자 선택 <span className="text-slate-400">(자동완성용)</span>
                            </label>
                            <select
                              value={selectedMemberId}
                              onChange={(e) => handleMemberChange(e.target.value)}
                              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            >
                              <option value="">담당자 선택...</option>
                              {selectedTeam.members.map(member => (
                                <option key={member.id} value={member.id}>{member.name}</option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>

                      {/* Source (Also acts as Name) */}
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          접수처 이름 (Source) <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={form.source}
                          onChange={handleSourceChange}
                          placeholder="예: 1팀_홍길동, 네이버광고"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                        />
                        <p className="text-xs text-slate-500 mt-1">
                          이 이름이 템플릿 목록에도 표시됩니다. 고객 유입 경로를 식별하는 중요한 값입니다.
                        </p>
                      </div>
                    </div>

                    <div className="space-y-4 pt-4">
                      <h3 className="text-lg font-semibold text-slate-800 border-b border-slate-100 pb-2">
                        페이지 내용
                      </h3>

                      {/* Title */}
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          메인 타이틀
                        </label>
                        <input
                          type="text"
                          value={form.title}
                          onChange={(e) => setForm(prev => ({ ...prev, title: e.target.value }))}
                          placeholder="빠른 대출 상담"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                      </div>

                      {/* Description */}
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          서브 텍스트 (설명)
                        </label>
                        <textarea
                          value={form.description}
                          onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))}
                          placeholder="정보를 입력하시면 5분 내로 연락드립니다."
                          rows={3}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                        />
                      </div>
                    </div>
                  </>
                ) : activeTab === 'theme' ? (
                  /* Theme Color Tab */
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-2">
                      <Palette size={18} className="text-slate-500" />
                      테마 색상
                    </h3>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-3">
                        색상 선택
                      </label>
                      <div className="grid grid-cols-4 gap-3">
                        {THEME_PRESETS.map((preset) => (
                          <button
                            key={preset.key}
                            type="button"
                            onClick={() => setForm(prev => ({ ...prev, themeColor: preset.key }))}
                            className={`relative flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all ${
                              form.themeColor === preset.key
                                ? 'border-blue-500 bg-blue-50 shadow-md'
                                : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {preset.key === 'custom' ? (
                              <div
                                className="w-8 h-8 rounded-full border-2 border-dashed border-slate-300 flex items-center justify-center"
                                style={form.themeColor === 'custom' ? { backgroundColor: form.customColor, borderStyle: 'solid', borderColor: form.customColor } : undefined}
                              >
                                {form.themeColor !== 'custom' && <Palette size={14} className="text-slate-400" />}
                              </div>
                            ) : (
                              <div
                                className={`w-8 h-8 rounded-full bg-gradient-to-br ${preset.gradient} shadow-sm`}
                              />
                            )}
                            <span className="text-xs font-medium text-slate-600">{preset.label}</span>
                            {form.themeColor === preset.key && (
                              <div className="absolute -top-1 -right-1 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
                                <Check size={12} className="text-white" />
                              </div>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Custom Color Picker */}
                    {form.themeColor === 'custom' && (
                      <div className="bg-slate-50 rounded-lg p-4">
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          커스텀 색상 선택
                        </label>
                        <div className="flex items-center gap-3">
                          <input
                            type="color"
                            value={form.customColor}
                            onChange={(e) => setForm(prev => ({ ...prev, customColor: e.target.value }))}
                            className="w-12 h-12 rounded-lg cursor-pointer border-2 border-slate-200"
                          />
                          <input
                            type="text"
                            value={form.customColor}
                            onChange={(e) => {
                              const value = e.target.value;
                              if (/^#[0-9A-Fa-f]{0,6}$/.test(value)) {
                                setForm(prev => ({ ...prev, customColor: value }));
                              }
                            }}
                            placeholder="#3b82f6"
                            className="flex-1 px-3 py-2 border border-slate-300 rounded-lg font-mono text-sm"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Modal Settings Tab */
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-lg font-semibold text-slate-800 border-b border-slate-100 pb-2 mb-2">
                        완료 팝업 문구 설정
                      </h3>
                      <p className="text-sm text-slate-500">
                        상담 신청 후 고객에게 표시되는 팝업의 제목과 메시지를 커스터마이징할 수 있습니다.
                      </p>
                    </div>

                    {/* Success Modal */}
                    <div className="bg-green-50 rounded-lg p-5 space-y-4">
                      <p className="text-sm font-semibold text-green-700">✅ 신규 접수 성공 시</p>
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">제목</label>
                          <input
                            type="text"
                            value={form.successTitle}
                            onChange={(e) => setForm(prev => ({ ...prev, successTitle: e.target.value }))}
                            placeholder="접수 완료"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 text-sm bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">메시지</label>
                          <input
                            type="text"
                            value={form.successMessage}
                            onChange={(e) => setForm(prev => ({ ...prev, successMessage: e.target.value }))}
                            placeholder="빠른 시일 내에 연락드리겠습니다."
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 text-sm bg-white"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Duplicate Modal */}
                    <div className="bg-yellow-50 rounded-lg p-5 space-y-4">
                      <p className="text-sm font-semibold text-yellow-700">⚠️ 중복 연락처 발견 시</p>
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">제목</label>
                          <input
                            type="text"
                            value={form.duplicateTitle}
                            onChange={(e) => setForm(prev => ({ ...prev, duplicateTitle: e.target.value }))}
                            placeholder="이미 등록된 연락처"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500 text-sm bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">메시지</label>
                          <input
                            type="text"
                            value={form.duplicateMessage}
                            onChange={(e) => setForm(prev => ({ ...prev, duplicateMessage: e.target.value }))}
                            placeholder="담당자가 확인 후 연락드리겠습니다."
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500 text-sm bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions - 모바일 미리보기 탭에서는 숨김 */}
        <div className={`px-6 py-4 border-t border-slate-200 bg-slate-50 items-center justify-between ${mobileView === 'preview' ? 'hidden md:flex' : 'flex'}`}>
          <div className="flex items-center gap-2">
            {mode === 'edit' && onDelete && (
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex items-center gap-2 px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 text-sm"
              >
                <Trash2 size={16} />
                {deleting ? '삭제 중...' : '템플릿 삭제'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              취소
            </button>
            <button
              onClick={handleSave}
              disabled={!form.teamId || !form.source.trim() || saving}
              className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors shadow-sm"
            >
              <Save size={18} />
              {saving ? '저장 중...' : '저장 완료'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TemplateModal;
