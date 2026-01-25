/**
 * E2E 테스트용 데이터 정의
 */

// 고객 분류
export const CUSTOMER_CATEGORIES = ['신규고객', '기존고객', '사고자(블랙)', 'VIP'] as const;

// 고객 상태
export const CUSTOMER_STATUSES = ['가망고객', '진행중', '완료', '재통화', '부재', '취소'] as const;

// 테스트 팀
export const TEST_TEAMS = [
  { name: 'Team A', id: 'team-a' },
  { name: 'Team B', id: 'team-b' },
] as const;

// 테스트 고객 데이터
export const TEST_CUSTOMERS = {
  // Team A 고객들
  teamA: [
    {
      name: '김철수',
      phone: '01012345671',
      category: '신규고객',
      status: '가망고객',
      source: 'test-landing-a',
    },
    {
      name: '이영희',
      phone: '01012345672',
      category: '기존고객',
      status: '진행중',
      source: 'test-landing-a',
    },
    {
      name: '박지민',
      phone: '01012345673',
      category: 'VIP',
      status: '완료',
      source: 'test-landing-a',
    },
    {
      name: '최수진',
      phone: '01012345674',
      category: '신규고객',
      status: '재통화',
      source: 'test-landing-a',
    },
    {
      name: '정민호',
      phone: '01012345675',
      category: '기존고객',
      status: '부재',
      source: 'test-landing-a',
    },
  ],
  // Team B 고객들
  teamB: [
    {
      name: '강하늘',
      phone: '01098765431',
      category: '신규고객',
      status: '가망고객',
      source: 'test-landing-b',
    },
    {
      name: '윤서연',
      phone: '01098765432',
      category: 'VIP',
      status: '진행중',
      source: 'test-landing-b',
    },
    {
      name: '임재현',
      phone: '01098765433',
      category: '기존고객',
      status: '완료',
      source: 'test-landing-b',
    },
  ],
};

// 중복 테스트용 고객
export const DUPLICATE_TEST_CUSTOMER = {
  name: '중복테스트',
  phone: '01011112222', // 중복 체크용 고유 번호
  category: '신규고객',
  status: '가망고객',
};

// 신규 고객 생성 테스트용
export const NEW_CUSTOMER_DATA = {
  name: '테스트신규',
  phone: '01099998888',
  category: '신규고객',
  status: '가망고객',
  birthDate: '1990.01.01',
};

// 테스트 랜딩 템플릿
export const TEST_TEMPLATES = [
  {
    name: '테스트 템플릿 A',
    source: 'test-landing-a',
    teamName: 'Team A',
    title: '무료 상담 신청',
    description: '전문 상담사가 도와드립니다',
    themeColor: 'blue',
  },
  {
    name: '테스트 템플릿 B',
    source: 'test-landing-b',
    teamName: 'Team B',
    title: '빠른 대출 상담',
    description: '24시간 상담 가능',
    themeColor: 'emerald',
    customColor: '#10b981',
  },
];

// 테스트 공지사항
export const TEST_NOTICES = [
  {
    title: '긴급 테스트 공지',
    content: '이것은 긴급 공지 테스트입니다.',
    priority: 'urgent',
    targetType: 'all',
  },
  {
    title: '일반 테스트 공지 1',
    content: '일반 공지 내용입니다.',
    priority: 'normal',
    targetType: 'all',
  },
  {
    title: 'Team A 공지',
    content: 'Team A 전용 공지입니다.',
    priority: 'important',
    targetType: 'team',
    targetTeamName: 'Team A',
  },
];

// 테마 색상 프리셋
export const THEME_PRESETS = {
  blue: {
    name: 'Blue',
    primary: '#3b82f6',
    gradient: 'from-blue-500 to-blue-600',
  },
  emerald: {
    name: 'Emerald',
    primary: '#10b981',
    gradient: 'from-emerald-500 to-emerald-600',
  },
  violet: {
    name: 'Violet',
    primary: '#8b5cf6',
    gradient: 'from-violet-500 to-violet-600',
  },
  rose: {
    name: 'Rose',
    primary: '#f43f5e',
    gradient: 'from-rose-500 to-rose-600',
  },
  amber: {
    name: 'Amber',
    primary: '#f59e0b',
    gradient: 'from-amber-500 to-amber-600',
  },
  cyan: {
    name: 'Cyan',
    primary: '#06b6d4',
    gradient: 'from-cyan-500 to-cyan-600',
  },
  slate: {
    name: 'Slate',
    primary: '#64748b',
    gradient: 'from-slate-500 to-slate-600',
  },
};

// 테스트용 메모
export const TEST_MEMOS = [
  '첫 번째 상담 완료',
  '재통화 필요 - 오후 3시',
  '서류 추가 요청',
];

// 벌크 작업 테스트용 ID 목록 (실제 테스트에서 동적으로 채워짐)
export const BULK_TEST_COUNT = 5;
