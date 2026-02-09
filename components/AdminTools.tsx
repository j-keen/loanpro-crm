import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Customer, SiteBranding, LoginHistoryRecord, ParsedUserAgent } from '../types';
import { Download, Database, ShieldAlert, Shield, Check, X, Globe, Image, Trash2, Upload, Loader2, Settings, Layout, Lock, Monitor, Smartphone, Tablet, RefreshCw, Users, Pencil, Eye } from 'lucide-react';
import { useGlobalSettings } from '../hooks/useGlobalSettings';
import { supabase } from '../lib/supabase';
import Login from './Login';
import Sidebar from './Sidebar';
import { UAParser } from 'ua-parser-js';

// Live Preview Component
interface LivePreviewProps {
  branding: SiteBranding;
  isMobile?: boolean;
}

const LivePreview: React.FC<LivePreviewProps> = ({ branding, isMobile = false }) => {
  const [activeTab, setActiveTab] = useState<'login' | 'dashboard'>('login');

  return (
    <div className="flex flex-col h-full border border-gray-200 rounded-lg overflow-hidden shadow-sm bg-gray-50">
      <div className="flex border-b border-gray-200 bg-white">
        <button
          onClick={() => setActiveTab('login')}
          className={`flex items-center gap-2 px-3 py-2 md:px-6 md:py-3 text-xs md:text-sm font-medium transition-colors ${activeTab === 'login'
            ? 'border-b-2 border-blue-600 text-blue-600'
            : 'text-gray-500 hover:text-gray-700'
            }`}
        >
          <Lock size={14} className="md:w-4 md:h-4" /> 로그인
        </button>
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex items-center gap-2 px-3 py-2 md:px-6 md:py-3 text-xs md:text-sm font-medium transition-colors ${activeTab === 'dashboard'
            ? 'border-b-2 border-blue-600 text-blue-600'
            : 'text-gray-500 hover:text-gray-700'
            }`}
        >
          <Layout size={14} className="md:w-4 md:h-4" /> 대시보드
        </button>
      </div>

      <div className={`flex-1 overflow-hidden relative bg-gray-100 flex items-center justify-center ${isMobile ? 'p-2' : 'p-4'}`}>
        {/* 스케일링을 사용하여 전체 화면을 축소해서 보여줌 */}
        <div className="relative w-full h-full bg-white shadow-lg overflow-hidden rounded-lg border border-gray-200">

          {activeTab === 'login' && (
            <div className={`absolute inset-0 overflow-y-auto transform origin-top-left pointer-events-none
              ${isMobile ? 'scale-[0.45] w-[222%] h-[222%]' : 'scale-[0.6] w-[166.66%] h-[166.66%]'}`}>
              {/* Login 컴포넌트는 전체 화면을 차지하므로 컨테이너 크기를 강제로 맞춤 */}
              <Login onLogin={async () => { }} previewBranding={branding} />
            </div>
          )}

          {activeTab === 'dashboard' && (
            <div className={`absolute inset-0 flex transform origin-top-left pointer-events-none
              ${isMobile ? 'scale-[0.45] w-[222%] h-[222%]' : 'scale-[0.6] w-[166.66%] h-[166.66%]'}`}>
              <Sidebar
                branding={branding}
                profile={{ id: 'preview', name: '홍길동', role: 'Manager', teamId: 't1' }}
                onSignOut={async () => { }}
                canAccessLandingManagement={true}
                canAccessTeamManagement={true}
                canAccessAdminTools={true}
                previewBranding={branding}
              />
              <div className="flex-1 bg-gray-50 p-8">
                <header className="mb-8">
                  <h1 className="text-2xl font-bold text-slate-800">대시보드</h1>
                  <p className="text-slate-500">오늘의 업무 현황입니다.</p>
                </header>
                <div className="grid grid-cols-3 gap-6">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 h-32 animate-pulse" />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 오버레이 (클릭 방지) */}
          <div className="absolute inset-0 z-10" />
        </div>
      </div>
    </div>
  );
};

interface AdminToolsProps {
  customers: Customer[];
  userId?: string;
}

// Supabase Storage에 파일 업로드
async function uploadBrandingFile(file: File, type: 'logo' | 'favicon'): Promise<string> {
  const fileExt = file.name.split('.').pop();
  const fileName = `${type}.${fileExt}`;
  const filePath = fileName;

  // 기존 파일 삭제 (덮어쓰기)
  await supabase.storage.from('branding').remove([filePath]);

  const { error } = await supabase.storage
    .from('branding')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true,
    });

  if (error) throw error;

  // Public URL 반환
  const { data } = supabase.storage.from('branding').getPublicUrl(filePath);
  // 캐시 무효화를 위해 타임스탬프 추가
  return `${data.publicUrl}?t=${Date.now()}`;
}

// Supabase Storage에서 파일 삭제
async function deleteBrandingFile(type: 'logo' | 'favicon'): Promise<void> {
  // 확장자를 모르므로 가능한 모든 파일 삭제 시도
  const extensions = ['png', 'jpg', 'jpeg', 'svg', 'ico', 'webp'];
  const filePaths = extensions.map(ext => `${type}.${ext}`);

  await supabase.storage.from('branding').remove(filePaths);
}

const AdminTools: React.FC<AdminToolsProps> = ({ customers, userId }) => {
  const { branding, saveBranding, saving, loading } = useGlobalSettings();

  // 로컬 폼 상태
  const [formBranding, setFormBranding] = useState<SiteBranding>({
    siteName: 'LoanPro CRM',
    pageTitle: 'LoanPro CRM',
    logoUrl: null,
    faviconUrl: null,
  });
  const [uploading, setUploading] = useState<'logo' | 'favicon' | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [mobileView, setMobileView] = useState<'edit' | 'preview'>('edit');

  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);

  // branding이 로드되면 폼에 반영
  useEffect(() => {
    if (branding) {
      setFormBranding(branding);
    }
  }, [branding]);

  // 파일 업로드 핸들러
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'logo' | 'favicon') => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 파일 크기 제한 (5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('파일 크기는 5MB 이하여야 합니다.');
      return;
    }

    // 파일 타입 검증
    const validTypes = type === 'logo'
      ? ['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp']
      : ['image/png', 'image/x-icon', 'image/vnd.microsoft.icon', 'image/ico', 'image/svg+xml'];

    if (!validTypes.includes(file.type) && !file.name.endsWith('.ico')) {
      alert(type === 'logo'
        ? '로고는 PNG, JPG, SVG, WebP 형식만 가능합니다.'
        : '파비콘은 ICO, PNG, SVG 형식만 가능합니다.');
      return;
    }

    try {
      setUploading(type);
      const url = await uploadBrandingFile(file, type);
      setFormBranding(prev => ({
        ...prev,
        [type === 'logo' ? 'logoUrl' : 'faviconUrl']: url,
      }));
    } catch (err) {
      console.error(`Failed to upload ${type}:`, err);
      alert(`${type === 'logo' ? '로고' : '파비콘'} 업로드에 실패했습니다.`);
    } finally {
      setUploading(null);
      // input 초기화
      if (type === 'logo' && logoInputRef.current) {
        logoInputRef.current.value = '';
      } else if (faviconInputRef.current) {
        faviconInputRef.current.value = '';
      }
    }
  };

  // 파일 삭제 핸들러
  const handleFileDelete = async (type: 'logo' | 'favicon') => {
    try {
      setUploading(type);
      await deleteBrandingFile(type);
      setFormBranding(prev => ({
        ...prev,
        [type === 'logo' ? 'logoUrl' : 'faviconUrl']: null,
      }));
    } catch (err) {
      console.error(`Failed to delete ${type}:`, err);
    } finally {
      setUploading(null);
    }
  };

  // 브랜딩 저장
  const handleSaveBranding = async () => {
    try {
      await saveBranding(formBranding, userId);
      // 저장 성공 후 새로고침하여 변경사항 즉시 반영
      window.location.reload();
    } catch (err) {
      console.error('Failed to save branding:', err);
      alert('브랜딩 설정 저장에 실패했습니다.');
    }
  };

  const handleExport = () => {
    // CSV Export with UTF-8 BOM for Excel compatibility - 전체 필드 포함
    const headers = [
      'ID', '접수처', '분류', '상태', '이름', '생년월일', '전화번호', '주소',
      '보유대출', '신용점수', '직업', '급여', '재직기간', '필요자금', '대출목적',
      '연체여부', '면허여부', '보험여부', '카드여부',
      '접수일시', '수정일시', '담당팀ID', '담당자ID', '중복여부', '원본ID'
    ];
    const rows = customers.map(c => [
      c.id, c.source, c.category, c.status, c.name, c.birthDate, c.phone, c.address,
      c.existingLoanAmount, c.creditScore, c.jobTitle, c.salary, c.employmentTenure, c.neededAmount, c.loanPurpose,
      c.hasOverdue ? 'Y' : 'N', c.hasLicense ? 'Y' : 'N', c.hasInsurance ? 'Y' : 'N', c.hasCreditCard ? 'Y' : 'N',
      c.createdAt, c.updatedAt, c.assignedTeamId || '', c.assignedMemberId || '', c.isDuplicate ? 'Y' : 'N', c.originalId || ''
    ]);

    // Escape CSV values (handle commas, quotes, newlines)
    const escapeCSV = (value: any): string => {
      const str = String(value ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const csvRows = [
      headers.map(escapeCSV).join(','),
      ...rows.map(row => row.map(escapeCSV).join(','))
    ].join('\n');

    // Add UTF-8 BOM for Excel to recognize Korean characters
    const BOM = '\uFEFF';
    const csvContent = BOM + csvRows;

    // Create Blob with UTF-8 encoding
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "customer_data_export.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };


  // 탭 상태 (기본값: branding)
  const [activeTab, setActiveTab] = useState<'backup' | 'branding' | 'history' | 'permissions'>('branding');

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto">
      <h2 className="hidden md:flex text-2xl font-bold text-slate-800 mb-6 items-center gap-2">
        <ShieldAlert className="text-red-600" /> 최고 관리자 페이지
      </h2>

      {/* 탭 네비게이션 - 모바일: 2x2 그리드, 데스크탑: 가로 탭 */}
      <div className="grid grid-cols-2 gap-2 mb-4 md:flex md:border-b md:border-gray-200 md:mb-6 md:gap-0">
        <button
          onClick={() => setActiveTab('branding')}
          className={`flex flex-col items-center justify-center p-3 rounded-lg border transition-colors
            md:flex-row md:rounded-none md:border-0 md:border-b-2 md:px-4 md:py-2 md:relative
            ${activeTab === 'branding'
              ? 'border-purple-500 bg-purple-50 text-purple-600 md:bg-transparent md:border-b-purple-600'
              : 'border-gray-200 text-gray-500 hover:text-gray-700 hover:bg-gray-50 md:border-b-transparent md:hover:bg-transparent'
            }`}
        >
          <Globe size={18} className="md:mr-2" />
          <span className="text-xs mt-1 text-center md:text-sm md:mt-0">
            사이트<br className="md:hidden"/>설정
          </span>
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`flex flex-col items-center justify-center p-3 rounded-lg border transition-colors
            md:flex-row md:rounded-none md:border-0 md:border-b-2 md:px-4 md:py-2 md:relative
            ${activeTab === 'history'
              ? 'border-green-500 bg-green-50 text-green-600 md:bg-transparent md:border-b-green-600'
              : 'border-gray-200 text-gray-500 hover:text-gray-700 hover:bg-gray-50 md:border-b-transparent md:hover:bg-transparent'
            }`}
        >
          <Shield size={18} className="md:mr-2" />
          <span className="text-xs mt-1 text-center md:text-sm md:mt-0">
            로그인<br className="md:hidden"/>이력
          </span>
        </button>
        <button
          onClick={() => setActiveTab('backup')}
          className={`flex flex-col items-center justify-center p-3 rounded-lg border transition-colors
            md:flex-row md:rounded-none md:border-0 md:border-b-2 md:px-4 md:py-2 md:relative
            ${activeTab === 'backup'
              ? 'border-blue-500 bg-blue-50 text-blue-600 md:bg-transparent md:border-b-blue-600'
              : 'border-gray-200 text-gray-500 hover:text-gray-700 hover:bg-gray-50 md:border-b-transparent md:hover:bg-transparent'
            }`}
        >
          <Database size={18} className="md:mr-2" />
          <span className="text-xs mt-1 text-center md:text-sm md:mt-0">
            데이터<br className="md:hidden"/>백업
          </span>
        </button>
        <button
          onClick={() => setActiveTab('permissions')}
          className={`flex flex-col items-center justify-center p-3 rounded-lg border transition-colors
            md:flex-row md:rounded-none md:border-0 md:border-b-2 md:px-4 md:py-2 md:relative
            ${activeTab === 'permissions'
              ? 'border-orange-500 bg-orange-50 text-orange-600 md:bg-transparent md:border-b-orange-600'
              : 'border-gray-200 text-gray-500 hover:text-gray-700 hover:bg-gray-50 md:border-b-transparent md:hover:bg-transparent'
            }`}
        >
          <Users size={18} className="md:mr-2" />
          <span className="text-xs mt-1 text-center md:text-sm md:mt-0">
            권한<br className="md:hidden"/>안내
          </span>
        </button>
      </div>

      <div className="grid gap-6">
        {activeTab === 'backup' && (
          <div className="bg-white p-6 rounded-lg shadow border border-gray-200">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Database size={20} className="text-blue-600" /> 데이터베이스 백업
            </h3>
            <p className="text-gray-600 mb-4 text-sm">
              전체 고객 데이터를 CSV 형식으로 내보냅니다. 이 기능은 최고 관리자에게만 노출됩니다.
            </p>
            <div className="bg-gray-50 p-4 rounded mb-4">
              <span className="text-sm font-semibold">현재 총 데이터: </span>
              <span className="text-blue-600 font-bold">{customers.length} 건</span>
            </div>
            <button
              onClick={handleExport}
              className="flex items-center gap-2 bg-slate-800 text-white px-4 py-2 rounded hover:bg-slate-900 transition-colors"
            >
              <Download size={18} /> CSV 내보내기
            </button>
          </div>
        )}

        {activeTab === 'branding' && (
          <>
            {/* 모바일 뷰 */}
            <div className="md:hidden pb-20">
              {mobileView === 'edit' ? (
                <div className="bg-white p-4 rounded-lg shadow border border-gray-200">
                  <h3 className="text-base font-bold mb-4 flex items-center gap-2">
                    <Settings size={18} className="text-purple-600" /> 설정 편집
                  </h3>

                  {loading ? (
                    <div className="flex items-center justify-center py-4">
                      <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">사이트 이름</label>
                        <input
                          type="text"
                          value={formBranding.siteName}
                          onChange={(e) => setFormBranding(prev => ({ ...prev, siteName: e.target.value }))}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                          placeholder="예: LoanPro CRM"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">브라우저 탭 제목</label>
                        <input
                          type="text"
                          value={formBranding.pageTitle}
                          onChange={(e) => setFormBranding(prev => ({ ...prev, pageTitle: e.target.value }))}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                          placeholder="예: LoanPro CRM"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">로그인 화면 제목</label>
                        <input
                          type="text"
                          value={formBranding.loginTitle || ''}
                          onChange={(e) => setFormBranding(prev => ({ ...prev, loginTitle: e.target.value }))}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                          placeholder="예: LoanPro CRM"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">로그인 화면 부제목</label>
                        <input
                          type="text"
                          value={formBranding.loginSubtitle || ''}
                          onChange={(e) => setFormBranding(prev => ({ ...prev, loginSubtitle: e.target.value }))}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                          placeholder="예: 관리자 로그인"
                        />
                      </div>
                      {/* 로고 업로드 */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">로고 이미지</label>
                        <div className="flex items-center gap-2">
                          <div className="w-20 h-8 bg-gray-100 rounded flex items-center justify-center border border-gray-200 overflow-hidden flex-shrink-0">
                            {formBranding.logoUrl ? (
                              <img src={formBranding.logoUrl} alt="Logo" className="max-w-full max-h-full object-contain" />
                            ) : (
                              <span className="text-gray-400 text-xs">없음</span>
                            )}
                          </div>
                          <input ref={logoInputRef} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" onChange={(e) => handleFileUpload(e, 'logo')} className="hidden" />
                          <button onClick={() => logoInputRef.current?.click()} disabled={uploading === 'logo'} className="flex items-center gap-1 px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded text-xs transition-colors disabled:opacity-50">
                            {uploading === 'logo' ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                            업로드
                          </button>
                          {formBranding.logoUrl && (
                            <button onClick={() => handleFileDelete('logo')} disabled={uploading === 'logo'} className="p-2 bg-red-50 hover:bg-red-100 text-red-600 rounded text-xs transition-colors disabled:opacity-50">
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                      {/* 파비콘 업로드 */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">파비콘</label>
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 bg-gray-100 rounded flex items-center justify-center border border-gray-200 overflow-hidden flex-shrink-0">
                            {formBranding.faviconUrl ? (
                              <img src={formBranding.faviconUrl} alt="Favicon" className="w-5 h-5 object-contain" />
                            ) : (
                              <Image size={14} className="text-gray-400" />
                            )}
                          </div>
                          <input ref={faviconInputRef} type="file" accept="image/png,image/x-icon,image/ico,.ico,image/svg+xml" onChange={(e) => handleFileUpload(e, 'favicon')} className="hidden" />
                          <button onClick={() => faviconInputRef.current?.click()} disabled={uploading === 'favicon'} className="flex items-center gap-1 px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded text-xs transition-colors disabled:opacity-50">
                            {uploading === 'favicon' ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                            업로드
                          </button>
                          {formBranding.faviconUrl && (
                            <button onClick={() => handleFileDelete('favicon')} disabled={uploading === 'favicon'} className="p-2 bg-red-50 hover:bg-red-100 text-red-600 rounded text-xs transition-colors disabled:opacity-50">
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                      {/* 저장 버튼 */}
                      <div className="pt-4 border-t border-gray-100 mt-4">
                        <button
                          onClick={handleSaveBranding}
                          disabled={saving}
                          className="w-full flex items-center justify-center gap-2 bg-purple-600 text-white px-4 py-3 rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 text-sm font-bold shadow-sm"
                        >
                          {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                          설정 저장하기
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-[calc(100vh-220px)] min-h-[400px]">
                  <LivePreview branding={formBranding} isMobile={true} />
                </div>
              )}

              {/* 하단 고정 탭 */}
              <div className="fixed bottom-0 left-0 right-0 flex border-t bg-white shadow-lg z-50">
                <button
                  onClick={() => setMobileView('edit')}
                  className={`flex-1 py-4 flex items-center justify-center gap-2 transition-colors
                    ${mobileView === 'edit' ? 'text-purple-600 bg-purple-50' : 'text-gray-500'}`}
                >
                  <Pencil size={18} />
                  <span className="font-medium text-sm">편집</span>
                </button>
                <button
                  onClick={() => setMobileView('preview')}
                  className={`flex-1 py-4 flex items-center justify-center gap-2 border-l border-gray-200 transition-colors
                    ${mobileView === 'preview' ? 'text-purple-600 bg-purple-50' : 'text-gray-500'}`}
                >
                  <Eye size={18} />
                  <span className="font-medium text-sm">미리보기</span>
                </button>
              </div>
            </div>

            {/* 데스크탑 뷰 */}
            <div className="hidden md:flex gap-6 h-[calc(100vh-200px)] min-h-[600px]">
              {/* Left Panel: Editor Form */}
              <div className="w-1/3 bg-white p-6 rounded-lg shadow border border-gray-200 overflow-y-auto">
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                  <Settings size={20} className="text-purple-600" /> 설정 편집
                </h3>

                {loading ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        사이트 이름
                      </label>
                      <input
                        type="text"
                        value={formBranding.siteName}
                        onChange={(e) => setFormBranding(prev => ({ ...prev, siteName: e.target.value }))}
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        placeholder="예: LoanPro CRM"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        브라우저 탭 제목
                      </label>
                      <input
                        type="text"
                        value={formBranding.pageTitle}
                        onChange={(e) => setFormBranding(prev => ({ ...prev, pageTitle: e.target.value }))}
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        placeholder="예: LoanPro CRM"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        로그인 화면 제목
                      </label>
                      <input
                        type="text"
                        value={formBranding.loginTitle || ''}
                        onChange={(e) => setFormBranding(prev => ({ ...prev, loginTitle: e.target.value }))}
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        placeholder="예: LoanPro CRM"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        로그인 화면 부제목
                      </label>
                      <input
                        type="text"
                        value={formBranding.loginSubtitle || ''}
                        onChange={(e) => setFormBranding(prev => ({ ...prev, loginSubtitle: e.target.value }))}
                        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        placeholder="예: 관리자 로그인"
                      />
                    </div>

                    {/* 로고 업로드 */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        로고 이미지
                      </label>
                      <div className="flex items-center gap-2">
                        <div className="w-24 h-8 bg-gray-100 rounded flex items-center justify-center border border-gray-200 overflow-hidden flex-shrink-0">
                          {formBranding.logoUrl ? (
                            <img src={formBranding.logoUrl} alt="Logo" className="max-w-full max-h-full object-contain" />
                          ) : (
                            <span className="text-gray-400 text-xs">없음</span>
                          )}
                        </div>
                        <input ref={logoInputRef} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" onChange={(e) => handleFileUpload(e, 'logo')} className="hidden" />
                        <button onClick={() => logoInputRef.current?.click()} disabled={uploading === 'logo'} className="flex items-center gap-1 px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded text-xs transition-colors disabled:opacity-50">
                          {uploading === 'logo' ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                          업로드
                        </button>
                        {formBranding.logoUrl && (
                          <button onClick={() => handleFileDelete('logo')} disabled={uploading === 'logo'} className="p-1 bg-red-50 hover:bg-red-100 text-red-600 rounded text-xs transition-colors disabled:opacity-50">
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 파비콘 업로드 */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        파비콘
                      </label>
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 bg-gray-100 rounded flex items-center justify-center border border-gray-200 overflow-hidden flex-shrink-0">
                          {formBranding.faviconUrl ? (
                            <img src={formBranding.faviconUrl} alt="Favicon" className="w-5 h-5 object-contain" />
                          ) : (
                            <Image size={14} className="text-gray-400" />
                          )}
                        </div>
                        <input ref={faviconInputRef} type="file" accept="image/png,image/x-icon,image/ico,.ico,image/svg+xml" onChange={(e) => handleFileUpload(e, 'favicon')} className="hidden" />
                        <button onClick={() => faviconInputRef.current?.click()} disabled={uploading === 'favicon'} className="flex items-center gap-1 px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded text-xs transition-colors disabled:opacity-50">
                          {uploading === 'favicon' ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                          업로드
                        </button>
                        {formBranding.faviconUrl && (
                          <button onClick={() => handleFileDelete('favicon')} disabled={uploading === 'favicon'} className="p-1 bg-red-50 hover:bg-red-100 text-red-600 rounded text-xs transition-colors disabled:opacity-50">
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 저장 버튼 */}
                    <div className="flex items-center gap-3 pt-4 border-t border-gray-100 mt-4">
                      <button
                        onClick={handleSaveBranding}
                        disabled={saving}
                        className="w-full flex items-center justify-center gap-2 bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 text-sm font-bold shadow-sm"
                      >
                        {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                        설정 저장하기
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Panel: Live Preview */}
              <div className="w-2/3 flex flex-col">
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-gray-500">
                  <Globe size={20} /> 실시간 미리보기
                </h3>
                <LivePreview branding={formBranding} />
              </div>
            </div>
          </>
        )}

        {activeTab === 'history' && <LoginHistory />}

        {activeTab === 'permissions' && (
          <div className="bg-white p-4 md:p-6 rounded-lg shadow border border-gray-200">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Users size={20} className="text-orange-600" /> 역할별 권한 안내
            </h3>
            <p className="text-gray-600 mb-4 text-sm">
              각 직급별로 사용 가능한 기능과 권한을 안내합니다.
            </p>

            {/* 역할 설명 카드 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <ShieldAlert size={18} className="text-red-600" />
                  <span className="font-bold text-red-800">Admin (관리자)</span>
                </div>
                <p className="text-sm text-red-700">모든 기능 사용 가능</p>
              </div>
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Shield size={18} className="text-blue-600" />
                  <span className="font-bold text-blue-800">Manager (실장/팀장)</span>
                </div>
                <p className="text-sm text-blue-700">본인 팀 관리, 자기 팀 고객만 조회</p>
              </div>
              <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Users size={18} className="text-gray-600" />
                  <span className="font-bold text-gray-800">Staff (팀원)</span>
                </div>
                <p className="text-sm text-gray-700">본인 담당 고객만 조회</p>
              </div>
            </div>

            {/* 권한 표 */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="text-left px-4 py-3 border border-gray-200 font-bold">권한</th>
                    <th className="text-center px-4 py-3 border border-gray-200 font-bold text-red-600">Admin</th>
                    <th className="text-center px-4 py-3 border border-gray-200 font-bold text-blue-600">Manager</th>
                    <th className="text-center px-4 py-3 border border-gray-200 font-bold text-gray-600">Staff</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="hover:bg-gray-50">
                    <td className="px-4 py-3 border border-gray-200 font-medium">고객 조회</td>
                    <td className="px-4 py-3 border border-gray-200 text-center text-green-600">전체</td>
                    <td className="px-4 py-3 border border-gray-200 text-center text-blue-600">자기 팀만</td>
                    <td className="px-4 py-3 border border-gray-200 text-center text-gray-600">본인 담당만</td>
                  </tr>
                  <tr className="hover:bg-gray-50">
                    <td className="px-4 py-3 border border-gray-200 font-medium">고객 삭제</td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><Check size={16} className="inline text-green-600" /></td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><X size={16} className="inline text-red-400" /></td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><X size={16} className="inline text-red-400" /></td>
                  </tr>
                  <tr className="hover:bg-gray-50">
                    <td className="px-4 py-3 border border-gray-200 font-medium">담당자 변경</td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><Check size={16} className="inline text-green-600" /></td>
                    <td className="px-4 py-3 border border-gray-200 text-center text-blue-600">자기 팀</td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><X size={16} className="inline text-red-400" /></td>
                  </tr>
                  <tr className="hover:bg-gray-50">
                    <td className="px-4 py-3 border border-gray-200 font-medium">팀 조회</td>
                    <td className="px-4 py-3 border border-gray-200 text-center text-green-600">전체</td>
                    <td className="px-4 py-3 border border-gray-200 text-center text-blue-600">자기 팀만</td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><X size={16} className="inline text-red-400" /></td>
                  </tr>
                  <tr className="hover:bg-gray-50">
                    <td className="px-4 py-3 border border-gray-200 font-medium">팀 관리 (추가/삭제)</td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><Check size={16} className="inline text-green-600" /></td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><X size={16} className="inline text-red-400" /></td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><X size={16} className="inline text-red-400" /></td>
                  </tr>
                  <tr className="hover:bg-gray-50">
                    <td className="px-4 py-3 border border-gray-200 font-medium">팀원 추가</td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><Check size={16} className="inline text-green-600" /></td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><X size={16} className="inline text-red-400" /></td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><X size={16} className="inline text-red-400" /></td>
                  </tr>
                  <tr className="hover:bg-gray-50">
                    <td className="px-4 py-3 border border-gray-200 font-medium">팀원 수정/삭제</td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><Check size={16} className="inline text-green-600" /></td>
                    <td className="px-4 py-3 border border-gray-200 text-center text-blue-600">자기 팀</td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><X size={16} className="inline text-red-400" /></td>
                  </tr>
                  <tr className="hover:bg-gray-50">
                    <td className="px-4 py-3 border border-gray-200 font-medium">랜딩 관리</td>
                    <td className="px-4 py-3 border border-gray-200 text-center text-green-600">전체</td>
                    <td className="px-4 py-3 border border-gray-200 text-center text-blue-600">자기 팀만</td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><X size={16} className="inline text-red-400" /></td>
                  </tr>
                  <tr className="hover:bg-gray-50">
                    <td className="px-4 py-3 border border-gray-200 font-medium">관리자 도구 (CSV)</td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><Check size={16} className="inline text-green-600" /></td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><X size={16} className="inline text-red-400" /></td>
                    <td className="px-4 py-3 border border-gray-200 text-center"><X size={16} className="inline text-red-400" /></td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* 범례 */}
            <div className="mt-4 flex flex-wrap gap-4 text-sm text-gray-600">
              <span className="flex items-center gap-1">
                <Check size={14} className="text-green-600" /> 가능
              </span>
              <span className="flex items-center gap-1">
                <X size={14} className="text-red-400" /> 불가
              </span>
              <span className="flex items-center gap-1">
                <span className="text-blue-600">자기 팀</span> 본인 팀 한정
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// User Agent 파싱 헬퍼 함수
const parseUserAgent = (ua: string): ParsedUserAgent => {
  const parser = new UAParser(ua);
  const browser = parser.getBrowser();
  const os = parser.getOS();
  const device = parser.getDevice();

  const browserStr = browser.name
    ? `${browser.name}${browser.major ? ' ' + browser.major : ''}`
    : 'Unknown';
  const osStr = os.name
    ? `${os.name}${os.version ? ' ' + os.version.split('.')[0] : ''}`
    : 'Unknown';

  let deviceType: 'desktop' | 'mobile' | 'tablet' = 'desktop';
  if (device.type === 'mobile') deviceType = 'mobile';
  else if (device.type === 'tablet') deviceType = 'tablet';

  return { browser: browserStr, os: osStr, device: deviceType };
};

// 국가 코드 → 국기 이모지 변환
const countryCodeToFlag = (code: string | null): string => {
  if (!code) return '';
  return code
    .toUpperCase()
    .split('')
    .map(char => String.fromCodePoint(127397 + char.charCodeAt(0)))
    .join('');
};

// 위치 정보 포매팅
const formatLocation = (country: string | null, city: string | null): string => {
  if (!country) return '';
  const flag = countryCodeToFlag(country);
  return city ? `${flag} ${city}` : flag;
};

// 탭 타입
type ViewTab = 'byUser' | 'byIp' | 'history';

// 담당자별 집계 타입
interface UserStat {
  userId: string;
  userName: string;
  totalLogins: number;
  uniqueIps: number;
  lastLogin: string;
  lastAgent: string;
  lastCountry: string | null;
  lastCity: string | null;
}

// IP별 집계 타입
interface IpStat {
  ip: string;
  userCount: number;
  totalLogins: number;
  lastLogin: string;
  country: string | null;
  city: string | null;
}

// 통합 모달 데이터 타입
interface ModalData {
  type: 'user' | 'ip';
  userId?: string;
  userName?: string;
  ip?: string;
  ipStats?: { ip: string; count: number; lastLogin: string; country: string | null; city: string | null }[];
  userStats?: { userId: string; userName: string; count: number; lastLogin: string }[];
  lastAgent?: string;
}

const LoginHistory: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [usersMap, setUsersMap] = useState<Record<string, string>>({});

  // 탭 상태
  const [activeTab, setActiveTab] = useState<ViewTab>('history');

  // 전체히스토리 데이터
  const [history, setHistory] = useState<LoginHistoryRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  // 담당자별 집계 데이터
  const [userStatsList, setUserStatsList] = useState<UserStat[]>([]);

  // IP별 집계 데이터
  const [ipStatsList, setIpStatsList] = useState<IpStat[]>([]);

  // 필터
  const [ipSearch, setIpSearch] = useState('');
  const [userFilter, setUserFilter] = useState<string>('all');

  // 통합 모달
  const [modalData, setModalData] = useState<ModalData | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [showRawAgent, setShowRawAgent] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    if (activeTab === 'history') {
      fetchHistory();
    } else if (activeTab === 'byUser') {
      fetchUserStatsList();
    } else if (activeTab === 'byIp') {
      fetchIpStatsList();
    }
  }, [activeTab, page, ipSearch, userFilter]);

  const fetchUsers = async () => {
    const { data } = await supabase.from('team_members').select('auth_user_id, name');
    if (data) {
      const map: Record<string, string> = {};
      data.forEach((u: { auth_user_id: string | null; name: string }) => {
        if (u.auth_user_id) map[u.auth_user_id] = u.name;
      });
      setUsersMap(map);
    }
  };

  // 담당자별 집계 조회
  const fetchUserStatsList = async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('login_history')
        .select('user_id, ip_address, logged_in_at, user_agent, country, city')
        .order('logged_in_at', { ascending: false });

      const userMap = new Map<string, {
        ips: Set<string>;
        count: number;
        lastLogin: string;
        lastAgent: string;
        lastCountry: string | null;
        lastCity: string | null;
      }>();

      data?.forEach((r: { user_id: string; ip_address: string; logged_in_at: string; user_agent: string; country: string | null; city: string | null }) => {
        if (!userMap.has(r.user_id)) {
          userMap.set(r.user_id, {
            ips: new Set(),
            count: 0,
            lastLogin: r.logged_in_at,
            lastAgent: r.user_agent,
            lastCountry: r.country,
            lastCity: r.city
          });
        }
        const stat = userMap.get(r.user_id)!;
        stat.ips.add(r.ip_address);
        stat.count++;
      });

      const stats: UserStat[] = Array.from(userMap.entries())
        .map(([userId, s]) => ({
          userId,
          userName: usersMap[userId] || userId,
          totalLogins: s.count,
          uniqueIps: s.ips.size,
          lastLogin: s.lastLogin,
          lastAgent: s.lastAgent,
          lastCountry: s.lastCountry,
          lastCity: s.lastCity
        }))
        .sort((a, b) => b.totalLogins - a.totalLogins);

      // 필터 적용
      let filtered = stats;
      if (userFilter !== 'all') {
        filtered = filtered.filter(s => s.userId === userFilter);
      }

      setUserStatsList(filtered);
    } catch (err) {
      console.error('Failed to fetch user stats:', err);
    } finally {
      setLoading(false);
    }
  };

  // IP별 집계 조회
  const fetchIpStatsList = async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('login_history')
        .select('user_id, ip_address, logged_in_at, country, city')
        .order('logged_in_at', { ascending: false });

      const ipMap = new Map<string, {
        users: Set<string>;
        count: number;
        lastLogin: string;
        country: string | null;
        city: string | null;
      }>();

      data?.forEach((r: { user_id: string; ip_address: string; logged_in_at: string; country: string | null; city: string | null }) => {
        if (!ipMap.has(r.ip_address)) {
          ipMap.set(r.ip_address, {
            users: new Set(),
            count: 0,
            lastLogin: r.logged_in_at,
            country: r.country,
            city: r.city
          });
        }
        const stat = ipMap.get(r.ip_address)!;
        stat.users.add(r.user_id);
        stat.count++;
      });

      const stats: IpStat[] = Array.from(ipMap.entries())
        .map(([ip, s]) => ({
          ip,
          userCount: s.users.size,
          totalLogins: s.count,
          lastLogin: s.lastLogin,
          country: s.country,
          city: s.city
        }))
        .sort((a, b) => b.totalLogins - a.totalLogins);

      // 필터 적용
      let filtered = stats;
      if (ipSearch) {
        filtered = filtered.filter(s => s.ip.includes(ipSearch));
      }

      setIpStatsList(filtered);
    } catch (err) {
      console.error('Failed to fetch IP stats:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchHistory = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('login_history')
        .select('*', { count: 'exact' });

      // IP 검색 필터
      if (ipSearch) {
        query = query.like('ip_address', `%${ipSearch}%`);
      }

      // 사용자 필터
      if (userFilter !== 'all') {
        query = query.eq('user_id', userFilter);
      }

      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;

      const { data, error, count } = await query
        .order('logged_in_at', { ascending: false })
        .range(from, to);

      if (error) throw error;
      setHistory((data as LoginHistoryRecord[]) || []);
      setTotalCount(count || 0);
    } catch (err) {
      console.error('Failed to fetch login history:', err);
    } finally {
      setLoading(false);
    }
  };

  // CSV 내보내기
  const handleExportCSV = async () => {
    try {
      let query = supabase.from('login_history').select('*');

      if (ipSearch) {
        query = query.like('ip_address', `%${ipSearch}%`);
      }
      if (userFilter !== 'all') {
        query = query.eq('user_id', userFilter);
      }

      const { data } = await query.order('logged_in_at', { ascending: false });

      if (!data || data.length === 0) {
        alert('내보낼 데이터가 없습니다.');
        return;
      }

      const headers = ['사용자', 'IP 주소', '위치', '브라우저', 'OS', '디바이스', '로그인 시간', 'User Agent 원본'];
      const rows = data.map((r: LoginHistoryRecord) => {
        const parsed = parseUserAgent(r.user_agent);
        return [
          usersMap[r.user_id] || r.user_id,
          r.ip_address,
          formatLocation(r.country, r.city) || '-',
          parsed.browser,
          parsed.os,
          parsed.device,
          new Date(r.logged_in_at).toLocaleString(),
          r.user_agent
        ];
      });

      const escapeCSV = (value: string | number | boolean | null | undefined): string => {
        const str = String(value ?? '');
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const csvRows = [
        headers.map(escapeCSV).join(','),
        ...rows.map(row => row.map(escapeCSV).join(','))
      ].join('\n');

      const BOM = '\uFEFF';
      const blob = new Blob([BOM + csvRows], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `login_history_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export CSV:', err);
      alert('CSV 내보내기에 실패했습니다.');
    }
  };

  // 행 클릭 시 모달 데이터 로드 (담당자별/전체히스토리)
  const handleUserRowClick = async (userId: string, userName: string, lastAgent: string) => {
    setModalLoading(true);
    setModalData({ type: 'user', userId, userName, lastAgent, ipStats: [] });
    try {
      const { data } = await supabase
        .from('login_history')
        .select('ip_address, logged_in_at, country, city')
        .eq('user_id', userId)
        .order('logged_in_at', { ascending: false });

      const ipMap = new Map<string, { count: number; lastLogin: string; country: string | null; city: string | null }>();
      data?.forEach((r: { ip_address: string; logged_in_at: string; country: string | null; city: string | null }) => {
        if (!ipMap.has(r.ip_address)) {
          ipMap.set(r.ip_address, { count: 0, lastLogin: r.logged_in_at, country: r.country, city: r.city });
        }
        ipMap.get(r.ip_address)!.count++;
      });

      const ipStats = Array.from(ipMap.entries())
        .map(([ip, s]) => ({ ip, count: s.count, lastLogin: s.lastLogin, country: s.country, city: s.city }))
        .sort((a, b) => b.count - a.count);

      setModalData({ type: 'user', userId, userName, lastAgent, ipStats });
    } catch (err) {
      console.error('Failed to fetch user IP stats:', err);
    } finally {
      setModalLoading(false);
    }
  };

  // 행 클릭 시 모달 데이터 로드 (IP별)
  const handleIpRowClick = async (ip: string) => {
    setModalLoading(true);
    setModalData({ type: 'ip', ip, userStats: [] });
    try {
      const { data } = await supabase
        .from('login_history')
        .select('user_id, logged_in_at')
        .eq('ip_address', ip)
        .order('logged_in_at', { ascending: false });

      const userMap = new Map<string, { count: number; lastLogin: string }>();
      data?.forEach((r: { user_id: string; logged_in_at: string }) => {
        if (!userMap.has(r.user_id)) {
          userMap.set(r.user_id, { count: 0, lastLogin: r.logged_in_at });
        }
        userMap.get(r.user_id)!.count++;
      });

      const userStats = Array.from(userMap.entries())
        .map(([userId, s]) => ({
          userId,
          userName: usersMap[userId] || userId,
          count: s.count,
          lastLogin: s.lastLogin
        }))
        .sort((a, b) => b.count - a.count);

      setModalData({ type: 'ip', ip, userStats });
    } catch (err) {
      console.error('Failed to fetch IP user stats:', err);
    } finally {
      setModalLoading(false);
    }
  };

  // 탭 라벨
  const tabLabels: Record<ViewTab, string> = {
    byUser: '담당자별',
    byIp: 'IP별',
    history: '전체히스토리'
  };

  return (
    <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden">
      {/* 헤더 */}
      <div className="p-4 border-b border-gray-100 flex justify-between items-center">
        <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
          <Shield size={20} className="text-green-600" />
          로그인 이력
        </h3>
        <button
          onClick={handleExportCSV}
          className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 text-white rounded text-sm hover:bg-slate-900 transition-colors"
        >
          <Download size={14} />
          CSV 내보내기
        </button>
      </div>

      {/* 탭 + 필터 툴바 */}
      <div className="p-3 md:p-4 border-b border-gray-100 flex flex-col gap-3 md:flex-row md:flex-wrap md:gap-4 md:justify-between md:items-center bg-white">
        {/* 세그먼트 컨트롤 스타일 탭 */}
        <div className="flex rounded-lg overflow-hidden border border-gray-200 w-full md:w-auto">
          {(['byUser', 'byIp', 'history'] as ViewTab[]).map((tab, idx) => (
            <button
              key={tab}
              onClick={() => { setActiveTab(tab); setPage(1); }}
              className={`flex-1 md:flex-none px-3 md:px-4 py-2 text-xs md:text-sm font-medium transition-colors
                ${idx > 0 ? 'border-l border-gray-200' : ''}
                ${activeTab === tab ? 'bg-blue-600 text-white' : 'bg-gray-50 text-gray-600 hover:bg-gray-100'}`}
            >
              {tabLabels[tab]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 md:gap-3">
          {activeTab !== 'byIp' && (
            <select
              value={userFilter}
              onChange={(e) => { setUserFilter(e.target.value); setPage(1); }}
              className="flex-1 md:flex-none px-2 md:px-3 py-2 md:py-1.5 border border-gray-300 rounded text-xs md:text-sm outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">전체 사용자</option>
              {Object.entries(usersMap).map(([uid, name]) => (
                <option key={uid} value={uid}>{name}</option>
              ))}
            </select>
          )}
          {activeTab !== 'byUser' && (
            <input
              type="text"
              placeholder="IP 검색..."
              value={ipSearch}
              onChange={(e) => { setIpSearch(e.target.value); setPage(1); }}
              className="flex-1 md:flex-none px-2 md:px-3 py-2 md:py-1.5 border border-gray-300 rounded text-xs md:text-sm outline-none focus:ring-2 focus:ring-blue-500 md:w-36"
            />
          )}
          <button
            onClick={() => {
              if (activeTab === 'history') fetchHistory();
              else if (activeTab === 'byUser') fetchUserStatsList();
              else fetchIpStatsList();
            }}
            className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
            title="새로고침"
          >
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {/* 테이블 - 담당자별 */}
      {activeTab === 'byUser' && (
        <>
          {/* 모바일 카드 뷰 */}
          <div className="md:hidden p-3 space-y-3">
            {loading ? (
              <div className="p-8 text-center text-gray-500">
                <Loader2 className="w-5 h-5 animate-spin inline mr-2" />로딩 중...
              </div>
            ) : userStatsList.length === 0 ? (
              <div className="px-4 py-8 text-center text-gray-400">데이터가 없습니다.</div>
            ) : (
              userStatsList.map((stat) => (
                <div
                  key={stat.userId}
                  onClick={() => handleUserRowClick(stat.userId, stat.userName, stat.lastAgent)}
                  className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm active:bg-blue-50 cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                        <Users size={14} className="text-blue-600" />
                      </div>
                      <span className="font-medium text-gray-800">{stat.userName}</span>
                    </div>
                    <span className="text-lg font-bold text-blue-600">{stat.totalLogins}회</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span>IP {stat.uniqueIps}개 사용</span>
                    <span>{formatLocation(stat.lastCountry, stat.lastCity) || ''} {new Date(stat.lastLogin).toLocaleDateString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* 데스크탑 테이블 뷰 */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-600 font-medium">
                <tr>
                  <th className="px-4 py-3">담당자</th>
                  <th className="px-4 py-3 text-right">총 접속</th>
                  <th className="px-4 py-3 text-right">사용 IP 수</th>
                  <th className="px-4 py-3">최근 위치</th>
                  <th className="px-4 py-3 text-right">최근 접속</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr><td colSpan={5} className="p-8 text-center text-gray-500">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2" />로딩 중...
                  </td></tr>
                ) : userStatsList.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400">데이터가 없습니다.</td></tr>
                ) : (
                  userStatsList.map((stat) => (
                    <tr
                      key={stat.userId}
                      onClick={() => handleUserRowClick(stat.userId, stat.userName, stat.lastAgent)}
                      className="hover:bg-blue-50 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3 font-medium text-gray-800">{stat.userName}</td>
                      <td className="px-4 py-3 text-right font-bold text-blue-600">{stat.totalLogins}회</td>
                      <td className="px-4 py-3 text-right text-gray-600">{stat.uniqueIps}개</td>
                      <td className="px-4 py-3 text-gray-600 text-sm">
                        {formatLocation(stat.lastCountry, stat.lastCity) || <span className="text-gray-300">-</span>}
                      </td>
                      <td className="px-4 py-3 text-right text-gray-500 text-sm">
                        {new Date(stat.lastLogin).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* 테이블 - IP별 */}
      {activeTab === 'byIp' && (
        <>
          {/* 모바일 카드 뷰 */}
          <div className="md:hidden p-3 space-y-3">
            {loading ? (
              <div className="p-8 text-center text-gray-500">
                <Loader2 className="w-5 h-5 animate-spin inline mr-2" />로딩 중...
              </div>
            ) : ipStatsList.length === 0 ? (
              <div className="px-4 py-8 text-center text-gray-400">데이터가 없습니다.</div>
            ) : (
              ipStatsList.map((stat) => (
                <div
                  key={stat.ip}
                  onClick={() => handleIpRowClick(stat.ip)}
                  className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm active:bg-green-50 cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                        <Globe size={14} className="text-green-600" />
                      </div>
                      <span className="font-mono text-sm text-gray-800">{stat.ip}</span>
                      {formatLocation(stat.country, stat.city) && (
                        <span className="text-xs text-gray-500 ml-1">{formatLocation(stat.country, stat.city)}</span>
                      )}
                    </div>
                    <span className="text-lg font-bold text-green-600">{stat.totalLogins}회</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span>사용자 {stat.userCount}명</span>
                    <span>{new Date(stat.lastLogin).toLocaleDateString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* 데스크탑 테이블 뷰 */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-600 font-medium">
                <tr>
                  <th className="px-4 py-3">IP 주소</th>
                  <th className="px-4 py-3">위치</th>
                  <th className="px-4 py-3 text-right">사용자 수</th>
                  <th className="px-4 py-3 text-right">총 접속</th>
                  <th className="px-4 py-3 text-right">최근 접속</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr><td colSpan={5} className="p-8 text-center text-gray-500">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2" />로딩 중...
                  </td></tr>
                ) : ipStatsList.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400">데이터가 없습니다.</td></tr>
                ) : (
                  ipStatsList.map((stat) => (
                    <tr
                      key={stat.ip}
                      onClick={() => handleIpRowClick(stat.ip)}
                      className="hover:bg-green-50 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3 font-mono text-sm text-gray-800">{stat.ip}</td>
                      <td className="px-4 py-3 text-gray-600 text-sm">
                        {formatLocation(stat.country, stat.city) || <span className="text-gray-300">-</span>}
                      </td>
                      <td className="px-4 py-3 text-right text-gray-600">{stat.userCount}명</td>
                      <td className="px-4 py-3 text-right font-bold text-green-600">{stat.totalLogins}회</td>
                      <td className="px-4 py-3 text-right text-gray-500 text-sm">
                        {new Date(stat.lastLogin).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* 테이블 - 전체히스토리 */}
      {activeTab === 'history' && (
        <>
          {/* 모바일 카드 뷰 */}
          <div className="md:hidden p-3 space-y-3">
            {loading ? (
              <div className="p-8 text-center text-gray-500">
                <Loader2 className="w-5 h-5 animate-spin inline mr-2" />로딩 중...
              </div>
            ) : history.length === 0 ? (
              <div className="px-4 py-8 text-center text-gray-400">이력이 없습니다.</div>
            ) : (
              history.map((record) => {
                const parsed = parseUserAgent(record.user_agent);
                const DeviceIcon = parsed.device === 'mobile' ? Smartphone : parsed.device === 'tablet' ? Tablet : Monitor;
                const userName = usersMap[record.user_id] || record.user_id;

                return (
                  <div
                    key={record.id}
                    onClick={() => handleUserRowClick(record.user_id, userName, record.user_agent)}
                    className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm active:bg-blue-50 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                        <DeviceIcon size={18} className="text-blue-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-gray-800">{userName}</div>
                        <div className="text-xs text-gray-500 truncate">{parsed.browser} · {parsed.os}</div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs text-gray-500 pt-2 border-t border-gray-100">
                      <div className="flex items-center gap-2">
                        <span className="font-mono">{record.ip_address}</span>
                        {formatLocation(record.country, record.city) && (
                          <span>{formatLocation(record.country, record.city)}</span>
                        )}
                      </div>
                      <span>{new Date(record.logged_in_at).toLocaleString()}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* 데스크탑 테이블 뷰 */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-600 font-medium">
                <tr>
                  <th className="px-4 py-3">사용자</th>
                  <th className="px-4 py-3">IP 주소</th>
                  <th className="px-4 py-3">위치</th>
                  <th className="px-4 py-3">접속 환경</th>
                  <th className="px-4 py-3">로그인 시간</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loading ? (
                  <tr><td colSpan={5} className="p-8 text-center text-gray-500">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2" />로딩 중...
                  </td></tr>
                ) : history.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400">이력이 없습니다.</td></tr>
                ) : (
                  history.map((record) => {
                    const parsed = parseUserAgent(record.user_agent);
                    const DeviceIcon = parsed.device === 'mobile' ? Smartphone : parsed.device === 'tablet' ? Tablet : Monitor;
                    const userName = usersMap[record.user_id] || record.user_id;

                    return (
                      <tr
                        key={record.id}
                        onClick={() => handleUserRowClick(record.user_id, userName, record.user_agent)}
                        className="hover:bg-blue-50 cursor-pointer transition-colors"
                      >
                        <td className="px-4 py-3 font-medium text-gray-800">{userName}</td>
                        <td className="px-4 py-3 font-mono text-xs text-gray-600">{record.ip_address}</td>
                        <td className="px-4 py-3 text-gray-600 text-sm">
                          {formatLocation(record.country, record.city) || <span className="text-gray-300">-</span>}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <DeviceIcon size={14} className="text-gray-400 flex-shrink-0" />
                            <span className="text-gray-700 text-sm">{parsed.browser}</span>
                            <span className="text-gray-300">·</span>
                            <span className="text-gray-500 text-sm">{parsed.os}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-500 text-sm">
                          {new Date(record.logged_in_at).toLocaleString()}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination - 전체히스토리만 */}
          <div className="p-3 md:p-4 border-t border-gray-100 flex items-center justify-between">
            <span className="text-xs text-gray-500">
              총 {totalCount}개 중 {totalCount > 0 ? ((page - 1) * pageSize) + 1 : 0} - {Math.min(page * pageSize, totalCount)}
            </span>
            <div className="flex gap-1">
              <button
                disabled={page === 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 text-xs"
              >
                이전
              </button>
              <span className="px-3 py-1 text-xs flex items-center">{page} / {Math.max(1, Math.ceil(totalCount / pageSize))}</span>
              <button
                disabled={page * pageSize >= totalCount}
                onClick={() => setPage(p => p + 1)}
                className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 text-xs"
              >
                다음
              </button>
            </div>
          </div>
        </>
      )}

      {/* 통합 모달 */}
      {modalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setModalData(null)}>
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full" onClick={e => e.stopPropagation()}>
            {/* 모달 헤더 */}
            <div className="p-4 border-b border-gray-100">
              <h3 className="text-lg font-bold text-gray-800">
                {modalData.type === 'user' ? `${modalData.userName}의 로그인 정보` : `${modalData.ip} 사용자`}
              </h3>
              <p className="text-sm text-gray-500 mt-1">
                {modalData.type === 'user' ? 'IP 접속 현황 및 접속 환경' : '이 IP를 사용한 직원 목록'}
              </p>
            </div>

            {/* 모달 내용 */}
            <div className="max-h-96 overflow-y-auto">
              {modalLoading ? (
                <div className="p-8 text-center text-gray-500">
                  <Loader2 className="w-5 h-5 animate-spin inline mr-2" />로딩 중...
                </div>
              ) : modalData.type === 'user' ? (
                <>
                  {/* IP 접속 현황 */}
                  <div className="p-4">
                    <h4 className="text-sm font-medium text-gray-700 mb-3 flex items-center gap-2">
                      <Globe size={16} className="text-blue-500" />
                      IP 접속 현황
                    </h4>
                    {modalData.ipStats && modalData.ipStats.length > 0 ? (
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50 text-gray-600">
                          <tr>
                            <th className="px-3 py-2 text-left">IP</th>
                            <th className="px-3 py-2 text-left">위치</th>
                            <th className="px-3 py-2 text-right">횟수</th>
                            <th className="px-3 py-2 text-right">최근 접속</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {modalData.ipStats.map((stat, idx) => (
                            <tr key={stat.ip} className={idx === 0 ? 'bg-blue-50' : ''}>
                              <td className="px-3 py-2 font-mono text-xs">{stat.ip}</td>
                              <td className="px-3 py-2 text-sm">
                                {formatLocation(stat.country, stat.city) || <span className="text-gray-300">-</span>}
                              </td>
                              <td className="px-3 py-2 text-right font-bold text-blue-600">{stat.count}회</td>
                              <td className="px-3 py-2 text-right text-gray-500 text-xs">
                                {new Date(stat.lastLogin).toLocaleDateString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <div className="text-center text-gray-400 py-4">데이터가 없습니다.</div>
                    )}
                  </div>

                  {/* 최근 접속 환경 */}
                  {modalData.lastAgent && (
                    <div className="p-4 border-t border-gray-100">
                      <h4 className="text-sm font-medium text-gray-700 mb-3 flex items-center gap-2">
                        <Monitor size={16} className="text-green-500" />
                        최근 접속 환경
                      </h4>
                      {(() => {
                        const parsed = parseUserAgent(modalData.lastAgent);
                        const DeviceIcon = parsed.device === 'mobile' ? Smartphone : parsed.device === 'tablet' ? Tablet : Monitor;
                        return (
                          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded">
                            <DeviceIcon size={20} className="text-gray-500" />
                            <div>
                              <div className="font-medium text-gray-800">{parsed.browser}</div>
                              <div className="text-sm text-gray-500">{parsed.os}</div>
                            </div>
                          </div>
                        );
                      })()}
                      <button
                        onClick={() => setShowRawAgent(!showRawAgent)}
                        className="text-xs text-blue-500 hover:underline mt-2"
                      >
                        {showRawAgent ? 'User Agent 숨기기' : 'User Agent 원본 보기'}
                      </button>
                      {showRawAgent && (
                        <div className="mt-2 bg-gray-100 p-3 rounded text-xs text-gray-600 break-all font-mono max-h-24 overflow-y-auto">
                          {modalData.lastAgent}
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                /* IP별 모달 - 사용자 목록 */
                <div className="p-4">
                  <h4 className="text-sm font-medium text-gray-700 mb-3 flex items-center gap-2">
                    <Users size={16} className="text-green-500" />
                    사용자별 접속 현황
                  </h4>
                  {modalData.userStats && modalData.userStats.length > 0 ? (
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 text-gray-600">
                        <tr>
                          <th className="px-3 py-2 text-left">사용자</th>
                          <th className="px-3 py-2 text-right">횟수</th>
                          <th className="px-3 py-2 text-right">최근 접속</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {modalData.userStats.map((stat, idx) => (
                          <tr key={stat.userId} className={idx === 0 ? 'bg-green-50' : ''}>
                            <td className="px-3 py-2 font-medium text-gray-800">{stat.userName}</td>
                            <td className="px-3 py-2 text-right font-bold text-green-600">{stat.count}회</td>
                            <td className="px-3 py-2 text-right text-gray-500 text-xs">
                              {new Date(stat.lastLogin).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="text-center text-gray-400 py-4">데이터가 없습니다.</div>
                  )}
                </div>
              )}
            </div>

            {/* 모달 푸터 */}
            <div className="p-4 border-t border-gray-100 flex justify-end">
              <button
                onClick={() => { setModalData(null); setShowRawAgent(false); }}
                className="px-4 py-2 bg-slate-800 text-white rounded hover:bg-slate-900 transition-colors"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminTools;
