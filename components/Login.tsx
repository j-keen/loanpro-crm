import React, { useState } from 'react';
import { Database, Lock, User, AlertCircle } from 'lucide-react';
import { useGlobalSettings } from '../hooks/useGlobalSettings';
import { SiteBranding } from '../types';

interface LoginProps {
  onLogin: (email: string, password: string) => Promise<void>;
  previewBranding?: SiteBranding;
}

const Login: React.FC<LoginProps> = ({ onLogin, previewBranding }) => {
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { branding: globalBranding } = useGlobalSettings();

  // 프리뷰가 있으면 그것을 사용, 없으면 전역 설정 사용
  const branding = previewBranding || globalBranding;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      // ID에 @loan.local 자동 추가 (기존 이메일 형식은 그대로 사용)
      const loginEmail = loginId.includes('@') ? loginId : `${loginId}@loan.local`;
      // 비밀번호에 !! 자동 추가 (6자 미만인 경우 - Supabase 최소 요구사항 충족)
      const loginPassword = password.length < 6 ? `${password}!!` : password;
      await onLogin(loginEmail, loginPassword);
    } catch (err) {
      setError(err instanceof Error ? err.message : '로그인에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md p-8 rounded-xl shadow-2xl">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Database className="w-10 h-10 text-blue-600" />
            <h1 className="text-3xl font-extrabold text-slate-900">{branding?.loginTitle || 'LoanPro CRM'}</h1>
          </div>
          <p className="text-slate-500">{branding?.loginSubtitle || '관리자 로그인'}</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">로그인 ID</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                required
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                placeholder="admin"
                disabled={loading}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">비밀번호</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                placeholder="••••••••"
                disabled={loading}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white font-bold py-3 rounded-lg hover:bg-blue-700 transition-colors shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                로그인 중...
              </>
            ) : (
              '로그인'
            )}
          </button>
        </form>

        <p className="text-xs text-gray-400 mt-8 text-center">
          LoanPro CRM v1.0 - 고객 관계 관리 시스템
        </p>
      </div>
    </div>
  );
};

export default Login;
