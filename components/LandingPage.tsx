import React, { useState } from 'react';
import { Customer, CustomerCategory, CustomerStatus } from '../types';
import { Loader2, AlertCircle } from 'lucide-react';

interface LandingPageProps {
  onSubmit: (c: Customer) => Promise<boolean>;
}

const LandingPage: React.FC<LandingPageProps> = ({ onSubmit }) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const newCustomer: Customer = {
      id: `ext-${Date.now()}`,
      source: '랜딩페이지_직접',
      category: CustomerCategory.New,
      status: CustomerStatus.Potential,
      name,
      phone,
      neededAmount: Number(amount) * 10000,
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
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : '접수 중 오류가 발생했습니다. 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="bg-white p-8 rounded-lg shadow-lg text-center max-w-md w-full">
          {isDuplicate ? (
            <>
              <div className="w-16 h-16 bg-yellow-100 text-yellow-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">!</span>
              </div>
              <h2 className="text-2xl font-bold text-gray-800 mb-2">접수 완료 (중복)</h2>
              <p className="text-gray-600">이미 등록된 연락처입니다.<br/>담당자가 확인 후 연락드리겠습니다.</p>
            </>
          ) : (
             <>
              <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">✓</span>
              </div>
              <h2 className="text-2xl font-bold text-gray-800 mb-2">접수 완료</h2>
              <p className="text-gray-600">상담 신청이 성공적으로 접수되었습니다.<br/>빠른 시일 내에 연락드리겠습니다.</p>
            </>
          )}
          <button
            onClick={() => window.location.reload()}
            className="mt-6 text-blue-500 underline text-sm"
          >
            돌아가기
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-500 to-indigo-700 flex flex-col items-center justify-center p-4">
      <div className="bg-white w-full max-w-md p-8 rounded-xl shadow-2xl">
        <div className="text-center mb-8">
            <h1 className="text-3xl font-extrabold text-slate-900 mb-2">빠른 대출 상담</h1>
            <p className="text-slate-500">정보를 입력하시면 5분 내로 연락드립니다.</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
            <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">이름</label>
                <input
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full border-gray-300 rounded-md shadow-sm p-3 border focus:ring-blue-500 focus:border-blue-500"
                    placeholder="홍길동"
                    disabled={loading}
                />
            </div>
            <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">연락처</label>
                <input
                    required
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full border-gray-300 rounded-md shadow-sm p-3 border focus:ring-blue-500 focus:border-blue-500"
                    placeholder="010-0000-0000"
                    disabled={loading}
                />
            </div>
            <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">필요 금액 (만원)</label>
                <input
                    required
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full border-gray-300 rounded-md shadow-sm p-3 border focus:ring-blue-500 focus:border-blue-500"
                    placeholder="1000"
                    disabled={loading}
                />
            </div>

            <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 text-white font-bold py-3 rounded-md hover:bg-blue-700 transition-colors shadow-lg mt-4 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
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
  );
};

export default LandingPage;
