import { useEffect, useRef, useCallback } from 'react';

const MODAL_STATE_KEY = 'crm_modal';

interface UseModalBackButtonOptions {
  isOpen: boolean;
  onClose: () => void;
  modalId: string;
  disabled?: boolean;
}

/**
 * 모바일에서 브라우저 뒤로가기 버튼으로 모달을 닫을 수 있게 해주는 훅
 *
 * 동작 방식:
 * 1. 모달 열릴 때: history.pushState()로 새 히스토리 엔트리 추가
 * 2. 뒤로가기 시: popstate 이벤트 감지하여 onClose 호출
 * 3. 수동으로 닫힐 때: history.back()으로 히스토리 정리
 */
export function useModalBackButton({
  isOpen,
  onClose,
  modalId,
  disabled = false,
}: UseModalBackButtonOptions): void {
  // 히스토리 상태 추가 여부 추적
  const hasAddedHistoryRef = useRef(false);
  // popstate에서 닫기 중인지 추적 (중복 history.back 방지)
  const isClosingFromPopstateRef = useRef(false);

  const handlePopState = useCallback((event: PopStateEvent) => {
    // 우리가 추가한 히스토리 상태가 있고, 뒤로가기로 빠져나갔을 때
    if (hasAddedHistoryRef.current) {
      const currentState = event.state;
      const isOurModalState = currentState?.[MODAL_STATE_KEY] === modalId;

      // 현재 state가 우리 모달이 아니면 = 뒤로가기로 빠져나감
      if (!isOurModalState) {
        hasAddedHistoryRef.current = false;
        isClosingFromPopstateRef.current = true;
        onClose();
        // 다음 틱에서 플래그 리셋
        setTimeout(() => {
          isClosingFromPopstateRef.current = false;
        }, 0);
      }
    }
  }, [onClose, modalId]);

  useEffect(() => {
    if (disabled) return;

    if (isOpen && !hasAddedHistoryRef.current) {
      // 모달이 열림 - 히스토리 상태 추가
      const state = { [MODAL_STATE_KEY]: modalId };
      window.history.pushState(state, '', window.location.href);
      hasAddedHistoryRef.current = true;
    }

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isOpen, modalId, disabled, handlePopState]);

  // 모달이 닫힐 때 (X 버튼 등) 히스토리 정리
  useEffect(() => {
    if (disabled) return;

    // isOpen이 false로 바뀌었고, 히스토리를 추가했었고, popstate에서 닫은 게 아닐 때
    if (!isOpen && hasAddedHistoryRef.current && !isClosingFromPopstateRef.current) {
      hasAddedHistoryRef.current = false;
      window.history.back();
    }
  }, [isOpen, disabled]);

  // 컴포넌트 언마운트 시 정리
  useEffect(() => {
    return () => {
      if (hasAddedHistoryRef.current && !isClosingFromPopstateRef.current) {
        window.history.back();
        hasAddedHistoryRef.current = false;
      }
    };
  }, []);
}
