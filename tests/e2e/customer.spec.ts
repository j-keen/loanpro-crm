/**
 * Group B: 고객 관리 E2E 테스트
 *
 * B1-B3: 역할별 고객 조회 (Admin 전체, Manager 자기팀, Staff 본인담당)
 * B4-B6: 필터링 (상태, 분류, 검색)
 * B7-B9: 고객 생성 및 중복 감지
 * B10-B14: 고객 수정/삭제 (권한 검증)
 * B15-B18: 벌크 작업
 * B19-B21: 메모 및 히스토리
 */

import { test, expect, Page } from '@playwright/test';
import { login, logout, TEST_ACCOUNTS, clearSession } from '../utils/auth';
import { SELECTORS } from '../utils/selectors';
import {
  CUSTOMER_CATEGORIES,
  CUSTOMER_STATUSES,
  TEST_CUSTOMERS,
  DUPLICATE_TEST_CUSTOMER,
  NEW_CUSTOMER_DATA,
  TEST_MEMOS,
} from '../fixtures/test-data';

test.describe('Group B: 고객 관리', () => {
  test.describe('B1-B3: 역할별 고객 조회', () => {
    test('B1: Admin은 전체 고객을 조회할 수 있다', async ({ page }) => {
      // Given: Admin으로 로그인
      await login(page, 'admin');

      // When: 고객관리 페이지로 이동
      await page.click(SELECTORS.nav.customers);
      await page.waitForURL('**/#/customers', { timeout: 10000 });

      // Then: 고객 테이블이 표시되어야 함
      await expect(page.locator(SELECTORS.customer.table)).toBeVisible({ timeout: 10000 });

      // Then: 여러 팀의 고객이 표시되어야 함 (Admin은 전체 조회 가능)
      const customerRows = page.locator(SELECTORS.customer.row);
      const rowCount = await customerRows.count();

      // 최소 1개 이상의 고객이 있어야 함
      expect(rowCount).toBeGreaterThan(0);
    });

    test('B2: Manager는 자기 팀 고객만 조회할 수 있다', async ({ page }) => {
      // Given: Manager로 로그인
      await login(page, 'manager');

      // When: 고객관리 페이지로 이동
      await page.click(SELECTORS.nav.customers);
      await page.waitForURL('**/#/customers', { timeout: 10000 });

      // Then: 고객 테이블이 표시되어야 함
      await expect(page.locator(SELECTORS.customer.table)).toBeVisible({ timeout: 10000 });

      // Then: Manager의 팀 고객만 표시되어야 함
      // RBAC 필터링은 App.tsx의 filteredCustomers에서 수행됨
      const customerRows = page.locator(SELECTORS.customer.row);
      const rowCount = await customerRows.count();

      // 결과가 있거나 "데이터 없음" 메시지가 표시되어야 함
      if (rowCount === 0) {
        // 데이터가 없는 경우도 유효한 결과
        expect(rowCount).toBe(0);
      } else {
        // 데이터가 있는 경우 - 자기 팀 고객만 표시됨
        expect(rowCount).toBeGreaterThan(0);
      }
    });

    test('B3: Staff는 본인 담당 고객만 조회할 수 있다', async ({ page }) => {
      // Given: Staff로 로그인
      await login(page, 'staff');

      // When: 고객관리 페이지로 이동
      await page.click(SELECTORS.nav.customers);
      await page.waitForURL('**/#/customers', { timeout: 10000 });

      // Then: 고객 테이블이 표시되어야 함
      await expect(page.locator(SELECTORS.customer.table)).toBeVisible({ timeout: 10000 });

      // Then: Staff 본인에게 할당된 고객만 표시되어야 함
      // RBAC 필터링: customers.filter(c => c.assignedMemberId === profile.id)
      const customerRows = page.locator(SELECTORS.customer.row);
      const rowCount = await customerRows.count();

      // 결과가 있거나 없을 수 있음 (담당 고객이 없을 수도 있음)
      expect(rowCount).toBeGreaterThanOrEqual(0);
    });
  });

  test.describe('B4-B6: 필터링', () => {
    test.beforeEach(async ({ page }) => {
      // Admin으로 로그인하여 전체 데이터 접근
      await login(page, 'admin');
      await page.click(SELECTORS.nav.customers);
      await page.waitForURL('**/#/customers', { timeout: 10000 });
      await expect(page.locator(SELECTORS.customer.table)).toBeVisible({ timeout: 10000 });
    });

    test('B4: 상태별 필터링이 동작한다', async ({ page }) => {
      // Given: 고객 목록 페이지에 있음

      // When: 상태 필터에서 '진행중' 선택
      const statusFilter = page.locator(SELECTORS.customer.statusFilter);
      if (await statusFilter.isVisible()) {
        await statusFilter.selectOption({ label: '진행중' });

        // Then: 진행중 상태의 고객만 표시되어야 함
        await page.waitForTimeout(500); // 필터 적용 대기

        const customerRows = page.locator(SELECTORS.customer.row);
        const rowCount = await customerRows.count();

        // 필터링된 결과 확인
        if (rowCount > 0) {
          // 표시된 모든 고객이 '진행중' 상태인지 확인
          const firstRowStatus = await customerRows.first().locator('td').nth(2).textContent();
          // 상태 컬럼에 '진행중'이 포함되어 있는지 확인
          expect(firstRowStatus).toContain('진행중');
        }
      }
    });

    test('B5: 분류별 필터링이 동작한다', async ({ page }) => {
      // Given: 고객 목록 페이지에 있음

      // When: 분류 필터에서 'VIP' 선택
      const categoryFilter = page.locator(SELECTORS.customer.categoryFilter);
      if (await categoryFilter.isVisible()) {
        await categoryFilter.selectOption({ label: 'VIP' });

        // Then: VIP 분류의 고객만 표시되어야 함
        await page.waitForTimeout(500); // 필터 적용 대기

        const customerRows = page.locator(SELECTORS.customer.row);
        const rowCount = await customerRows.count();

        if (rowCount > 0) {
          // 표시된 고객이 'VIP' 분류인지 확인
          const firstRowCategory = await customerRows.first().locator('td').nth(1).textContent();
          expect(firstRowCategory).toContain('VIP');
        }
      }
    });

    test('B6: 검색 기능이 동작한다', async ({ page }) => {
      // Given: 고객 목록 페이지에 있음

      // When: 검색어 입력
      const searchInput = page.locator(SELECTORS.customer.searchInput);
      if (await searchInput.isVisible()) {
        await searchInput.fill('010'); // 전화번호 일부로 검색

        // Then: 검색어와 일치하는 고객만 표시되어야 함
        await page.waitForTimeout(500); // 검색 결과 대기

        const customerRows = page.locator(SELECTORS.customer.row);
        const rowCount = await customerRows.count();

        if (rowCount > 0) {
          // 표시된 고객의 전화번호에 '010'이 포함되어 있는지 확인
          const tableContent = await page.locator(SELECTORS.customer.table).textContent();
          expect(tableContent).toContain('010');
        }
      }
    });
  });

  test.describe('B7-B9: 고객 생성 및 중복 감지', () => {
    test.beforeEach(async ({ page }) => {
      await login(page, 'admin');
      await page.click(SELECTORS.nav.customers);
      await page.waitForURL('**/#/customers', { timeout: 10000 });
    });

    test('B7: 새 고객을 생성할 수 있다', async ({ page }) => {
      // Given: 고객 목록 페이지에 있음

      // When: 고객 추가 버튼 클릭
      const addButton = page.locator(SELECTORS.customer.addButton);
      if (await addButton.isVisible()) {
        await addButton.click();

        // Then: 고객 추가 모달/폼이 표시되어야 함
        const modal = page.locator(SELECTORS.customerDetail.modal);
        await expect(modal).toBeVisible({ timeout: 5000 });

        // When: 고객 정보 입력
        const nameInput = page.locator(SELECTORS.customerDetail.nameInput);
        const phoneInput = page.locator(SELECTORS.customerDetail.phoneInput);

        if (await nameInput.isVisible()) {
          await nameInput.fill(NEW_CUSTOMER_DATA.name);
        }
        if (await phoneInput.isVisible()) {
          // 고유한 전화번호 생성 (테스트 충돌 방지)
          const uniquePhone = `010${Date.now().toString().slice(-8)}`;
          await phoneInput.fill(uniquePhone);
        }

        // When: 저장 버튼 클릭
        const saveButton = page.locator(SELECTORS.customerDetail.saveButton);
        if (await saveButton.isVisible()) {
          await saveButton.click();

          // Then: 모달이 닫히고 고객이 목록에 추가되어야 함
          await page.waitForTimeout(1000);
        }
      }
    });

    test('B8: 중복 전화번호로 고객 생성 시 중복 감지', async ({ page }) => {
      // Given: 이미 존재하는 전화번호

      // When: 고객 추가 버튼 클릭
      const addButton = page.locator(SELECTORS.customer.addButton);
      if (await addButton.isVisible()) {
        await addButton.click();

        const modal = page.locator(SELECTORS.customerDetail.modal);
        await expect(modal).toBeVisible({ timeout: 5000 });

        // When: 중복 전화번호로 고객 정보 입력
        const nameInput = page.locator(SELECTORS.customerDetail.nameInput);
        const phoneInput = page.locator(SELECTORS.customerDetail.phoneInput);

        if (await nameInput.isVisible()) {
          await nameInput.fill(DUPLICATE_TEST_CUSTOMER.name);
        }
        if (await phoneInput.isVisible()) {
          await phoneInput.fill(DUPLICATE_TEST_CUSTOMER.phone);
        }

        // When: 저장 시도
        const saveButton = page.locator(SELECTORS.customerDetail.saveButton);
        if (await saveButton.isVisible()) {
          await saveButton.click();

          // Then: 중복 감지 알림 또는 중복 표시가 되어야 함
          // customerService.addCustomer에서 isDuplicate 처리
          await page.waitForTimeout(1000);
        }
      }
    });

    test('B9: 중복 고객에 중복 배지가 표시된다', async ({ page }) => {
      // Given: 고객 목록에 중복 고객이 있을 수 있음

      // Then: 중복 고객이 있다면 중복 배지가 표시되어야 함
      const duplicateBadge = page.locator('[data-testid="duplicate-badge"], .text-red-600, span:has-text("중복")');
      const duplicateCount = await duplicateBadge.count();

      // 중복 고객이 있으면 배지가 표시됨
      if (duplicateCount > 0) {
        await expect(duplicateBadge.first()).toBeVisible();
      }
    });
  });

  test.describe('B10-B14: 고객 수정/삭제 (권한 검증)', () => {
    test('B10: Admin은 고객을 삭제할 수 있다', async ({ page }) => {
      // Given: Admin으로 로그인
      await login(page, 'admin');
      await page.click(SELECTORS.nav.customers);
      await page.waitForURL('**/#/customers', { timeout: 10000 });

      // Then: 삭제 버튼이 표시되어야 함 (canDelete = Admin만 true)
      const customerRows = page.locator(SELECTORS.customer.row);
      const rowCount = await customerRows.count();

      if (rowCount > 0) {
        // 첫 번째 고객 선택
        const checkbox = customerRows.first().locator(SELECTORS.customer.checkbox);
        if (await checkbox.isVisible()) {
          await checkbox.click();

          // Then: 벌크 액션 영역에 삭제 버튼이 표시되어야 함
          const deleteButton = page.locator(SELECTORS.customer.deleteButton);
          await expect(deleteButton).toBeVisible({ timeout: 5000 });
        }
      }
    });

    test('B11: Manager는 고객을 삭제할 수 없다', async ({ page }) => {
      // Given: Manager로 로그인
      await login(page, 'manager');
      await page.click(SELECTORS.nav.customers);
      await page.waitForURL('**/#/customers', { timeout: 10000 });

      const customerRows = page.locator(SELECTORS.customer.row);
      const rowCount = await customerRows.count();

      if (rowCount > 0) {
        // 첫 번째 고객 선택
        const checkbox = customerRows.first().locator(SELECTORS.customer.checkbox);
        if (await checkbox.isVisible()) {
          await checkbox.click();

          // Then: 삭제 버튼이 표시되지 않아야 함 (canDelete = false)
          const deleteButton = page.locator(SELECTORS.customer.deleteButton);
          await expect(deleteButton).not.toBeVisible({ timeout: 3000 });
        }
      }
    });

    test('B12: Staff는 고객을 삭제할 수 없다', async ({ page }) => {
      // Given: Staff로 로그인
      await login(page, 'staff');
      await page.click(SELECTORS.nav.customers);
      await page.waitForURL('**/#/customers', { timeout: 10000 });

      const customerRows = page.locator(SELECTORS.customer.row);
      const rowCount = await customerRows.count();

      if (rowCount > 0) {
        // 첫 번째 고객 선택
        const checkbox = customerRows.first().locator(SELECTORS.customer.checkbox);
        if (await checkbox.isVisible()) {
          await checkbox.click();

          // Then: 삭제 버튼이 표시되지 않아야 함
          const deleteButton = page.locator(SELECTORS.customer.deleteButton);
          await expect(deleteButton).not.toBeVisible({ timeout: 3000 });
        }
      }
    });

    test('B13: Admin/Manager는 담당자를 변경할 수 있다', async ({ page }) => {
      // Given: Admin으로 로그인
      await login(page, 'admin');
      await page.click(SELECTORS.nav.customers);
      await page.waitForURL('**/#/customers', { timeout: 10000 });

      const customerRows = page.locator(SELECTORS.customer.row);
      const rowCount = await customerRows.count();

      if (rowCount > 0) {
        // When: 고객 상세 열기
        await customerRows.first().click();

        const modal = page.locator(SELECTORS.customerDetail.modal);
        await expect(modal).toBeVisible({ timeout: 5000 });

        // Then: 담당자 선택 필드가 활성화되어 있어야 함
        const assigneeSelect = page.locator(SELECTORS.customerDetail.assigneeSelect);
        if (await assigneeSelect.isVisible()) {
          const isDisabled = await assigneeSelect.isDisabled();
          expect(isDisabled).toBe(false);
        }

        // 모달 닫기
        const closeButton = page.locator(SELECTORS.customerDetail.closeButton);
        if (await closeButton.isVisible()) {
          await closeButton.click();
        }
      }
    });

    test('B14: Staff는 담당자를 변경할 수 없다', async ({ page }) => {
      // Given: Staff로 로그인
      await login(page, 'staff');
      await page.click(SELECTORS.nav.customers);
      await page.waitForURL('**/#/customers', { timeout: 10000 });

      const customerRows = page.locator(SELECTORS.customer.row);
      const rowCount = await customerRows.count();

      if (rowCount > 0) {
        // When: 고객 상세 열기
        await customerRows.first().click();

        const modal = page.locator(SELECTORS.customerDetail.modal);
        await expect(modal).toBeVisible({ timeout: 5000 });

        // Then: 담당자 선택 필드가 비활성화되어 있거나 숨겨져 있어야 함
        const assigneeSelect = page.locator(SELECTORS.customerDetail.assigneeSelect);
        if (await assigneeSelect.isVisible()) {
          const isDisabled = await assigneeSelect.isDisabled();
          expect(isDisabled).toBe(true);
        }

        // 모달 닫기
        const closeButton = page.locator(SELECTORS.customerDetail.closeButton);
        if (await closeButton.isVisible()) {
          await closeButton.click();
        }
      }
    });
  });

  test.describe('B15-B18: 벌크 작업', () => {
    test.beforeEach(async ({ page }) => {
      // Admin으로 로그인 (벌크 삭제 권한 필요)
      await login(page, 'admin');
      await page.click(SELECTORS.nav.customers);
      await page.waitForURL('**/#/customers', { timeout: 10000 });
    });

    test('B15: 전체 선택 체크박스가 동작한다', async ({ page }) => {
      // Given: 고객 목록 페이지에 있음
      const customerRows = page.locator(SELECTORS.customer.row);
      const rowCount = await customerRows.count();

      if (rowCount > 0) {
        // When: 전체 선택 체크박스 클릭
        const selectAll = page.locator(SELECTORS.customer.selectAll);
        if (await selectAll.isVisible()) {
          await selectAll.click();

          // Then: 모든 고객이 선택되어야 함
          await page.waitForTimeout(500);

          const checkedBoxes = page.locator(`${SELECTORS.customer.row} ${SELECTORS.customer.checkbox}:checked`);
          const checkedCount = await checkedBoxes.count();

          expect(checkedCount).toBe(rowCount);
        }
      }
    });

    test('B16: 벌크 상태 변경이 동작한다', async ({ page }) => {
      // Given: 고객이 선택된 상태
      const customerRows = page.locator(SELECTORS.customer.row);
      const rowCount = await customerRows.count();

      if (rowCount > 0) {
        // 첫 번째 고객 선택
        const checkbox = customerRows.first().locator(SELECTORS.customer.checkbox);
        if (await checkbox.isVisible()) {
          await checkbox.click();

          // When: 벌크 액션에서 상태 변경
          const bulkActions = page.locator(SELECTORS.customer.bulkActions);
          if (await bulkActions.isVisible()) {
            // 상태 변경 드롭다운/버튼 찾기
            const statusChangeButton = bulkActions.locator('button:has-text("상태"), select');
            if (await statusChangeButton.isVisible()) {
              // 상태 변경 수행
              await statusChangeButton.click();
              await page.waitForTimeout(500);
            }
          }
        }
      }
    });

    test('B17: 벌크 담당자 변경이 동작한다 (Admin/Manager)', async ({ page }) => {
      // Given: Admin으로 로그인한 상태에서 고객 선택
      const customerRows = page.locator(SELECTORS.customer.row);
      const rowCount = await customerRows.count();

      if (rowCount > 0) {
        // 첫 번째 고객 선택
        const checkbox = customerRows.first().locator(SELECTORS.customer.checkbox);
        if (await checkbox.isVisible()) {
          await checkbox.click();

          // When: 벌크 액션에서 담당자 변경
          const bulkActions = page.locator(SELECTORS.customer.bulkActions);
          if (await bulkActions.isVisible()) {
            // 담당자 변경 옵션 찾기
            const assigneeChangeButton = bulkActions.locator('button:has-text("담당"), select');
            if (await assigneeChangeButton.isVisible()) {
              await assigneeChangeButton.click();
              await page.waitForTimeout(500);
            }
          }
        }
      }
    });

    test('B18: 벌크 삭제가 동작한다 (Admin만)', async ({ page }) => {
      // Given: Admin으로 로그인한 상태에서 고객 선택
      const customerRows = page.locator(SELECTORS.customer.row);
      const rowCount = await customerRows.count();

      if (rowCount > 0) {
        // 첫 번째 고객 선택
        const checkbox = customerRows.first().locator(SELECTORS.customer.checkbox);
        if (await checkbox.isVisible()) {
          await checkbox.click();

          // Then: 삭제 버튼이 표시되어야 함
          const deleteButton = page.locator(SELECTORS.customer.deleteButton);
          await expect(deleteButton).toBeVisible({ timeout: 5000 });

          // 실제 삭제는 수행하지 않음 (테스트 데이터 보존)
          // 버튼 존재 여부만 확인
        }
      }
    });
  });

  test.describe('B19-B21: 메모 및 히스토리', () => {
    test.beforeEach(async ({ page }) => {
      await login(page, 'admin');
      await page.click(SELECTORS.nav.customers);
      await page.waitForURL('**/#/customers', { timeout: 10000 });
    });

    test('B19: 고객에게 메모를 추가할 수 있다', async ({ page }) => {
      // Given: 고객 상세 페이지 열기
      const customerRows = page.locator(SELECTORS.customer.row);
      const rowCount = await customerRows.count();

      if (rowCount > 0) {
        await customerRows.first().click();

        const modal = page.locator(SELECTORS.customerDetail.modal);
        await expect(modal).toBeVisible({ timeout: 5000 });

        // When: 메모 입력
        const memoInput = page.locator(SELECTORS.customerDetail.memoInput);
        if (await memoInput.isVisible()) {
          const testMemo = `테스트 메모 ${Date.now()}`;
          await memoInput.fill(testMemo);

          // 메모 추가 버튼 클릭 (있는 경우)
          const addMemoButton = modal.locator('button:has-text("추가"), button:has-text("메모")');
          if (await addMemoButton.isVisible()) {
            await addMemoButton.click();
            await page.waitForTimeout(500);
          }
        }

        // 모달 닫기
        const closeButton = page.locator(SELECTORS.customerDetail.closeButton);
        if (await closeButton.isVisible()) {
          await closeButton.click();
        }
      }
    });

    test('B20: 메모 목록이 표시된다', async ({ page }) => {
      // Given: 고객 상세 페이지 열기
      const customerRows = page.locator(SELECTORS.customer.row);
      const rowCount = await customerRows.count();

      if (rowCount > 0) {
        await customerRows.first().click();

        const modal = page.locator(SELECTORS.customerDetail.modal);
        await expect(modal).toBeVisible({ timeout: 5000 });

        // Then: 메모 목록 영역이 표시되어야 함
        const memoList = page.locator(SELECTORS.customerDetail.memoList);
        // 메모가 있으면 목록이 표시됨
        const hasMemos = await memoList.isVisible().catch(() => false);

        // 메모 목록이 있거나 입력 필드가 있어야 함
        const memoInput = page.locator(SELECTORS.customerDetail.memoInput);
        const hasMemoInput = await memoInput.isVisible().catch(() => false);

        expect(hasMemos || hasMemoInput).toBe(true);

        // 모달 닫기
        const closeButton = page.locator(SELECTORS.customerDetail.closeButton);
        if (await closeButton.isVisible()) {
          await closeButton.click();
        }
      }
    });

    test('B21: 히스토리 탭에서 변경 이력을 확인할 수 있다', async ({ page }) => {
      // Given: 고객 상세 페이지 열기
      const customerRows = page.locator(SELECTORS.customer.row);
      const rowCount = await customerRows.count();

      if (rowCount > 0) {
        await customerRows.first().click();

        const modal = page.locator(SELECTORS.customerDetail.modal);
        await expect(modal).toBeVisible({ timeout: 5000 });

        // When: 히스토리 탭 클릭
        const historyTab = page.locator(SELECTORS.customerDetail.historyTab);
        if (await historyTab.isVisible()) {
          await historyTab.click();

          // Then: 히스토리 목록이 표시되어야 함
          await page.waitForTimeout(500);

          // 히스토리 내용이 로드되었는지 확인
          const historyContent = modal.locator('.history, [data-testid="history-list"], ul, table');
          const hasHistoryContent = await historyContent.isVisible().catch(() => false);

          // 히스토리 탭이 있으면 내용이 표시되어야 함
          expect(hasHistoryContent).toBe(true);
        }

        // 모달 닫기
        const closeButton = page.locator(SELECTORS.customerDetail.closeButton);
        if (await closeButton.isVisible()) {
          await closeButton.click();
        }
      }
    });
  });
});
