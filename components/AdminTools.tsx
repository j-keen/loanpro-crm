import React, { useState, useRef, useEffect } from 'react';
import { Customer, SiteBranding } from '../types';
import { Download, Database, ShieldAlert, Shield, Check, X, Globe, Image, Trash2, Upload, Loader2 } from 'lucide-react';
import { useGlobalSettings } from '../hooks/useGlobalSettings';
import { supabase } from '../lib/supabase';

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


  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold text-slate-800 mb-6 flex items-center gap-2">
        <ShieldAlert className="text-red-600" /> 최고 관리자 페이지
      </h2>

      <div className="grid gap-6">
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

        {/* 사이트 브랜딩 설정 */}
        <div className="bg-white p-6 rounded-lg shadow border border-gray-200">
          <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
            <Globe size={20} className="text-purple-600" /> 사이트 설정
          </h3>

          {loading ? (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
            </div>
          ) : (
            <div className="space-y-4">
              {/* 2단 그리드 레이아웃 */}
              <div className="grid grid-cols-2 gap-4">
                {/* 사이트 이름 */}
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

                {/* 브라우저 탭 제목 */}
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
              </div>

              {/* 저장 버튼 */}
              <div className="flex items-center gap-3 pt-2 border-t border-gray-100">
                <button
                  onClick={handleSaveBranding}
                  disabled={saving}
                  className="flex items-center gap-2 bg-purple-600 text-white px-4 py-1.5 rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 text-sm"
                >
                  {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                  저장
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 역할별 권한표 */}
        <div className="bg-white p-6 rounded-lg shadow border border-gray-200">
          <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
            <Shield size={20} className="text-indigo-600" /> 역할별 권한 안내
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-gray-200">
                  <th className="text-left py-3 px-3 font-semibold text-gray-700">권한</th>
                  <th className="text-center py-3 px-2">
                    <span className="inline-flex items-center gap-1 px-2 py-1 bg-amber-100 text-amber-700 rounded-full text-xs font-bold">
                      👑 Admin
                    </span>
                  </th>
                  <th className="text-center py-3 px-2">
                    <span className="inline-flex items-center gap-1 px-2 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs font-bold">
                      ⭐ Manager
                    </span>
                  </th>
                  <th className="text-center py-3 px-2">
                    <span className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-700 rounded-full text-xs font-bold">
                      👤 Staff
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                <tr className="hover:bg-gray-50">
                  <td className="py-3 px-3 text-gray-700">고객 조회</td>
                  <td className="text-center py-3 px-2"><span className="text-xs text-green-600 font-medium">전체</span></td>
                  <td className="text-center py-3 px-2"><span className="text-xs text-blue-600 font-medium">자기 팀만</span></td>
                  <td className="text-center py-3 px-2"><span className="text-xs text-gray-500 font-medium">본인 담당만</span></td>
                </tr>
                <tr className="hover:bg-gray-50">
                  <td className="py-3 px-3 text-gray-700">고객 삭제</td>
                  <td className="text-center py-3 px-2"><Check size={16} className="inline text-green-500" /></td>
                  <td className="text-center py-3 px-2"><X size={16} className="inline text-red-400" /></td>
                  <td className="text-center py-3 px-2"><X size={16} className="inline text-red-400" /></td>
                </tr>
                <tr className="hover:bg-gray-50">
                  <td className="py-3 px-3 text-gray-700">담당자 변경</td>
                  <td className="text-center py-3 px-2"><Check size={16} className="inline text-green-500" /></td>
                  <td className="text-center py-3 px-2"><Check size={16} className="inline text-green-500" /></td>
                  <td className="text-center py-3 px-2"><X size={16} className="inline text-red-400" /></td>
                </tr>
                <tr className="hover:bg-gray-50">
                  <td className="py-3 px-3 text-gray-700">팀 관리 (추가/삭제)</td>
                  <td className="text-center py-3 px-2"><Check size={16} className="inline text-green-500" /></td>
                  <td className="text-center py-3 px-2"><X size={16} className="inline text-red-400" /></td>
                  <td className="text-center py-3 px-2"><X size={16} className="inline text-red-400" /></td>
                </tr>
                <tr className="hover:bg-gray-50">
                  <td className="py-3 px-3 text-gray-700">팀원 추가</td>
                  <td className="text-center py-3 px-2"><Check size={16} className="inline text-green-500" /></td>
                  <td className="text-center py-3 px-2"><X size={16} className="inline text-red-400" /></td>
                  <td className="text-center py-3 px-2"><X size={16} className="inline text-red-400" /></td>
                </tr>
                <tr className="hover:bg-gray-50">
                  <td className="py-3 px-3 text-gray-700">팀원 수정/삭제</td>
                  <td className="text-center py-3 px-2"><Check size={16} className="inline text-green-500" /></td>
                  <td className="text-center py-3 px-2"><span className="text-xs text-blue-600 font-medium">자기 팀만</span></td>
                  <td className="text-center py-3 px-2"><X size={16} className="inline text-red-400" /></td>
                </tr>
                <tr className="hover:bg-gray-50">
                  <td className="py-3 px-3 text-gray-700">랜딩 관리</td>
                  <td className="text-center py-3 px-2"><span className="text-xs text-green-600 font-medium">전체</span></td>
                  <td className="text-center py-3 px-2"><span className="text-xs text-blue-600 font-medium">자기 팀만</span></td>
                  <td className="text-center py-3 px-2"><X size={16} className="inline text-red-400" /></td>
                </tr>
                <tr className="hover:bg-gray-50">
                  <td className="py-3 px-3 text-gray-700">색상/컬럼 설정</td>
                  <td className="text-center py-3 px-2"><Check size={16} className="inline text-green-500" /></td>
                  <td className="text-center py-3 px-2"><X size={16} className="inline text-red-400" /></td>
                  <td className="text-center py-3 px-2"><X size={16} className="inline text-red-400" /></td>
                </tr>
                <tr className="hover:bg-gray-50">
                  <td className="py-3 px-3 text-gray-700">관리자 도구 (CSV)</td>
                  <td className="text-center py-3 px-2"><Check size={16} className="inline text-green-500" /></td>
                  <td className="text-center py-3 px-2"><X size={16} className="inline text-red-400" /></td>
                  <td className="text-center py-3 px-2"><X size={16} className="inline text-red-400" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow border border-gray-200 opacity-75">
          <h3 className="text-lg font-bold mb-4 text-gray-500">시스템 설정 (준비중)</h3>
          <p className="text-gray-400 text-sm">
            Vercel 및 Supabase 연동 설정, API 키 관리 등이 이곳에 위치합니다.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AdminTools;
