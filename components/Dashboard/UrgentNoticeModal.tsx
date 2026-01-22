import React, { useState } from 'react';
import { AlertTriangle, X, ChevronLeft, ChevronRight, Check } from 'lucide-react';
import { Notice } from '../../types';

interface UrgentNoticeModalProps {
  notices: Notice[];
  onConfirm: (noticeId: string) => Promise<void>;
}

export const UrgentNoticeModal: React.FC<UrgentNoticeModalProps> = ({
  notices,
  onConfirm,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [confirmed, setConfirmed] = useState<Set<string>>(new Set());

  // 모든 공지가 확인되면 모달 닫기
  if (notices.length === 0 || confirmed.size === notices.length) {
    return null;
  }

  const currentNotice = notices[currentIndex];
  const isCurrentConfirmed = confirmed.has(currentNotice.id);
  const totalUnconfirmed = notices.length - confirmed.size;

  const handleConfirm = async () => {
    if (isCurrentConfirmed) return;

    setConfirming(true);
    try {
      await onConfirm(currentNotice.id);
      setConfirmed(prev => new Set([...prev, currentNotice.id]));

      // 다음 미확인 공지로 이동
      if (currentIndex < notices.length - 1) {
        // 다음 공지 찾기
        for (let i = currentIndex + 1; i < notices.length; i++) {
          if (!confirmed.has(notices[i].id)) {
            setCurrentIndex(i);
            break;
          }
        }
      }
    } catch (err) {
      console.error('Failed to confirm notice:', err);
    } finally {
      setConfirming(false);
    }
  };

  const goToPrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const goToNext = () => {
    if (currentIndex < notices.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[100]">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
        {/* Header */}
        <div className="bg-red-600 text-white p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-full">
              <AlertTriangle size={24} />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-bold">긴급 공지 확인 필요</h2>
              <p className="text-sm text-red-100">
                {totalUnconfirmed}개의 긴급 공지를 확인해야 합니다
              </p>
            </div>
          </div>
        </div>

        {/* Notice Content */}
        <div className="p-6">
          {/* Navigation indicator */}
          {notices.length > 1 && (
            <div className="flex items-center justify-between mb-4">
              <button
                onClick={goToPrev}
                disabled={currentIndex === 0}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronLeft size={20} />
              </button>
              <div className="flex gap-1">
                {notices.map((n, i) => (
                  <button
                    key={n.id}
                    onClick={() => setCurrentIndex(i)}
                    className={`w-2 h-2 rounded-full transition-colors ${
                      i === currentIndex
                        ? 'bg-red-600'
                        : confirmed.has(n.id)
                        ? 'bg-green-500'
                        : 'bg-gray-300'
                    }`}
                  />
                ))}
              </div>
              <button
                onClick={goToNext}
                disabled={currentIndex === notices.length - 1}
                className="p-1 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          )}

          {/* Notice Title */}
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2 py-1 bg-red-100 text-red-700 text-xs font-medium rounded">
                긴급
              </span>
              {isCurrentConfirmed && (
                <span className="px-2 py-1 bg-green-100 text-green-700 text-xs font-medium rounded flex items-center gap-1">
                  <Check size={12} />
                  확인됨
                </span>
              )}
            </div>
            <h3 className="text-xl font-bold text-gray-900">{currentNotice.title}</h3>
            <div className="text-sm text-gray-500 mt-1">
              {currentNotice.authorName || '관리자'} · {formatDate(currentNotice.createdAt)}
            </div>
          </div>

          {/* Notice Content */}
          {currentNotice.content && (
            <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 text-gray-700 whitespace-pre-wrap max-h-60 overflow-y-auto">
              {currentNotice.content}
            </div>
          )}

          {/* Expiry Info */}
          {currentNotice.expiresAt && (
            <div className="mt-4 text-sm text-gray-500">
              만료일: {new Date(currentNotice.expiresAt).toLocaleDateString('ko-KR')}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-6">
          <button
            onClick={handleConfirm}
            disabled={confirming || isCurrentConfirmed}
            className={`w-full py-3 rounded-lg font-medium text-white transition-colors ${
              isCurrentConfirmed
                ? 'bg-green-500 cursor-default'
                : confirming
                ? 'bg-red-400 cursor-wait'
                : 'bg-red-600 hover:bg-red-700'
            }`}
          >
            {isCurrentConfirmed ? (
              <span className="flex items-center justify-center gap-2">
                <Check size={18} />
                확인 완료
              </span>
            ) : confirming ? (
              '확인 처리 중...'
            ) : (
              '확인했습니다'
            )}
          </button>

          {!isCurrentConfirmed && (
            <p className="text-center text-xs text-gray-500 mt-3">
              이 공지를 확인하지 않으면 다른 작업을 할 수 없습니다
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default UrgentNoticeModal;
