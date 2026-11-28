# PROGRESS

## 현재 상태

- 초기 스켈레톤(탭 4개, SQLite 스키마 v1, repository 계층)에 하네스 기반을 도입했다.
- 검증: `scripts/verify.sh` (tsc → lint → jest) 통과. 테스트 211개. CI(`verify`)도 통과.
- 완료: F001(하네스), F002(내역 입력·수정·삭제·필터), F003(구독 CRUD), F004(리포트 고도화), F006(가드레일 훅), F009(홈 월 요약·예산 도넛), F010(개발용 샘플 데이터), F011(홈 디자인 개편·모카 테마), F012(기본 카테고리와 아이콘), F014(앱 이름·앱 아이콘), F015(분석 탭·탭 아이콘), F017(내역 탭 개편), F018(공통 헤더), F019(월 선택 시트), F007(Git·GitHub 운영 체계).
- 대기: F005(배포), F008(구독 알림, F003에서 분리, 가장 마지막에 구현).
- 저장소: `jinwoojwa/monemori` (private; 2026-11-28 monity에서 이름 변경, 원격 HTTPS + gh 인증). `main`에 직접 push하지 않고 PR로 머지한다.

## 세션 로그

### 2026-11-30

- 월 선택 시트(F019): 내역·리포트의 월 제목을 누르면 하단 시트(`MonthPickerModal`)가 열림. 연도 화살표 + 12개월 격자(3열), 선택한 월 강조, 이번 달 이후 비활성(연도 화살표도 올해까지), 기록이 있는 달에 점(`listTransactionMonths`), `이번 달` 버튼. ‹ › 화살표 이동은 유지. 시트는 열려 있을 때만 마운트해 열 때마다 선택한 월의 연도에서 시작(린트가 effect 안 setState 금지). `datetimepicker`는 연-월만 고르는 모드가 없어 직접 구현. `lib/month.ts`에 `yearOf`·`toMonth` 추가. 테스트 211개. 제목 옆 ▾ 표시는 사용자 결정으로 두지 않고, 눌러서 연다는 단서로 월 제목 아래에 은은한 선(`borderStrong` 색)을 둠. 글자 밑줄은 간격을 조절할 수 없어 제목 버튼의 아래 테두리(간격 3)로 그림. 실기기 확인 완료.

### 2026-11-29

- 내역 탭 개편(F017): 입력 폼을 `TransactionFormModal`(RN `Modal`, iOS 페이지 시트)로 옮기고 목록을 맨 위로 올림. 우하단 플로팅 `+`로 추가, 항목을 누르면 값이 채워진 수정 모달(삭제 버튼은 모달 안, 목록의 "삭제" 글자 제거, 길게 눌러 삭제는 유지). 폼은 열릴 때마다 새로 마운트해 초기값을 props에서 받음(린트가 effect 안 setState를 금지). 화면 상단 "수입·지출 기록" 제목 제거. 테스트 재작성(모달 열기·닫기, 수정·삭제, 길게 눌러 삭제 등).
- 내역 필터 개선: 월 필터를 `YYYY-MM` 직접 입력에서 `‹ 2026년 11월 ›` 월 이동 바로 교체(기본 이번 달, 다음 달은 이번 달까지. 사용자 결정으로 `전체` 칩과 `이번 달로 이동`은 두지 않음 — 이제 전체 기간을 한 번에 보는 방법은 없음). 카테고리 칩은 내역에 쓰인 것만 보이고 유형 필터와 연동(지출→지출 카테고리, 수입→수입 카테고리, 전체→둘 다), 순서는 기본 목록 순서 뒤에 직접 입력한 카테고리를 가나다순(`orderCategories`), 유형을 바꾸면 카테고리 선택 해제. `listTransactionCategories(type?)`. 월 이동 바 가운데 탭으로 캘린더 열기는 의견만 정리(미적용). 테스트 192개.
- 내역 카테고리 필터를 여러 개 선택 가능으로(식비+교통 함께 보기, 다시 누르면 해제, `모든 카테고리`로 초기화) 바꾸고 칩을 한 줄 가로 스크롤로 변경해 카테고리 수가 달라져도 영역 높이가 고정되게 함. `listTransactions`의 `category`를 `categories: string[]`(IN)로 교체. 빈 상태 문구는 가운데 정렬하고 필터와 간격을 둠. 테스트 197개.
- 내역 빈 상태 문구를 "해당 달에 수입•지출 내역이 없습니다."로 변경. 카테고리 칩 영역이 유형 전환 등으로 늘었다 줄었다 하는 문제는 방안 논의 중(가로 스크롤 한 줄 등).
- 헤더 공통화(F018, 별도 PR): 로고와 알림·메뉴 버튼을 개별 탭이 아니라 `screenOptions`로 옮겨 모든 탭이 같은 좌우 헤더를 씀. 가운데 제목은 탭별(홈만 비움). 알림·메뉴는 아직 동작 없음. 테스트 180개.

- 하단 탭을 5개(홈, 내역, 분석, 구독, 리포트)로 구성. 분석 탭(`src/app/(tabs)/analysis.tsx`)은 내역을 차트로 분석해 주는 화면이 될 자리이며 지금은 준비 중 안내만 있는 빈 화면. 탭 순서·분석 화면 테스트 추가.
- 하단 탭 아이콘 적용: 받은 `monemori-nav` SVG 5개(home·transactions·analysis·subscription·report)를 `assets/nav-icons/`에 두고 `scripts/build-icons.mjs`(기존 `build-category-icons.mjs`를 확장·개명)로 `constants/navIconXml.ts` 생성. 선 색 `#5B4636`을 `currentColor`로 치환해 `NavIcon`이 탭 활성(모카)·비활성(보조) 색을 입힘. 각 탭 `tabBarIcon` 연결, 테스트 추가.

### 2026-11-28 (카테고리)

- F012: 기본 카테고리 확정(지출 13, 수입 6)과 제공받은 SVG 아이콘 18개 도입. `assets/category-icons/*.svg` → `npm run build:icons` → `constants/categoryIconXml.ts`(자동 생성, 원본과 일치하는지 테스트가 검사). `CategoryIcon`은 기본 카테고리면 SVG(`SvgXml`), 아니면 이니셜 배지(1단계 결정). 홈 최근 내역·내역 목록·리포트 카테고리 집계에 아이콘을 붙이고(홈·내역은 점 대신 아이콘), 내역 입력 폼에 유형별 기본 카테고리 칩 추가(직접 입력도 유지). 샘플 데이터 카테고리를 기본 이름에 맞추고 '여행'만 직접 입력 예시로 둠. 테스트 172개.
- 앱 이름을 `monemori`/`머니모리`("Remember every little spend.")로 변경하고 `monity` 표기를 모두 제거: `app.json`의 name·slug·scheme(`monemori`), `package.json` name, README 제목·태그라인, `CLAUDE.md` 제목, 로고 접근성 라벨, CSV 내보내기 파일명(`monemori-*.csv`), DB 파일명(`monemori.db`), 저장소 이름(사용자가 GitHub에서 변경, 로컬 원격 URL 갱신). **DB 파일명이 바뀌어 기존 기기에 쌓인 데이터는 새 DB로 이어지지 않는다**(개발 단계 데이터라 버림, 이전 파일 `monity.db`는 기기에 남음). slug가 바뀌어 EAS 프로젝트 연결은 새로 해야 할 수 있다.
- 앱 아이콘 적용: 받은 `따뜻한 책과 하트 아이콘.png`(1254px, 흰 여백·둥근 모서리 포함)를 그대로 쓰면 iOS 아이콘에 흰 모서리가 보여서, 모카 사각형 안쪽을 잘라 모카 그라디언트 배경 위에 글리프를 다시 배치해 `assets/icon.png`(1024), `android-icon-foreground.png`(적응형 안전 영역 반영, 글리프 약 81% 배율), `android-icon-monochrome.png`(흰 실루엣), `favicon.png`(196)를 만듦. `app.json`은 적응형 배경을 단색 `#5F4336`으로 바꾸고 `backgroundImage`·`android-icon-background.png`는 제거. 홈 헤더 왼쪽 로고를 `M` 자리표시자에서 이 아이콘 이미지로 교체. 스플래시(`splash-icon.png`)는 이번에 건드리지 않음(템플릿 그대로). 원본 PNG는 데스크탑에 남아 있고 저장소에는 가공본만 둠.
- 다음: F013 사용자 카테고리 관리(추가·삭제), 아이콘 선택은 2단계. 앞서 논의한 결정(이름 변경 제외, 삭제해도 과거 내역 유지, 구독 카테고리 연동)은 미확정 항목 확인 필요.

### 2026-11-28

- 디자인 시스템 ①(포근한 미니멀, 모카 강조): `constants/theme.ts`에 색상·모서리 토큰 추가(아이보리 배경 `#FAF7F2`, 모카 `#5B4636`, 채도 낮춘 수입 `#4F8A6B`/지출 `#C4574B`, 카드 모서리 20). 홈·탭 바(헤더·탭 색·배경)·`Charts.tsx` 공용 색에 적용하고 굵기 700→600. 탭 레이아웃 테스트 추가, 테스트 145개. 
- 디자인 시스템 ②: 내역·구독·리포트·개발용 샘플 박스·루트 오류 화면의 하드코딩 색을 모두 토큰으로 교체(`textStrong`·`textSubtle`·`borderStrong` 추가). 폼·카드 모서리 20, 입력 12, 칩 알약형, 굵기 700→600. 이제 `src`·`components`에 hex 색 하드코딩이 없다. 테스트 145개. 실기기 시각 확인은 아직.
- 수입·지출 표현을 미니멀하게: 홈 수입·지출 카드는 흰색+테두리, 금액은 본문색, 라벨 옆 작은 색 점(`TypeDot`: 세이지/테라코타)만 남김. 최근 내역·내역 목록도 금액은 본문색+`+`/`-` 부호, 카테고리 옆 점으로 구분(내역 목록에 부호 추가). 리포트 차트는 지출=모카, 수입=샌드(`chartIncome`). `incomeBg`·`expenseBg` 토큰 삭제. 삭제 글자는 테라코타 유지. 테스트 148개.
- 예산 도넛을 홈에서 리포트 탭으로 이동: 홈 잔액 카드에서 도넛 제거, 리포트에 "월 예산" 카드(`components/BudgetCard.tsx`: 도넛, 예산·사용·남음/초과, 예산 설정·수정, 구독 고정비 포함 안내) 추가. 선택한 월 기준 소진율이며 예산은 매월 동일. 이로써 앱 안에서 예산을 설정할 수 있다(홈 제거 때 생긴 공백 해소). 도넛 토큰(`donut*`) 삭제, 도넛은 모카/초과 시 테라코타. 홈·리포트 테스트 정리, 테스트 157개.
- 홈 최근 내역을 카드 5개에서 흰 카드 하나로 합치고 항목 사이는 얇은 구분선으로(여백 14/18, 컴팩트). 빈 상태 안내도 같은 카드 안. 구독 탭은 그대로.
- 큰 금액 줄바꿈 해결: 홈 수입·지출·잔액 카드에서 1억 이상은 `1.2억원`(소수 첫째 자리 버림, 1조 이상은 조 단위)으로 줄이고(`lib/format.ts`의 `formatMoneyCompact`, `Money`의 `compact`) 한 줄 유지+최대 80% 자동 축소(`fit`)를 안전장치로 적용. 최근 내역·내역 목록 금액도 한 줄+자동 축소. 도넛은 예산 초과 시 `100%+`, 정확히 100%면 `100%`(`budgetUsageLabel`). 테스트 156개.
- 홈 헤더: 왼쪽 앱 아이콘 자리표시자(`HeaderLogo`, 모카 사각형 M), 오른쪽 알림·메뉴(햄버거) 버튼(`HeaderActions`). 아이콘은 새 의존성 없이 `react-native-svg`로 그림(`@expo/vector-icons`는 Expo 문서상 deprecated). 버튼 동작은 아직 연결하지 않음. 홈 헤더 가운데 '홈' 제목은 제거(`headerTitle: ''`, 탭 이름은 유지). 탭 레이아웃 테스트 추가.
- 홈: 요약 제목과 최근 내역 제목을 같은 `sectionTitle` 스타일(20)로 통일하고, 두 섹션을 묶어 사이에 여백(Screen gap 16 + marginTop 16 = 32)을 줌. 제목 크기 동일 테스트 추가, 테스트 146개.
- 홈 디자인 수정: 예산 소진율 도넛을 "이번 달 잔액" 카드 오른편으로 옮기고(어두운 카드용 밝은 색, `DonutChart`에 `trackColor` 추가), 도넛 외 문구(제목·"예산 N원 중…"·남음/초과)와 홈의 예산 설정·수정 UI를 제거. 예산 미설정이면 도넛 가운데에 `-`. 홈 테스트 정리(편집 테스트 제거, 버튼 부재 확인 추가), 테스트 143개. 이로써 앱 안에서 예산을 설정할 방법이 없다(개발용 샘플 데이터만 예산을 넣음).

### 2026-11-25

- F010(이슈 #22): 개발용 샘플 데이터. 리포트 하단에 `__DEV__`에서만 보이는 "샘플 데이터 넣기/지우기". 메모·이름이 `[샘플]`로 시작하는 행만 지우므로 실제 데이터는 유지, 여러 번 넣어도 중복 없음, 예산은 미설정일 때만 100만 원(지울 때 유지). 이번 달 지출 695,150원+구독 31,900원(약 73%)과 이전 두 달 내역. `lib/sampleData.ts`, `components/DevSampleData.tsx`. 테스트 144개.
- F009: 홈 첫 섹션 개편(이슈 #20). 수입·지출 컬러 카드 + 월 예산 소진율 도넛. 월 예산은 매월 동일한 금액 하나(`settings` 키-값 테이블, 스키마 v2 마이그레이션), 홈에서 설정·수정. 소진율 지출은 내역 지출 + 활성 구독 고정비, 예산 초과 시 도넛은 가득 찬 빨간색이고 퍼센트는 100을 넘는다. 도넛은 `react-native-svg 15.16.0`(`npx expo install`, SDK 58 문서 확인). `validateBudget`, `budgetUsage`, `getMonthlyBudget`/`setMonthlyBudget`. 두 번째 섹션은 "최근 내역" 최신 5건(수입 +초록/지출 -빨강, 전체 보기 → 내역 탭, 빈 상태 안내). 기존 잔액 카드는 요약 섹션으로 옮기고, 구독 고정 지출 카드는 도넛 지출에 포함되고 구독 탭에 상세가 있어 제거. 홈 화면 테스트 10개 포함 테스트 136개. 실기기 시각 확인은 아직.

### 2026-11-22

- CSV 가져오기(백업 복원): 리포트 하단에 "CSV 파일에서 가져오기" 추가. `expo-document-picker`(SDK 58 문서 확인), `parseCsv`(RFC 4180)·`parseTransactionsCsv`, `importTransactions`(트랜잭션, 개수 기준 중복 제거라 같은 파일 재가져오기 안전). 형식 오류가 하나라도 있으면 전체 거부(행 번호 최대 5개 표시), 내보낼 때 붙인 수식 방지 `'` 접두는 되돌림. 구독은 백업에 미포함. iOS 실기기 확인 완료. 테스트 117개.
- 화면 테스트 인프라: `@testing-library/react-native` 14.1.0·`test-renderer` 설치 성공(최신 버전이 react >=19 지원). `__tests__/screens/`에 구독·내역·리포트·루트 레이아웃 화면 테스트 17개 추가(`src/app/`에는 비라우트 코드를 둘 수 없어 루트에 배치). 파일당 인메모리 DB + 테스트마다 `clearAllTables`(`lib/testing/resetTables.ts`) 방식. 테스트 95개. 리포트의 미래 월 차단 로직을 망가뜨려 테스트가 실패함을 확인.
- README 전면 갱신(기능, 실행 방법, Expo 계정 로그인 안내, 개발 명령, 문서 목록, 알려진 한계).
- 미구현 점검 후 우선순위 정리(알림 F008은 마지막으로 미룸). 첫 작업으로 DB 초기화 오류 처리: 루트 레이아웃이 실패를 숨기던 것을 오류 화면+다시 시도로 변경, DB 열기 실패 Promise 캐시 제거, 마이그레이션 실패 시 `ROLLBACK`. 실패 후 재시도 복구 테스트 2개 추가(수정 전 코드에서 실패 확인). 테스트 78개.
- 의존성 패치 업데이트(`npx expo install --fix`): expo 58.0.26, expo-router 58.0.32, expo-sqlite 58.0.18, jest-expo 58.0.15. `expo-doctor` 20/20 통과, verify 통과, iOS 실기기 확인 완료. `npm audit`의 moderate 취약점 27건은 하위 의존성의 기존 경고로 이번 변경과 무관(`audit fix --force`는 미실행).
- F004-④: 리포트 하단에 CSV 내보내기(선택한 월 / 전체) 추가. `expo-file-system`(새 `File`/`Paths` API, SDK 58 문서 확인)·`expo-sharing`으로 캐시에 파일을 쓰고 공유 시트로 내보냄. Excel용 BOM, 수식 주입 방지(`=+-@` 시작 텍스트에 `'` 접두), 쉼표·따옴표·줄바꿈 이스케이프. 웹은 미지원 안내. iOS 실기기 확인 완료. 테스트 76개. → F004 완료.
- `npx expo install`이 `tsconfig.json`을 또 재포맷해 되돌림. `expo-doctor`: expo, expo-router, expo-sqlite, jest-expo가 패치 버전 하나씩 뒤처짐(이번 변경과 무관).

### 2026-11-21

- F002: iOS 실기기(Expo Go)에서 내역 화면 수동 확인 완료 (추가·입력 검증·수정·삭제 Alert·필터·키보드/레이아웃·홈/리포트 연동·재실행 후 데이터 유지). 문제 없음 → `completed`.
- Expo Go 실행 시 "Expo 계정 로그인 필요" 에러 발생: `npx expo login`(CLI)과 Expo Go 앱 양쪽에 같은 계정으로 로그인해 해결.
- F003: `feat/f003-subscriptions` 브랜치 시작. 알림 제외한 구독 CRUD 구현: `validateSubscriptionInput`, repository `addSubscription`·`updateSubscription`·`setSubscriptionActive`(해지/재개)·`deleteSubscription`, `listSubscriptions`의 `isActive`를 boolean으로 변환(기존엔 0/1 숫자가 타입과 불일치). 구독 화면에 등록·수정·해지/재개·삭제 UI. 테스트 51개, verify 통과. 알림은 사용자 결정으로 F003에서 분리해 F008로 이동. iOS 실기기에서 구독 화면 수동 확인 완료 → `completed`.
- F003 PR #3 머지. squash된 브랜치에서 이어 작업해 충돌 → `rebase --onto`로 해결. 브랜치·이슈·PR 운영 규칙(최신 main에서 브랜치, 이슈 연동, Assignee, 유형 라벨)을 `docs/workflow.md`에 추가.
- F004 시작, 4개 PR로 분할. ①: `monthlySummary`가 등록 월 이전의 달에는 구독 지출을 제외 (이슈 #4, PR #5 머지).
- F004-②: 리포트에 월 선택(‹ ›, 이번 달로 이동)과 카테고리별 집계(지출/수입, 건수·비율) 추가. `lib/month.ts`(`currentMonth`, `shiftMonth`), `categoryBreakdown`. 홈·리포트의 현재 월을 UTC가 아닌 로컬 기준으로 수정(한국 새벽 월 경계 오류). iOS 실기기 확인 완료. 테스트 58개.
- F004-③: 리포트에 차트 추가 — 최근 6개월 수입/지출 세로 막대(이번 달이 항상 마지막, 막대 탭으로 월 선택), 카테고리별 가로 비율 막대. 차트 라이브러리 없이 `View`로 구현(`components/Charts.tsx`, `lib/chart.ts`, `monthlyTotals`). 리포트는 미래 월로 이동 불가(`isFutureMonth`), 이번 달에는 "다음 달 예상 고정비" 카드 표시. 미래 날짜 입력은 막지 않음. iOS 실기기 확인 완료. 테스트 67개.

### 2026-11-18

- F007: private 저장소 생성, description·topics·라벨 설정, squash merge만 허용, 머지 브랜치 자동 삭제.
- `.github/`에 PR 템플릿, 버그·기능 이슈 양식, `verify` CI 워크플로(Node 24) 추가.
- `.claude/hooks/block-main-push.sh` 추가: main에서 push 차단(원격에 main이 없는 최초 푸시는 허용).
- `docs/workflow.md`에 Git 규칙(GitHub Flow, 커밋, PR·이슈) 추가.
- 브랜치 보호는 무료 private 플랜이라 설정 불가(403). 훅이 대신한다.
- 푸시 문제: SSH 호스트 키 검증 실패 → HTTPS로 전환하고 `gh auth setup-git` 적용. 워크플로 푸시를 위해 gh 토큰에 `workflow` 스코프 추가.
- 커밋 정리 후 F002와 metro 설정을 별도 커밋으로 분리해 푸시.

## 알려진 이슈

- `subscriptionExpense`는 등록 월 이전의 달을 제외하지만, 구독 해지 이력을 저장하지 않아 과거 월도 현재 활성인 구독 기준이다. `created_at`은 UTC라 월 경계에서 하루 어긋날 수 있다.
- `LATEST_SCHEMA_VERSION !== 1` 가드는 마이그레이션 추가 시 구조 변경이 필요하다.
- 화면 테스트는 홈·내역·구독·리포트·루트 레이아웃이 있다. 차트 컴포넌트(`Charts.tsx`)는 단독 테스트가 없고, 파일 공유(`shareCsv.ts`)는 네이티브 모듈이라 수동 확인한다.
- `expo` CLI 명령(customize/export 등)이 `tsconfig.json`을 재포맷하고 `include`의 `.expo/types`, `expo-env.d.ts`를 지울 수 있다. 실행 후 `git diff tsconfig.json`을 확인해 되돌린다.
- 웹 배포 시에는 호스팅 서버에도 COEP/COOP 헤더가 필요하다 (현재는 dev 서버만 설정).
- 삭제 확인은 `Alert` 버튼 콜백을 쓰므로 웹(react-native-web)에서는 동작하지 않는다 (모바일 우선).
- 테스트 실행 시 `node:sqlite` ExperimentalWarning이 출력된다 (무해).
- CI 통과를 머지 필수 조건으로 강제할 수 없다(무료 private 플랜). 머지 전 직접 확인한다.
- `README.md`가 현재 상태(웹 실행, 개발 규칙 링크)와 맞는지 점검하지 않았다.

## 다음 세션에서 할 일

(알림 F008은 가장 마지막에 구현한다)

0. 홈·리포트 iOS 실기기 시각 확인(홈 카드·헤더·억 단위 표기, 리포트 예산 카드)

1. (선택) 구독 백업: 내보내기·가져오기에 구독 포함(별도 CSV 또는 통합 형식)
2. F005 배포 준비: 앱 아이콘(현재 Expo 기본 템플릿), `ios.bundleIdentifier`·`android.package`, `eas.json`, 개인정보 처리방침, 표시 이름, 다크 모드 여부
3. F008 알림: `feature_list.json`의 F008 설명 참고
4. (선택) 홈 화면 보강(홈 화면 테스트 포함)(최근 내역·다음 결제), 카테고리 선택·자동완성, 월간 리포트 PDF 공유
