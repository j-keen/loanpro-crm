/**
 * 공통 셀렉터 정의
 * data-testid 속성을 우선적으로 사용하되, 없는 경우 텍스트/클래스 기반 셀렉터 사용
 */

export const SELECTORS = {
  // 네비게이션 (데스크톱 전용 - .hidden.md\\:flex 내부)
  nav: {
    dashboard: 'nav.hidden a[href="#/"]',
    customers: 'nav.hidden a[href="#/customers"]',
    landingMgmt: 'nav.hidden a[href="#/landing-mgmt"]',
    teamMgmt: 'nav.hidden a[href="#/team"]',
    admin: 'nav.hidden a[href="#/admin"]',
    mobileMenu: '[data-testid="mobile-menu"], button.hamburger',
  },

  // 로그인 페이지
  login: {
    form: 'form',
    idInput: 'input[type="text"]',
    passwordInput: 'input[type="password"]',
    submitButton: 'button[type="submit"]',
    errorMessage: '[data-testid="login-error"], .text-red-700, .text-red-500',
  },

  // 대시보드
  dashboard: {
    kpiCard: 'div.shadow-card',
    timeFilter: '[data-testid="time-filter"], .time-filter button',
    noticeBoard: '[data-testid="notice-board"], .notice-board',
    activityFeed: '[data-testid="activity-feed"], .activity-feed',
    urgentNoticeModal: '[data-testid="urgent-notice-modal"], .urgent-notice-modal',
    roleSwitch: '[data-testid="role-switch"], .role-switch',
  },

  // 고객 목록
  customer: {
    table: 'table:has(th:has-text("접수처"))',
    row: 'table:has(th:has-text("접수처")) tbody tr',
    checkbox: 'input[type="checkbox"]',
    selectAll: 'thead input[type="checkbox"]',
    deleteButton: '[data-testid="delete-button"], button:has-text("삭제")',
    bulkActions: '[data-testid="bulk-actions"], .bulk-actions',
    statusFilter: '[data-testid="status-filter"], select:has-text("상태")',
    categoryFilter: '[data-testid="category-filter"], select:has-text("분류")',
    searchInput: '[data-testid="search-input"], input[placeholder*="검색"]',
    addButton: '[data-testid="add-customer"], button:has-text("고객 추가")',
  },

  // 고객 상세 모달
  customerDetail: {
    modal: 'div.fixed.inset-0.bg-black\\/50',
    nameInput: 'input[name="name"], [data-testid="customer-name"]',
    phoneInput: 'input[name="phone"], [data-testid="customer-phone"]',
    statusSelect: 'select[name="status"], [data-testid="customer-status"]',
    categorySelect: 'select[name="category"], [data-testid="customer-category"]',
    assigneeSelect: 'select[name="assignee"], [data-testid="customer-assignee"]',
    memoInput: 'textarea[name="memo"], [data-testid="memo-input"]',
    memoList: '[data-testid="memo-list"], .memo-list',
    historyTab: '[data-testid="history-tab"], button:has-text("히스토리")',
    saveButton: 'button:has-text("저장"), [data-testid="save-button"]',
    closeButton: 'button:has-text("닫기"), [data-testid="close-button"]',
    duplicateBadge: '[data-testid="duplicate-badge"], .duplicate-badge',
    originalLink: '[data-testid="original-link"], a:has-text("원본")',
  },

  // 팀 관리
  team: {
    container: '[data-testid="team-container"], .team-management',
    teamCard: '[data-testid="team-card"], .team-card',
    addTeamButton: '[data-testid="add-team"], button:has-text("팀 추가")',
    deleteTeamButton: '[data-testid="delete-team"], button:has(svg)',
    memberCard: '[data-testid="member-card"], .member-card',
    addMemberButton: '[data-testid="add-member"], button:has-text("팀원 추가")',
    editMemberButton: '[data-testid="edit-member"], button:has-text("수정")',
    deleteMemberButton: '[data-testid="delete-member"], button:has-text("삭제")',
    resetPasswordButton: '[data-testid="reset-password"], button:has-text("비밀번호")',
    dragHandle: '[data-testid="drag-handle"], .drag-handle',
  },

  // 랜딩 템플릿 관리
  landing: {
    container: 'h1:has-text("랜딩 관리")',
    urlTab: '[data-testid="url-tab"], button:has-text("랜딩 URL")',
    statsTab: '[data-testid="stats-tab"], button:has-text("유입 통계")',
    templateCard: 'div.grid > div.bg-white.border-slate-200',
    modal: 'div.fixed.inset-0.bg-black\\/50.flex',
    addTemplateButton: '[data-testid="add-template"], button:has-text("템플릿 추가")',
    copyUrlButton: '[data-testid="copy-url"], button:has-text("복사")',
    editButton: '[data-testid="edit-template"], button:has-text("수정")',
    deleteButton: '[data-testid="delete-template"], button:has-text("삭제")',
    colorPreset: '[data-testid="color-preset"], .color-preset',
    customColorInput: '[data-testid="custom-color"], input[type="color"]',
  },

  // 공개 랜딩 폼
  publicLanding: {
    form: '[data-testid="landing-form"], form',
    phoneInput: 'input[name="phone"], input[type="tel"]',
    submitButton: 'button[type="submit"]',
    successModal: '[data-testid="success-modal"], .success-modal',
    duplicateModal: '[data-testid="duplicate-modal"], .duplicate-modal',
    closeModalButton: 'button:has-text("확인"), [data-testid="close-modal"]',
  },

  // 관리자 도구
  adminTools: {
    container: 'h2:has-text("최고 관리자 페이지")',
    brandingSection: 'text=설정 편집',
    siteNameInput: 'input[placeholder*="LoanPro"]',
    logoUrlInput: 'input[name="logoUrl"], [data-testid="logo-url"]',
    previewSection: 'text=실시간 미리보기',
    csvExportButton: 'button:has-text("CSV 내보내기")',
    loginHistoryTable: '[data-testid="login-history"], .login-history table',
    saveButton: 'button:has-text("저장")',
  },

  // 공통
  common: {
    loadingSpinner: '[data-testid="loading"], .loading-spinner',
    errorMessage: '[data-testid="error"], .error-message',
    confirmDialog: '[data-testid="confirm-dialog"], [role="alertdialog"]',
    confirmButton: 'button:has-text("확인")',
    cancelButton: 'button:has-text("취소")',
    toast: '[data-testid="toast"], .toast',
    modal: '[role="dialog"], .modal',
    closeModalButton: 'button[aria-label="닫기"], button:has-text("X")',
  },
} as const;

/**
 * 역할에 따라 보여야/숨겨야 하는 요소 정의
 */
export const ROLE_VISIBILITY = {
  admin: {
    visible: [
      SELECTORS.nav.dashboard,
      SELECTORS.nav.customers,
      SELECTORS.nav.landingMgmt,
      SELECTORS.nav.teamMgmt,
      SELECTORS.nav.admin,
      SELECTORS.customer.deleteButton,
      SELECTORS.team.addTeamButton,
      SELECTORS.team.dragHandle,
    ],
    hidden: [],
  },
  manager: {
    visible: [
      SELECTORS.nav.dashboard,
      SELECTORS.nav.customers,
      SELECTORS.nav.landingMgmt,
      SELECTORS.nav.teamMgmt,
    ],
    hidden: [
      SELECTORS.nav.admin,
      SELECTORS.customer.deleteButton,
      SELECTORS.team.addTeamButton,
      SELECTORS.team.dragHandle,
    ],
  },
  staff: {
    visible: [
      SELECTORS.nav.dashboard,
      SELECTORS.nav.customers,
    ],
    hidden: [
      SELECTORS.nav.landingMgmt,
      SELECTORS.nav.teamMgmt,
      SELECTORS.nav.admin,
      SELECTORS.customer.deleteButton,
    ],
  },
} as const;
