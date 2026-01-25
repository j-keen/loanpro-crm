/**
 * E2E 테스트용 데이터 Seed 스크립트
 *
 * 사용법: npx tsx scripts/seed-test.ts
 *
 * 생성되는 데이터:
 * - 테스트 계정 3개 (Admin, Manager, Staff)
 * - 팀 2개 (Team A, Team B)
 * - 고객 20명 (각 팀 10명씩)
 * - 랜딩 템플릿 2개
 * - 공지사항 3개
 */

import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import { resolve } from 'path';

// Load environment variables from .env.local
dotenv.config({ path: resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase environment variables');
  console.error('Make sure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set in .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// 테스트 계정 정보
const TEST_ACCOUNTS = [
  {
    email: 'admin@test.loan.local',
    password: 'test1234!!',
    name: '테스트관리자',
    role: 'Admin',
    teamName: null,
  },
  {
    email: 'manager@test.loan.local',
    password: 'test1234!!',
    name: '테스트실장',
    role: 'Manager',
    teamName: 'Test Team A',
  },
  {
    email: 'staff@test.loan.local',
    password: 'test1234!!',
    name: '테스트팀원',
    role: 'Staff',
    teamName: 'Test Team A',
  },
];

// 테스트 팀
const TEST_TEAMS = [
  { name: 'Test Team A' },
  { name: 'Test Team B' },
];

// 테스트 고객 데이터
const TEST_CUSTOMERS_TEAM_A = [
  { name: '김철수', phone: '01011110001', category: '신규고객', status: '가망고객' },
  { name: '이영희', phone: '01011110002', category: '기존고객', status: '진행중' },
  { name: '박지민', phone: '01011110003', category: 'VIP', status: '완료' },
  { name: '최수진', phone: '01011110004', category: '신규고객', status: '재통화' },
  { name: '정민호', phone: '01011110005', category: '기존고객', status: '부재' },
  { name: '강하늘', phone: '01011110006', category: '신규고객', status: '취소' },
  { name: '윤서연', phone: '01011110007', category: 'VIP', status: '가망고객' },
  { name: '임재현', phone: '01011110008', category: '기존고객', status: '진행중' },
  { name: '한소희', phone: '01011110009', category: '신규고객', status: '완료' },
  { name: '오준영', phone: '01011110010', category: '사고자(블랙)', status: '취소' },
];

const TEST_CUSTOMERS_TEAM_B = [
  { name: '송민아', phone: '01022220001', category: '신규고객', status: '가망고객' },
  { name: '장우혁', phone: '01022220002', category: '기존고객', status: '진행중' },
  { name: '권나라', phone: '01022220003', category: 'VIP', status: '완료' },
  { name: '신동엽', phone: '01022220004', category: '신규고객', status: '재통화' },
  { name: '배수지', phone: '01022220005', category: '기존고객', status: '부재' },
  { name: '류준열', phone: '01022220006', category: '신규고객', status: '취소' },
  { name: '김태리', phone: '01022220007', category: 'VIP', status: '가망고객' },
  { name: '이병헌', phone: '01022220008', category: '기존고객', status: '진행중' },
  { name: '전지현', phone: '01022220009', category: '신규고객', status: '완료' },
  { name: '공유님', phone: '01022220010', category: '사고자(블랙)', status: '취소' },
];

// 테스트 랜딩 템플릿
const TEST_TEMPLATES = [
  {
    name: 'Test Landing A',
    source: 'test-landing-a',
    title: '무료 상담 신청',
    description: '전문 상담사가 도와드립니다',
    theme_color: 'blue',
    success_title: '신청 완료',
    success_message: '빠른 시일 내에 연락드리겠습니다.',
    duplicate_title: '이미 신청됨',
    duplicate_message: '이미 상담 신청이 완료된 번호입니다.',
  },
  {
    name: 'Test Landing B',
    source: 'test-landing-b',
    title: '빠른 대출 상담',
    description: '24시간 상담 가능',
    theme_color: 'emerald',
    custom_color: '#10b981',
    success_title: '접수 완료',
    success_message: '담당자가 곧 연락드립니다.',
    duplicate_title: '중복 접수',
    duplicate_message: '이미 접수된 전화번호입니다.',
  },
];

// 테스트 공지사항
const TEST_NOTICES = [
  {
    title: '[긴급] 테스트 긴급 공지',
    content: '이것은 E2E 테스트용 긴급 공지입니다.',
    priority: 'urgent',
    target_type: 'all',
    is_pinned: true,
  },
  {
    title: '일반 테스트 공지',
    content: '일반 공지 테스트 내용입니다.',
    priority: 'normal',
    target_type: 'all',
    is_pinned: false,
  },
  {
    title: 'Team A 전용 공지',
    content: 'Team A 팀원들에게만 표시되는 공지입니다.',
    priority: 'important',
    target_type: 'team',
    is_pinned: false,
  },
];

async function seedTestData() {
  console.log('🚀 E2E 테스트 데이터 시드 시작...\n');

  try {
    // 1. 기존 테스트 데이터 정리
    console.log('🧹 기존 테스트 데이터 정리 중...');
    await cleanupTestData();

    // 2. 팀 생성
    console.log('\n📁 테스트 팀 생성 중...');
    const teams = await createTeams();

    // 3. 테스트 계정 및 팀원 생성
    console.log('\n👥 테스트 계정 생성 중...');
    const members = await createTestAccounts(teams);

    // 4. 고객 데이터 생성
    console.log('\n📋 테스트 고객 생성 중...');
    await createCustomers(teams, members);

    // 5. 랜딩 템플릿 생성
    console.log('\n🎨 테스트 랜딩 템플릿 생성 중...');
    await createTemplates(teams);

    // 6. 공지사항 생성
    console.log('\n📢 테스트 공지사항 생성 중...');
    await createNotices(teams, members);

    console.log('\n✅ E2E 테스트 데이터 시드 완료!');
    console.log('\n📝 테스트 계정 정보:');
    TEST_ACCOUNTS.forEach(acc => {
      console.log(`   - ${acc.role}: ${acc.email} / ${acc.password}`);
    });

  } catch (error) {
    console.error('❌ 시드 실패:', error);
    process.exit(1);
  }
}

async function cleanupTestData() {
  // 테스트 데이터만 삭제 (phone이 0101111 또는 0102222로 시작하는 고객)
  await supabase
    .from('customers')
    .delete()
    .or('phone.like.0101111%,phone.like.0102222%');

  // 테스트 템플릿 삭제
  await supabase
    .from('landing_templates')
    .delete()
    .like('source', 'test-%');

  // 테스트 공지사항 삭제
  await supabase
    .from('notices')
    .delete()
    .like('title', '%테스트%');

  // 테스트 팀원 삭제 (이름이 '테스트'로 시작하는)
  await supabase
    .from('team_members')
    .delete()
    .like('name', '테스트%');

  // 테스트 팀 삭제
  await supabase
    .from('teams')
    .delete()
    .like('name', 'Test Team%');

  console.log('   ✓ 기존 테스트 데이터 정리 완료');
}

async function createTeams() {
  const teamMap: Record<string, string> = {};

  for (const team of TEST_TEAMS) {
    const { data, error } = await supabase
      .from('teams')
      .insert({ name: team.name })
      .select('id')
      .single();

    if (error) {
      console.error(`   ❌ 팀 생성 실패 (${team.name}):`, error.message);
      continue;
    }

    teamMap[team.name] = data.id;
    console.log(`   ✓ ${team.name} 생성 (ID: ${data.id})`);
  }

  return teamMap;
}

async function createTestAccounts(teams: Record<string, string>) {
  const memberMap: Record<string, { id: string; teamId: string | null }> = {};

  for (const account of TEST_ACCOUNTS) {
    const teamId = account.teamName ? teams[account.teamName] : null;

    // team_members 테이블에 추가 (auth 계정 없이)
    const { data, error } = await supabase
      .from('team_members')
      .insert({
        name: account.name,
        role: account.role,
        team_id: teamId,
        // auth_user_id는 실제 로그인 시 연결됨
      })
      .select('id')
      .single();

    if (error) {
      console.error(`   ❌ 팀원 생성 실패 (${account.name}):`, error.message);
      continue;
    }

    memberMap[account.role] = { id: data.id, teamId };
    console.log(`   ✓ ${account.name} (${account.role}) 생성 - ${account.email}`);
  }

  return memberMap;
}

async function createCustomers(
  teams: Record<string, string>,
  members: Record<string, { id: string; teamId: string | null }>
) {
  const teamAId = teams['Test Team A'];
  const teamBId = teams['Test Team B'];
  const managerId = members['Manager']?.id;
  const staffId = members['Staff']?.id;

  // Team A 고객 생성 (일부는 Staff에게 할당)
  for (let i = 0; i < TEST_CUSTOMERS_TEAM_A.length; i++) {
    const customer = TEST_CUSTOMERS_TEAM_A[i];
    const assignedMemberId = i < 5 ? staffId : managerId; // 5명은 Staff, 5명은 Manager

    const { error } = await supabase.from('customers').insert({
      ...customer,
      assigned_team_id: teamAId,
      assigned_member_id: assignedMemberId,
      source: 'test-landing-a',
    });

    if (error) {
      console.error(`   ❌ 고객 생성 실패 (${customer.name}):`, error.message);
    }
  }
  console.log(`   ✓ Team A 고객 ${TEST_CUSTOMERS_TEAM_A.length}명 생성`);

  // Team B 고객 생성
  for (const customer of TEST_CUSTOMERS_TEAM_B) {
    const { error } = await supabase.from('customers').insert({
      ...customer,
      assigned_team_id: teamBId,
      source: 'test-landing-b',
    });

    if (error) {
      console.error(`   ❌ 고객 생성 실패 (${customer.name}):`, error.message);
    }
  }
  console.log(`   ✓ Team B 고객 ${TEST_CUSTOMERS_TEAM_B.length}명 생성`);
}

async function createTemplates(teams: Record<string, string>) {
  const teamAId = teams['Test Team A'];
  const teamBId = teams['Test Team B'];

  for (let i = 0; i < TEST_TEMPLATES.length; i++) {
    const template = TEST_TEMPLATES[i];
    const teamId = i === 0 ? teamAId : teamBId;

    const { error } = await supabase.from('landing_templates').insert({
      ...template,
      team_id: teamId,
    });

    if (error) {
      console.error(`   ❌ 템플릿 생성 실패 (${template.name}):`, error.message);
    } else {
      console.log(`   ✓ ${template.name} 생성`);
    }
  }
}

async function createNotices(
  teams: Record<string, string>,
  members: Record<string, { id: string; teamId: string | null }>
) {
  const teamAId = teams['Test Team A'];
  const adminId = members['Admin']?.id;

  for (const notice of TEST_NOTICES) {
    const insertData: any = {
      ...notice,
      created_by: adminId,
      expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30일 후 만료
    };

    // 팀 대상 공지인 경우 target_id 설정
    if (notice.target_type === 'team') {
      insertData.target_id = teamAId;
    }

    const { error } = await supabase.from('notices').insert(insertData);

    if (error) {
      console.error(`   ❌ 공지 생성 실패 (${notice.title}):`, error.message);
    } else {
      console.log(`   ✓ ${notice.title} 생성`);
    }
  }
}

// 스크립트 실행
seedTestData();
