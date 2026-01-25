import { useEffect, useRef, useCallback } from 'react';

const MODAL_STATE_KEY = 'crm_modal';

// StrictMode 대응을 위한 전역 타임아웃 관리 (모듈 레벨)
// modalId -> cleanup timeoutId
const pendingBacks = new Map<string, ReturnType<typeof setTimeout>>();

interface UseModalBackButtonOptions {
  isOpen: boolean;
  onClose: () => void;
  modalId: string;
  disabled?: boolean;
}

/**
 * 모바일에서 브라우저 뒤로가기 버튼으로 모달을 닫을 수 있게 해주는 훅
 *
 * 동작 방식 (StrictMode 대응):
 * 1. 모달 열릴 때:
 *    - pendingBacks에 내 modalId로 잡힌 타임아웃이 있다면? -> 즉시 취소 (Unmount -> Remount 상황). history.pushState 생략 (기존 상태 유지)
 *    - 없다면? -> history.pushState()로 새 히스토리 엔트리 추가
 *
 * 2. 뒤로가기 시 (popstate):
 *    - onClose 호출
 *
 * 3. 수동으로 닫힐 때 혹은 Unmount:
 *    - 즉시 history.back() 하지 않고 setTimeout으로 지연 (약 20ms)
 *    - 타임아웃 ID를 pendingBacks에 저장
 *    - 만약 진짜 닫히는 거라면 타임아웃 실행되어 history.back() 수행
 *    - 만약 Remount 되는 거라면 (1번 로직에 의해) 타임아웃 취소되어 history.back() 실행 안 됨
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
  // 모달이 열릴 때의 URL 저장
  const initialUrlRef = useRef<string | null>(null);

  const handlePopState = useCallback((event: PopStateEvent) => {
    // 우리가 추가한 히스토리 상태가 있고, 뒤로가기로 빠져나갔을 때
    if (hasAddedHistoryRef.current) {
      const currentState = event.state;
      const isOurModalState = currentState?.[MODAL_STATE_KEY] === modalId;

      // 현재 state가 우리 모달이 아니면 = 뒤로가기로 진짜 빠져나감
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

    if (isOpen) {
      // 1. Check for pending back (StrictMode remount case)
      const pendingTimeout = pendingBacks.get(modalId);
      if (pendingTimeout) {
        // 취소하고, history push도 스킵 (이미 push된 상태가 유지되고 있음)
        clearTimeout(pendingTimeout);
        pendingBacks.delete(modalId);
        // 상태 복구
        hasAddedHistoryRef.current = true;
        initialUrlRef.current = window.location.href; // 현재 URL은 이미 모달 상태임
      } else if (!hasAddedHistoryRef.current) {
        // 2. Normal open
        const state = { [MODAL_STATE_KEY]: modalId };
        initialUrlRef.current = window.location.href;
        window.history.pushState(state, '', window.location.href);
        hasAddedHistoryRef.current = true;
      }
    }

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);

      // Cleanup logic
      if (isOpen && hasAddedHistoryRef.current && !isClosingFromPopstateRef.current) {
        // Unmount or isOpen becoming false
        // Delay the back action to see if we remount immediately
        const timeoutId = setTimeout(() => {
          pendingBacks.delete(modalId);
          // Check URL safety before backing
          if (initialUrlRef.current === window.location.href) {
            window.history.back();
          }
          hasAddedHistoryRef.current = false;
          initialUrlRef.current = null;
        }, 20); // Small delay to catch StrictMode remount

        pendingBacks.set(modalId, timeoutId);
      }
    };
  }, [isOpen, modalId, disabled, handlePopState]);
}
