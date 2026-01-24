import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Customer, CustomerCategory, CustomerStatus } from '../types';
import { Loader2, AlertCircle, CheckCircle2, AlertTriangle, X } from 'lucide-react';

// 테마 색상 프리셋 (TemplateModal.tsx와 동일)
const THEME_PRESETS = [
  { key: 'blue', gradient: 'from-blue-500 to-indigo-700', button: 'bg-blue-600 hover:bg-blue-700' },
  { key: 'emerald', gradient: 'from-emerald-500 to-teal-700', button: 'bg-emerald-600 hover:bg-emerald-700' },
  { key: 'violet', gradient: 'from-violet-500 to-purple-700', button: 'bg-violet-600 hover:bg-violet-700' },
  { key: 'rose', gradient: 'from-rose-500 to-pink-700', button: 'bg-rose-600 hover:bg-rose-700' },
  { key: 'amber', gradient: 'from-amber-500 to-orange-700', button: 'bg-amber-600 hover:bg-amber-700' },
  { key: 'cyan', gradient: 'from-cyan-500 to-blue-700', button: 'bg-cyan-600 hover:bg-cyan-700' },
  { key: 'slate', gradient: 'from-slate-600 to-slate-900', button: 'bg-slate-700 hover:bg-slate-800' },
] as const;

interface LandingPageProps {
  onSubmit: (c: Customer) => Promise<boolean>;
}

const LandingPage: React.FC<LandingPageProps> = ({ onSubmit }) => {
  // URL 파라미터 읽기
  const [searchParams] = useSearchParams();
  const source = searchParams.get('source') || '랜딩페이지_직접';
  const title = searchParams.get('title') || '빠른 대출 상담';
  const description = searchParams.get('desc') || '정보를 입력하시면 5분 내로 연락드립니다.';

  // 테마 색상 (URL 파라미터)
  const themeKey = searchParams.get('theme') || 'blue';
  const customColorParam = searchParams.get('color'); // hex without #

  // 현재 테마 정보
  const currentTheme = useMemo(() => {
    const preset = THEME_PRESETS.find(p => p.key === themeKey);
    if (preset) {
      return {
        gradient: preset.gradient,
        button: preset.button,
        customColor: null,
      };
    }
    // 커스텀 색상일 경우
    const customColor = customColorParam ? `#${customColorParam}` : '#3b82f6';
    return {
      gradient: null,
      button: null,
      customColor,
    };
  }, [themeKey, customColorParam]);

  // 모달 커스텀 문구 (URL 파라미터)
  const successTitle = searchParams.get('successTitle') || '접수 완료';
  const successMessage = searchParams.get('successMsg') || '빠른 시일 내에 연락드리겠습니다.';
  const duplicateTitle = searchParams.get('dupTitle') || '이미 등록된 연락처';
  const duplicateMessage = searchParams.get('dupMsg') || '담당자가 확인 후 연락드리겠습니다.';

  // 폼 상태 (연락처만)
  const [phone, setPhone] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 모달 닫기 및 폼 초기화
  const handleCloseModal = useCallback(() => {
    setShowModal(false);
    setPhone('');
    setIsDuplicate(false);
  }, []);

  // Enter 키로 모달 닫기
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showModal && e.key === 'Enter') {
        e.preventDefault();
        handleCloseModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showModal, handleCloseModal]);


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const newCustomer: Customer = {
      id: `ext-${Date.now()}`,
      source: source, // URL 파라미터에서 동적으로
      category: CustomerCategory.New,
      status: CustomerStatus.Potential,
      name: '', // 빈 값 - 나중에 직원이 입력
      phone,
      neededAmount: 0, // placeholder - 나중에 직원이 수정
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      history: [],
      memos: [],
      birthDate: '',
      address: '',
      existingLoanAmount: 0,
      creditScore: 0,
      jobTitle: '',
      salary: 0,
      employmentTenure: '',
      loanPurpose: '',
      hasOverdue: false,
      hasLicense: false,
      hasInsurance: false,
      hasCreditCard: false,
      isDuplicate: false,
    };

    try {
      const dup = await onSubmit(newCustomer);
      setIsDuplicate(dup);
      setShowModal(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : '접수 중 오류가 발생했습니다. 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Completion Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-6 text-center relative">
            {/* Close button */}
            <button
              onClick={handleCloseModal}
              className="absolute top-3 right-3 p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors"
            >
              <X size={20} />
            </button>

            {isDuplicate ? (
              <>
                <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <AlertTriangle className="w-8 h-8 text-yellow-600" />
                </div>
                <h2 className="text-xl font-bold text-gray-800 mb-2">{duplicateTitle}</h2>
                <p className="text-gray-600 text-sm">{duplicateMessage}</p>
              </>
            ) : (
              <>
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-8 h-8 text-green-600" />
                </div>
                <h2 className="text-xl font-bold text-gray-800 mb-2">{successTitle}</h2>
                <p className="text-gray-600 text-sm">{successMessage}</p>
              </>
            )}

            <button
              onClick={handleCloseModal}
              className={`mt-6 w-full text-white font-medium py-2.5 rounded-lg transition-colors ${currentTheme.button || ''}`}
              style={!currentTheme.button ? { backgroundColor: currentTheme.customColor } : undefined}
            >
              확인
            </button>
          </div>
        </div>
      )}

      {/* Main Landing Page */}
      <div
        className={`min-h-screen flex flex-col items-center justify-center p-4 ${currentTheme.gradient ? `bg-gradient-to-br ${currentTheme.gradient}` : ''}`}
        style={!currentTheme.gradient ? { background: `linear-gradient(to bottom right, ${currentTheme.customColor}, ${currentTheme.customColor}dd)` } : undefined}
      >
        <div className="bg-white w-full max-w-md p-8 rounded-xl shadow-2xl">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-extrabold text-slate-900 mb-2">{title}</h1>
            <p className="text-slate-500">{description}</p>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">연락처</label>
              <input
                required
                type="tel"
                value={phone}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^0-9]/g, '');
                  let formatted = val;
                  if (val.length > 3 && val.length <= 7) {
                    formatted = `${val.slice(0, 3)}-${val.slice(3)}`;
                  } else if (val.length > 7) {
                    formatted = `${val.slice(0, 3)}-${val.slice(3, 7)}-${val.slice(7, 11)}`;
                  }
                  setPhone(formatted);
                }}
                className="w-full border-gray-300 rounded-md shadow-sm p-3 border focus:ring-blue-500 focus:border-blue-500"
                placeholder="010-0000-0000"
                disabled={loading}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full text-white font-bold py-3 rounded-md transition-colors shadow-lg mt-4 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${currentTheme.button || ''}`}
              style={!currentTheme.button ? { backgroundColor: currentTheme.customColor } : undefined}
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  접수 중...
                </>
              ) : (
                '무료 상담 신청하기'
              )}
            </button>
          </form>
          <p className="text-xs text-gray-400 mt-6 text-center">
            귀하의 정보는 암호화되어 안전하게 처리됩니다.
          </p>
        </div>
      </div>
    </>
  );
};

export default LandingPage;
