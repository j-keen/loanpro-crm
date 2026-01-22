import { useEffect, useRef, useState } from 'react';

interface Stats {
  total: number;
  completed: number;
  potential: number;
  blacklist: number;
}

interface DeltaValues {
  total: number;
  completed: number;
  potential: number;
  blacklist: number;
}

interface UseDashboardDeltaReturn {
  deltas: DeltaValues | null;
  clearDeltas: () => void;
}

export function useDashboardDelta(currentStats: Stats): UseDashboardDeltaReturn {
  const prevStatsRef = useRef<Stats | null>(null);
  const [deltas, setDeltas] = useState<DeltaValues | null>(null);
  const clearTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // 이전 값이 있으면 변화량 계산
    if (prevStatsRef.current) {
      const newDeltas: DeltaValues = {
        total: currentStats.total - prevStatsRef.current.total,
        completed: currentStats.completed - prevStatsRef.current.completed,
        potential: currentStats.potential - prevStatsRef.current.potential,
        blacklist: currentStats.blacklist - prevStatsRef.current.blacklist,
      };

      // 변화가 있으면 deltas 설정
      const hasChange = Object.values(newDeltas).some(v => v !== 0);
      if (hasChange) {
        setDeltas(newDeltas);

        // 10초 후 자동으로 델타 초기화 (애니메이션 후 사라짐)
        if (clearTimeoutRef.current) {
          clearTimeout(clearTimeoutRef.current);
        }
        clearTimeoutRef.current = setTimeout(() => {
          setDeltas(null);
        }, 10000);
      }
    }

    // 현재 값을 이전 값으로 저장
    prevStatsRef.current = { ...currentStats };

    return () => {
      if (clearTimeoutRef.current) {
        clearTimeout(clearTimeoutRef.current);
      }
    };
  }, [currentStats.total, currentStats.completed, currentStats.potential, currentStats.blacklist]);

  const clearDeltas = () => {
    setDeltas(null);
    if (clearTimeoutRef.current) {
      clearTimeout(clearTimeoutRef.current);
      clearTimeoutRef.current = null;
    }
  };

  return { deltas, clearDeltas };
}
