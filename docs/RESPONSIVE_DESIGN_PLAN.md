# 반응형 디자인 구현 계획

## 사용자 선택 사항
- **네비게이션**: 햄버거 메뉴 + 슬라이드 드로어
- **고객 목록**: 간소화된 테이블 + 가로 스크롤 (필수 컬럼 4개만 표시)
- **구현 범위**: 전체 (Phase 1~6 모두)

---

## 현재 상태 요약

### 발견된 주요 문제점
1. **네비게이션**: 모바일 메뉴 없음 - `hidden md:flex`로 단순히 숨김
2. **CustomerList 테이블**: 12개 컬럼, 모바일 대응 없음 (가로 스크롤만)
3. **Dashboard**: 4컬럼 → 1컬럼 직행 (중간 breakpoint 없음)
4. **CustomerDetail**: 2컬럼 레이아웃이 모바일에서 깨짐
5. **툴바들**: 필터/일괄작업 툴바 오버플로우
6. **모달들**: 고정 너비(`w-[450px]` 등)로 모바일에서 깨짐
7. **패딩/간격**: `p-6` 등 고정값으로 모바일에서 공간 낭비

---

## 구현 계획

### Phase 1: 모바일 네비게이션 (필수)

**파일**: `App.tsx`

| 변경사항 | 현재 | 변경 후 |
|---------|------|--------|
| 헤더 좌측 | Logo + Nav Links | Logo + 햄버거 버튼(모바일) |
| 네비게이션 | `hidden md:flex` | 모바일: 슬라이드 드로어 |

**구현 내용**:
1. 햄버거 메뉴 버튼 추가 (`md:hidden`)
2. 모바일 드로어 컴포넌트 생성 (overlay + slide-in)
3. 드로어에 네비게이션 링크 + 프로필 정보 + 로그아웃 포함
4. 외부 클릭 시 닫기 기능

---

### Phase 2: Dashboard 반응형 (우선순위 높음)

**파일**: `components/Dashboard.tsx`, `components/Dashboard/*.tsx`

#### 2.1 메인 그리드 레이아웃
```
현재: grid-cols-1 lg:grid-cols-4
변경: grid-cols-1 md:grid-cols-2 lg:grid-cols-4
```

#### 2.2 컴포넌트별 모바일 처리

| 컴포넌트 | 데스크탑 | 모바일 전략 |
|---------|---------|-----------|
| KPI Cards | 6컬럼 | 2컬럼 (현재 OK) |
| NoticeBoard | 1/4 폭 | 전체 폭, 접힘 가능 |
| AlertPanel | 1/4 폭 | **숨김** → 아이콘 클릭시 드로어로 |
| StatsTable | 1/4 폭 | 전체 폭, 간소화된 테이블 |
| ActivityFeed | 1/4 폭 | **숨김** 또는 최근 5개만 표시 |

#### 2.3 패딩/간격 조정
```
현재: p-6, gap-6
변경: p-3 sm:p-4 lg:p-6, gap-3 sm:gap-4 lg:gap-6
```

#### 2.4 NoticeBoard 검색바 수정
```
현재: w-32 focus:w-48
변경: w-full sm:w-32 focus:sm:w-48
```

---

### Phase 3: CustomerList 테이블 반응형 (핵심)

**파일**: `components/CustomerList.tsx`

#### 3.1 모바일 컬럼 전략

**필수 표시 (모바일)**:
- `name` (이름) - 필수
- `phone` (휴대폰) - 필수
- `status` (상태) - 필수
- `category` (분류) - 필수

**태블릿에서 추가**:
- `createdAt` (접수일) - 날짜만, 시간 생략
- `neededAmount` (필요자금)

**데스크탑 전용**:
- `source`, `birthDate`, `existingLoanAmount`, `creditScore`, `updatedAt`, `assignedMemberId`

#### 3.2 필터 툴바 반응형
```
데스크탑: 검색 + 날짜필터 버튼들 + 상태필터 버튼들 (한 줄)
모바일:
  - 검색바 (전체 폭)
  - 날짜필터 → 드롭다운 select로 변경
  - 상태필터 → 드롭다운 select로 변경
```

#### 3.3 일괄 작업 툴바
```
데스크탑: [체크박스 카운트] [상태] [담당자] [삭제] [선택해제]
모바일: 2줄로 스택 또는 바텀시트로 이동
```

#### 3.4 페이지네이션
```
데스크탑: 모든 페이지 번호 표시
모바일: [<] [현재/총] [>] 형태로 간소화
```

---

### Phase 4: CustomerDetail 폼 반응형

**파일**: `components/CustomerDetail.tsx`

#### 4.1 레이아웃 변경
```
현재: col-span-8 (폼) + col-span-4 (사이드바)
변경:
  - 모바일: 1컬럼 (폼 → 메모/히스토리 순서로 스택)
  - 태블릿: 2컬럼 (8:4)
```

#### 4.2 폼 필드 그리드
```
현재: grid-cols-4
변경: grid-cols-1 sm:grid-cols-2 lg:grid-cols-4
```

#### 4.3 헤더 반응형
- 이름 + 뱃지들이 한 줄에 오버플로우 → 2줄로 분리
- 네비게이션 버튼 크기 조정

---

### Phase 5: 모달 반응형

**대상 파일들**:
- `CustomerList.tsx` (색상 설정 모달)
- `CustomerDetail.tsx`
- `Dashboard/NoticeDetailModal.tsx`
- `LandingManagement/TemplateModal.tsx`

#### 변경 패턴
```
현재: w-[450px] 또는 max-w-lg
변경: w-full max-w-[450px] mx-4 sm:mx-auto
모바일: 바텀시트 스타일 (rounded-t-2xl, h-[90vh])
```

---

### Phase 6: 기타 컴포넌트

#### 6.1 TeamManagement (팀 관리)
```
현재: grid-cols-1 md:grid-cols-3
변경: 유지 (이미 반응형)
추가: 모바일에서 드래그앤드롭 대신 터치 친화적 UI
```

#### 6.2 LandingManagement
```
현재: 부분적 반응형
추가: URL 카드 그리드 조정, 통계 섹션 스택
```

#### 6.3 AdminTools
- 테이블 가로 스크롤 + 시각적 표시기 추가

---

## 수정할 파일 목록

| 파일 | 우선순위 | 변경 범위 |
|-----|---------|---------|
| `App.tsx` | 🔴 높음 | 모바일 네비게이션 추가 |
| `components/Dashboard.tsx` | 🔴 높음 | 그리드, 패딩 반응형 |
| `components/Dashboard/NoticeBoard.tsx` | 🟡 중간 | 검색바, 패딩 |
| `components/Dashboard/AlertPanel.tsx` | 🟡 중간 | 모바일 숨김/드로어 |
| `components/Dashboard/StatsTable.tsx` | 🟡 중간 | 테이블 간소화 |
| `components/Dashboard/ActivityFeed.tsx` | 🟢 낮음 | 숨김 또는 제한 |
| `components/CustomerList.tsx` | 🔴 높음 | 컬럼 숨김, 툴바, 페이지네이션 |
| `components/CustomerDetail.tsx` | 🔴 높음 | 폼 레이아웃 |
| `components/LandingManagement.tsx` | 🟡 중간 | 그리드 조정 |
| `components/TeamManagement.tsx` | 🟢 낮음 | 터치 친화적 조정 |

---

## Breakpoint 전략

```
< 640px (sm 미만): 모바일 - 1컬럼, 최소 UI
640px ~ 768px (sm~md): 큰 모바일 - 2컬럼 시작
768px ~ 1024px (md~lg): 태블릿 - 2~3컬럼
> 1024px (lg 이상): 데스크탑 - 전체 UI
```

---

## 모바일에서 숨기거나 80% 축소할 요소

### 완전 숨김 (모바일)
1. AlertPanel 사이드바 → 아이콘 버튼으로 접근
2. ActivityFeed → Dashboard에서 제거, 별도 페이지로
3. 테이블 컬럼 8개 중 4개
4. 날짜필터 개별 버튼 → 드롭다운
5. 상태필터 개별 버튼 → 드롭다운

### 80% 공간 축소
1. 패딩: p-6 → p-3 (50% 감소)
2. 간격: gap-6 → gap-3 (50% 감소)
3. KPI 카드: 6개 → 2개씩 (33% 공간)
4. 테이블 행 높이: py-4 → py-2 (50% 감소)
5. 헤더 높이: h-16 → h-14 (12% 감소)

### 대체 UI
1. 데스크탑 네비게이션 → 햄버거 메뉴 드로어
2. 인라인 필터 버튼 → 드롭다운 셀렉트
3. 2컬럼 폼 → 1컬럼 스택

---

## 구현 순서 (권장)

1. **Phase 1**: 모바일 네비게이션 (햄버거 + 드로어) - `App.tsx`
2. **Phase 2**: Dashboard 반응형 - `Dashboard.tsx` 및 하위 컴포넌트
3. **Phase 3**: CustomerList 반응형 - 테이블 컬럼 숨김, 툴바, 페이지네이션
4. **Phase 4**: CustomerDetail 반응형 - 폼 레이아웃
5. **Phase 5**: 모달 반응형 - 모든 모달 컴포넌트
6. **Phase 6**: 기타 (TeamManagement, LandingManagement, AdminTools)
