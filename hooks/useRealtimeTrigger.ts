import { useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { RealtimePostgresChangesPayload } from '@supabase/supabase-js';

/**
 * Supabase Realtime을 사용하여 테이블 변경사항을 감지하는 훅
 * @param onTrigger 변경 감지 시 실행할 콜백 함수 (예: refetch)
 * @param table 감지할 테이블 이름 (기본값: 'customers')
 * @param event 감지할 이벤트 (기본값: 'INSERT') - 'INSERT', 'UPDATE', 'DELETE', '*'
 */
export function useRealtimeTrigger(
    onTrigger: () => void,
    table: string = 'customers',
    event: 'INSERT' | 'UPDATE' | 'DELETE' | '*' = 'INSERT'
) {
    const onTriggerRef = useRef(onTrigger);

    // 최신 콜백 유지
    useEffect(() => {
        onTriggerRef.current = onTrigger;
    }, [onTrigger]);

    useEffect(() => {
        // 채널 생성 및 구독
        // 타입 오류 해결을 위해 any로 우회하거나 정확한 타입을 맞춰야 함
        // 여기서는 간단히 채널 구독 로직을 수행
        const channel = supabase
            .channel(`public:${table}`)
            .on(
                'postgres_changes' as any, // 타입 오류 방지
                {
                    event: event,
                    schema: 'public',
                    table: table,
                },
                (payload: RealtimePostgresChangesPayload<any>) => {
                    console.log(`[RealtimeTrigger] ${table} ${event} detected:`, payload);
                    // 변경 감지 시 콜백 실행
                    if (onTriggerRef.current) {
                        onTriggerRef.current();
                    }
                }
            )
            .subscribe((status) => {
                if (status === 'SUBSCRIBED') {
                    console.log(`[RealtimeTrigger] Subscribed to ${table} ${event}`);
                }
            });

        // 클린업: 구독 해제
        return () => {
            supabase.removeChannel(channel);
        };
    }, [table, event]);
}
