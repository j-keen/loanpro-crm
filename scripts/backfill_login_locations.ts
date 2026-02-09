/**
 * 기존 로그인 이력 IP 주소에 지역정보 일괄 업데이트 스크립트
 *
 * 사용법:
 *   1. .env 파일에 VITE_SUPABASE_URL, VITE_SUPABASE_SERVICE_ROLE_KEY 설정
 *      (RLS UPDATE 정책이 없으므로 service_role 키가 반드시 필요합니다)
 *   2. npx tsx scripts/backfill_login_locations.ts
 *
 * ip-api.com 무료 제한: 분당 45회 (배치 API는 1회 요청에 최대 100개 IP)
 */

import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_SERVICE_ROLE_KEY in .env (service_role 키 필수)');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

interface GeoResult {
  status: string;
  query: string;
  countryCode?: string;
  city?: string;
}

async function main() {
  console.log('=== 로그인 이력 지역정보 백필 시작 ===\n');

  // 1. country가 NULL인 고유 IP 목록 조회
  const { data: records, error } = await supabase
    .from('login_history')
    .select('ip_address')
    .is('country', null);

  if (error) {
    console.error('DB 조회 실패:', error.message);
    process.exit(1);
  }

  const uniqueIps = [...new Set(records?.map(r => r.ip_address).filter(Boolean))];
  console.log(`지역정보 없는 고유 IP: ${uniqueIps.length}개\n`);

  if (uniqueIps.length === 0) {
    console.log('업데이트할 IP가 없습니다.');
    return;
  }

  // 2. 100개씩 배치로 ip-api.com 호출
  const BATCH_SIZE = 100;
  let updated = 0;
  let failed = 0;

  for (let i = 0; i < uniqueIps.length; i += BATCH_SIZE) {
    const batch = uniqueIps.slice(i, i + BATCH_SIZE);
    console.log(`배치 ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(uniqueIps.length / BATCH_SIZE)} (${batch.length}개 IP)`);

    try {
      const response = await fetch('http://ip-api.com/batch?fields=status,query,countryCode,city', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(batch.map(ip => ({ query: ip }))),
      });

      if (!response.ok) {
        console.error(`  API 오류: ${response.status} ${response.statusText}`);
        failed += batch.length;
        continue;
      }

      const results: GeoResult[] = await response.json();

      // 3. 각 IP별로 DB 업데이트
      for (const result of results) {
        if (result.status === 'success' && result.countryCode) {
          const { error: updateError } = await supabase
            .from('login_history')
            .update({
              country: result.countryCode,
              city: result.city || null,
            })
            .eq('ip_address', result.query)
            .is('country', null);

          if (updateError) {
            console.error(`  ${result.query} 업데이트 실패:`, updateError.message);
            failed++;
          } else {
            console.log(`  ${result.query} → ${result.countryCode} ${result.city || ''}`);
            updated++;
          }
        } else {
          console.warn(`  ${result.query} 조회 실패 (status: ${result.status})`);
          failed++;
        }
      }
    } catch (err) {
      console.error(`  배치 요청 실패:`, err);
      failed += batch.length;
    }

    // ip-api.com 속도 제한 준수 (분당 45회, 배치는 1회로 카운트)
    if (i + BATCH_SIZE < uniqueIps.length) {
      console.log('  2초 대기...');
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }

  console.log(`\n=== 완료 ===`);
  console.log(`업데이트 성공: ${updated}개 IP`);
  console.log(`실패: ${failed}개 IP`);
}

main().catch(console.error);
