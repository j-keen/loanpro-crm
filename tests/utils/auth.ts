import { Page, expect } from '@playwright/test';

// 테스트 계정 정보
export const TEST_ACCOUNTS = {
  admin: {
    email: 'admin@test.loan.local',
    password: '1234',
    role: 'Admin' as const,
  },
  manager: {
    email: 'manager@test.loan.local',
    password: '1234',
    role: 'Manager' as const,
    teamName: 'Team A',
  },
  staff: {
    email: 'staff@test.loan.local',
    password: '1234',
    role: 'Staff' as const,
    teamName: 'Team A',
  },
} as const;

export type TestRole = keyof typeof TEST_ACCOUNTS;

/**
 * 로그인 수행
 */
export async function login(page: Page, role: TestRole = 'admin'): Promise<void> {
  const account = TEST_ACCOUNTS[role];

  // 로그인 페이지로 이동
  await page.goto('/#/');

  // 로그인 폼이 표시될 때까지 대기
  await page.waitForSelector('input[type="text"]', { timeout: 10000 });

  // 로그인 ID 입력 (@ 앞부분만)
  const loginId = account.email.split('@')[0];
  await page.fill('input[type="text"]', loginId);

  // 비밀번호 입력
  await page.fill('input[type="password"]', account.password);

  // 로그인 버튼 클릭
  await page.click('button[type="submit"]');

  // 대시보드로 이동될 때까지 대기
  await page.waitForURL('**/#/', { timeout: 15000 });

  // 프로필이 로드될 때까지 대기 (데스크톱 nav만 타겟팅)
  await expect(page.locator('nav.hidden')).toBeVisible({ timeout: 10000 });
}

/**
 * 로그아웃 수행
 */
export async function logout(page: Page): Promise<void> {
  // 데스크톱 로그아웃 버튼 (title 속성 사용)
  const logoutButton = page.locator('button[title="로그아웃"]').first();

  if (await logoutButton.isVisible()) {
    await logoutButton.click();
  } else {
    // 모바일에서는 메뉴를 먼저 열어야 함
    const menuButton = page.locator('[data-testid="mobile-menu"], button.md\\:hidden').first();
    if (await menuButton.isVisible()) {
      await menuButton.click();
      // 모바일 drawer에서 로그아웃 버튼 클릭
      await page.click('button:has-text("로그아웃")');
    }
  }

  // 로그인 페이지로 이동 확인
  await page.waitForSelector('input[type="password"]', { timeout: 10000 });
}

/**
 * 현재 사용자의 역할 확인
 */
export async function getCurrentUserRole(page: Page): Promise<string | null> {
  const roleElement = page.locator('[data-testid="user-role"], .user-role');
  if (await roleElement.isVisible()) {
    return await roleElement.textContent();
  }
  return null;
}

/**
 * 인증된 상태인지 확인
 */
export async function isAuthenticated(page: Page): Promise<boolean> {
  try {
    await page.locator('nav.hidden').waitFor({ timeout: 3000 });
    return true;
  } catch {
    return false;
  }
}

/**
 * 세션 스토리지/로컬 스토리지 클리어
 */
export async function clearSession(page: Page): Promise<void> {
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}
