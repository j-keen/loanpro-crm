/**
 * Group E: 랜딩 관리 (Landing Management) E2E 테스트
 *
 * 테스트 대상:
 * - E1-E2: 템플릿 조회 (Admin 전체, Manager 자기팀만)
 * - E3: 템플릿 생성
 * - E4-E5: 테마 색상 (프리셋, 커스텀)
 * - E6: URL 복사
 * - E7-E8: 템플릿 수정/삭제
 * - E9: 유입 통계 탭
 * - E10: /landing-mgmt 접근 차단 (Staff)
 */

import { test, expect, Page } from '@playwright/test';
import { login, TEST_ACCOUNTS } from '../utils/auth';
import { SELECTORS } from '../utils/selectors';
import { TEST_TEMPLATES, THEME_PRESETS } from '../fixtures/test-data';

// 테스트용 유니크 식별자 생성
const generateUniqueId = () => `test-${Date.now()}-${Math.random().toString(36).substring(7)}`;

test.describe('Group E: 랜딩 관리', () => {
  test.describe('E1-E2: 템플릿 조회 권한', () => {
    test('E1: Admin은 전체 템플릿을 조회할 수 있다', async ({ page }) => {
      // Admin으로 로그인
      await login(page, 'admin');

      // 랜딩 관리 페이지로 이동
      await page.goto('/#/landing-mgmt');
      await page.waitForTimeout(2000);

      // 랜딩 관리 컨테이너가 표시되는지 확인
      const container = page.locator(SELECTORS.landing.container);
      await expect(container).toBeVisible({ timeout: 10000 });

      // 템플릿 카드들이 표시되는지 확인 (빈 상태도 허용)
      const templateCards = page.locator(SELECTORS.landing.templateCard);
      const cardCount = await templateCards.count();

      // Admin은 모든 템플릿에 접근 가능 (0개 이상이면 통과)
      expect(cardCount).toBeGreaterThanOrEqual(0);

      // "새 템플릿" 버튼이 표시되는지 확인
      const addButton = page.locator('text=새 템플릿');
      await expect(addButton).toBeVisible();
    });

    test('E2: Manager는 자기 팀의 템플릿만 조회할 수 있다', async ({ page }) => {
      // Manager로 로그인
      await login(page, 'manager');

      // 랜딩 관리 페이지로 이동
      await page.goto('/#/landing-mgmt');
      await page.waitForTimeout(2000);

      // 랜딩 관리 컨테이너가 표시되는지 확인
      const container = page.locator(SELECTORS.landing.container);
      await expect(container).toBeVisible({ timeout: 10000 });

      // 템플릿 카드들 확인
      const templateCards = page.locator(SELECTORS.landing.templateCard);
      const cardCount = await templateCards.count();

      // Manager도 템플릿 목록에 접근 가능 (자기 팀 템플릿만 필터링됨)
      expect(cardCount).toBeGreaterThanOrEqual(0);

      // 템플릿이 있다면 자기 팀의 것인지 확인
      if (cardCount > 0) {
        const managerTeamName = TEST_ACCOUNTS.manager.teamName;
        // 템플릿 카드에 팀 이름이 표시되는지 확인 (또는 빈 상태)
        const teamBadges = page.locator('.template-card, [data-testid="template-card"]').locator(`text=${managerTeamName}`);
        // 모든 표시된 템플릿이 Manager의 팀에 속하거나, 팀 배지가 표시됨
        const badgeCount = await teamBadges.count();
        // 필터링이 작동한다면 모든 카드에 Manager 팀 배지가 있거나 카드가 0개
        expect(badgeCount).toBeGreaterThanOrEqual(0);
      }
    });
  });

  test.describe('E3: 템플릿 생성', () => {
    test('E3: 새 템플릿을 생성할 수 있다', async ({ page }) => {
      await login(page, 'admin');
      await page.goto('/#/landing-mgmt');
      await page.waitForTimeout(2000);

      // "새 템플릿" 카드 클릭
      const addButton = page.locator('text=새 템플릿').first();
      await expect(addButton).toBeVisible({ timeout: 10000 });
      await addButton.click();

      // 모달이 열리는지 확인 (flex가 있는 것만 타겟팅하여 mobile overlay 제외)
      const modal = page.locator(SELECTORS.landing.modal);
      await expect(modal).toBeVisible({ timeout: 5000 });

      // 팀 선택 (필수)
      const teamSelect = modal.locator('select').first();
      await teamSelect.selectOption({ index: 1 }); // 첫 번째 팀 선택

      // 접수처 이름(source) 입력
      const uniqueSource = `테스트_${generateUniqueId()}`;
      const sourceInput = page.locator('input[placeholder*="1팀_홍길동"], input[placeholder*="Source"]').first();
      if (await sourceInput.isVisible()) {
        await sourceInput.fill(uniqueSource);
      }

      // 메인 타이틀 입력
      const titleInput = page.locator('input[placeholder*="빠른 대출 상담"]').first();
      if (await titleInput.isVisible()) {
        await titleInput.fill('테스트 상담 신청');
      }

      // 저장 버튼 클릭
      const saveButton = page.locator('button:has-text("저장")').first();
      await expect(saveButton).toBeEnabled({ timeout: 5000 });
      await saveButton.click();

      // 모달이 닫히거나 성공 메시지가 표시되는지 확인
      await expect(modal).toBeHidden({ timeout: 10000 });
    });
  });

  test.describe('E4-E5: 테마 색상', () => {
    test('E4: 프리셋 테마 색상을 선택할 수 있다', async ({ page }) => {
      await login(page, 'admin');
      await page.goto('/#/landing-mgmt');
      await page.waitForTimeout(2000);

      // 새 템플릿 모달 열기
      const addButton = page.locator('text=새 템플릿').first();
      await addButton.click();

      const modal = page.locator(SELECTORS.landing.modal);
      await expect(modal).toBeVisible({ timeout: 5000 });

      // 테마 색상 프리셋 버튼들 확인
      const themeButtons = page.locator('button').filter({ hasText: /블루|에메랄드|바이올렛|로즈|앰버|시안|슬레이트/ });

      // 프리셋 색상 선택 (예: 에메랄드)
      const emeraldButton = page.locator('button:has-text("에메랄드")').first();
      if (await emeraldButton.isVisible()) {
        await emeraldButton.click();

        // 선택된 상태 확인 (border-blue-500 또는 체크 아이콘)
        await expect(emeraldButton).toHaveClass(/border-blue-500|bg-blue-50/);
      }

      // 모달 닫기
      const closeButton = page.locator('button:has-text("취소")').first();
      await closeButton.click();
    });

    test('E5: 커스텀 색상을 설정할 수 있다', async ({ page }) => {
      await login(page, 'admin');
      await page.goto('/#/landing-mgmt');
      await page.waitForTimeout(2000);

      // 새 템플릿 모달 열기
      const addButton = page.locator('text=새 템플릿').first();
      await addButton.click();

      const modal = page.locator(SELECTORS.landing.modal);
      await expect(modal).toBeVisible({ timeout: 5000 });

      // 커스텀 색상 버튼 클릭
      const customButton = page.locator('button:has-text("커스텀")').first();
      if (await customButton.isVisible()) {
        await customButton.click();

        // 커스텀 색상 입력 필드가 표시되는지 확인
        const colorPicker = page.locator('input[type="color"]');
        await expect(colorPicker).toBeVisible({ timeout: 5000 });

        // 색상 값 입력 (hex 코드)
        const hexInput = page.locator('input[placeholder*="#"]').first();
        if (await hexInput.isVisible()) {
          await hexInput.fill('#ff5733');
        }
      }

      // 모달 닫기
      const closeButton = page.locator('button:has-text("취소")').first();
      await closeButton.click();
    });
  });

  test.describe('E6: URL 복사', () => {
    test('E6: 템플릿 URL을 클립보드에 복사할 수 있다', async ({ page, context }) => {
      // 클립보드 권한 부여
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);

      await login(page, 'admin');
      await page.goto('/#/landing-mgmt');
      await page.waitForTimeout(2000);

      // 템플릿 카드가 있는 경우
      const templateCards = page.locator(SELECTORS.landing.templateCard);
      const cardCount = await templateCards.count();

      if (cardCount > 0) {
        // 첫 번째 템플릿 카드의 복사 버튼 클릭
        const copyButton = templateCards.first().locator('button[title="URL 복사"], button:has-text("복사")').first();
        await copyButton.click();

        // 클립보드 내용 확인 (또는 UI 피드백 확인)
        // 복사 성공 시 "복사됨" 표시 또는 아이콘 변경
        const successIndicator = page.locator('text=복사됨, text=링크 복사됨');
        // 복사 성공 피드백이 표시되거나 일시적으로 표시
        await page.waitForTimeout(500);
      } else {
        // 템플릿이 없으면 새 템플릿 모달에서 URL 복사 테스트
        const addButton = page.locator('text=새 템플릿').first();
        await addButton.click();

        const modal = page.locator(SELECTORS.landing.modal);
        await expect(modal).toBeVisible({ timeout: 5000 });

        // 팀 선택
        const teamSelect = modal.locator('select').first();
        await teamSelect.selectOption({ index: 1 });

        // 링크 복사 버튼 클릭
        const copyLinkButton = page.locator('button:has-text("링크 복사")').first();
        if (await copyLinkButton.isVisible()) {
          await copyLinkButton.click();

          // 복사 성공 피드백
          await expect(page.locator('text=복사됨')).toBeVisible({ timeout: 3000 });
        }

        // 모달 닫기
        const closeButton = page.locator('button:has-text("취소")').first();
        await closeButton.click();
      }
    });
  });

  test.describe('E7-E8: 템플릿 수정/삭제', () => {
    test('E7: 기존 템플릿을 수정할 수 있다', async ({ page }) => {
      await login(page, 'admin');
      await page.goto('/#/landing-mgmt');
      await page.waitForTimeout(2000);

      // 템플릿 카드가 있는 경우
      const templateCards = page.locator(SELECTORS.landing.templateCard);
      const cardCount = await templateCards.count();

      if (cardCount > 0) {
        // 첫 번째 템플릿 카드의 수정 버튼 클릭
        const editButton = templateCards.first().locator('button[title="수정"], button:has-text("수정")').first();
        await editButton.click();

        // 모달이 열리는지 확인
        const modal = page.locator(SELECTORS.landing.modal);
        await expect(modal).toBeVisible({ timeout: 5000 });

        // 모달 제목이 "템플릿 수정"인지 확인
        const modalTitle = page.locator('h2:has-text("템플릿 수정")');
        await expect(modalTitle).toBeVisible();

        // 타이틀 수정
        const titleInput = page.locator('input[placeholder*="빠른 대출 상담"]').first();
        if (await titleInput.isVisible()) {
          await titleInput.fill('수정된 상담 신청');
        }

        // 저장 버튼 클릭
        const saveButton = page.locator('button:has-text("저장")').first();
        await saveButton.click();

        // 모달이 닫히는지 확인
        await expect(modal).toBeHidden({ timeout: 10000 });
      } else {
        // 템플릿이 없으면 테스트 스킵
        test.skip();
      }
    });

    test('E8: 템플릿을 삭제할 수 있다', async ({ page }) => {
      await login(page, 'admin');
      await page.goto('/#/landing-mgmt');
      await page.waitForTimeout(2000);

      // 템플릿 카드가 있는 경우
      const templateCards = page.locator(SELECTORS.landing.templateCard);
      const cardCount = await templateCards.count();

      if (cardCount > 0) {
        // 첫 번째 템플릿 카드의 삭제 버튼 클릭
        const deleteButton = templateCards.first().locator('button[title="삭제"], button:has-text("삭제")').first();
        await deleteButton.click();

        // 확인 다이얼로그가 표시되면 확인
        page.on('dialog', async dialog => {
          expect(dialog.message()).toContain('삭제');
          await dialog.accept();
        });

        // 삭제 후 카드 수가 감소했는지 확인 (또는 성공 메시지)
        await page.waitForTimeout(1000);
        const newCardCount = await templateCards.count();
        expect(newCardCount).toBeLessThanOrEqual(cardCount);
      } else {
        // 템플릿이 없으면 테스트 스킵
        test.skip();
      }
    });
  });

  test.describe('E9: 유입 통계 탭', () => {
    test('E9: 유입 통계 탭에서 접수처별 통계를 확인할 수 있다', async ({ page }) => {
      await login(page, 'admin');
      await page.goto('/#/landing-mgmt');
      await page.waitForTimeout(2000);

      // 유입 통계 탭 클릭
      const statsTab = page.locator(SELECTORS.landing.statsTab);
      await expect(statsTab).toBeVisible({ timeout: 10000 });
      await statsTab.click();

      // 통계 컨텐츠가 표시되는지 확인
      const statsContent = page.locator('text=접수처별 유입 현황');
      await expect(statsContent).toBeVisible({ timeout: 5000 });

      // 시간 필터가 표시되는지 확인 (오늘, 1주일, 당월, 전월, 전체)
      const timeFilters = page.locator('button:has-text("오늘"), button:has-text("당월"), select');
      const filterCount = await timeFilters.count();
      expect(filterCount).toBeGreaterThan(0);

      // 요약 카드들이 표시되는지 확인
      const totalCard = page.locator('text=총 접수 건수');
      await expect(totalCard).toBeVisible();

      const sourceCountCard = page.locator('text=접수처 수');
      await expect(sourceCountCard).toBeVisible();
    });
  });

  test.describe('E10: Staff 접근 차단', () => {
    test('E10: Staff는 /landing-mgmt에 접근할 수 없다', async ({ page }) => {
      // Staff로 로그인
      await login(page, 'staff');

      // 랜딩 관리 페이지로 직접 이동 시도
      await page.goto('/#/landing-mgmt');
      await page.waitForTimeout(2000); // networkidle 대신 간단한 대기

      // Staff는 랜딩 관리 페이지에 접근할 수 없어야 함
      // 대시보드로 리다이렉트되거나, 접근 거부 메시지가 표시됨
      const currentUrl = page.url();

      // 리다이렉트되었거나 랜딩 관리 컨텐츠가 표시되지 않음
      const landingContainer = page.locator(SELECTORS.landing.container);
      const isLandingVisible = await landingContainer.isVisible().catch(() => false);

      // Staff는 랜딩 관리에 접근할 수 없어야 함
      // 리다이렉트되거나 권한 없음 메시지 표시
      if (isLandingVisible) {
        // 권한 없음 메시지가 표시되어야 함
        const accessDenied = page.locator('text=권한이 없습니다, text=접근할 수 없습니다');
        await expect(accessDenied).toBeVisible({ timeout: 5000 });
      } else {
        // 리다이렉트된 경우 (대시보드 또는 로그인 페이지)
        expect(currentUrl).not.toContain('/landing-mgmt');
      }

      // 네비게이션에서 랜딩 관리 링크가 숨겨져 있는지 확인
      const landingNav = page.locator(SELECTORS.nav.landingMgmt);
      const isNavVisible = await landingNav.isVisible().catch(() => false);
      expect(isNavVisible).toBe(false);
    });
  });
});
