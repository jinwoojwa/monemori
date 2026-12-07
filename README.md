# 머니모리 (monemori)

> Remember every little spend.

개인 입력형 가계부 앱입니다. 계좌 연동이나 서버 없이 기기 내 SQLite에 수입·지출과 고정지출 데이터를 저장합니다.

## 기능

- **홈**: 이번 달 잔액, 수입, 지출 요약과 최근 내역
- **내역**: 내역 목록과 월 이동(기본 이번 달, 월 제목을 눌러 월 선택 시트)·유형 필터와 카테고리 필터(여러 개 선택 가능). 오른쪽 아래 + 버튼의 모달("기록하기")에서 지출의 만족도(아쉬워요/보통이에요/만족해요/어쩔 수 없어요, 선택)와 카테고리와 날짜(빠른 선택 칩·달력)를 선택해 수입·지출을 추가하고, 항목을 눌러 수정·삭제
- **고정지출**: 구독, 통신비, 보험료, 월세처럼 매달 나가는 지출을 카테고리별로 묶어 보여 주고 월 합계를 표시합니다. 해지·재개, 오른쪽 아래 + 버튼의 모달("고정지출 등록")에서 이름, 월 금액(쉼표·원 단위), 매월 결제일(시트에서 선택), 카테고리를 입력하고, 항목을 눌러 수정·삭제
- **분석**: 소비 습관을 해석하는 탭. 월 선택, 이번 달 지출 요약(합계, 건수, 하루 평균, 월말 예상, 지난달 이맘때 대비, 고정지출 포함 금액), 만족도 분석(평가하지 않은 지출을 한 줄씩 평가하는 돌아보기, 만족/보통/아쉬움 금액 비율, 어쩔 수 없는 지출은 비율에서 제외, 아쉬운 지출과 카테고리), 지출 흐름(날짜별로 그날 얼마를 썼는지 보는 일별 꺾은선, 하루 평균 점선과 가장 많이 쓴 날 강조), 카테고리(도넛과 TOP 5, 카테고리별 아쉬운 지출 비중)가 있고, 패턴 분석이 추가됩니다
- **리포트**: 월 선택(월 선택 시트), 최근 6개월 수입·지출 차트, 카테고리별 집계, 다음 달 예상 고정지출, 내역·고정지출 CSV 백업(한 파일로 내보내기·가져오기)

예정: 고정지출 결제 예정 알림, 배포 준비. 진행 상황은 [PROGRESS.md](PROGRESS.md), 태스크 목록은 [feature_list.json](feature_list.json)에 있습니다.

## 기술 스택

- React Native + Expo (SDK 58) + TypeScript
- Expo Router (파일 기반 라우팅, 탭 5개)
- `expo-sqlite` 로컬 데이터베이스, 스키마 버전은 `PRAGMA user_version`으로 관리
- `expo-file-system`, `expo-sharing`, `expo-document-picker` (CSV 내보내기·가져오기)
- 폰트: [Pretendard](https://github.com/orioncactus/pretendard) 1.3.9 (Regular·SemiBold·Bold, `expo-font`로 불러옴). 라이선스는 SIL Open Font License 1.1(상업적 사용·앱 포함 가능)이며 고지 문서는 `assets/fonts/LICENSE-Pretendard.txt`
- 테스트: `jest-expo`, `@testing-library/react-native`

## 로컬 실행

1. Node.js LTS를 준비하고 폰에 Expo Go(iOS/Android)를 설치합니다.
2. 의존성을 설치합니다: `npm install`
3. 개발 서버를 시작합니다: `npm start`
4. 터미널의 QR 코드를 Expo Go로 스캔합니다. 시뮬레이터는 터미널에서 `i`(iOS) 또는 `a`(Android)를 누릅니다.

- 폰과 PC가 같은 Wi-Fi에 있어야 합니다. 연결되지 않으면 `npx expo start --tunnel`을 사용합니다.
- "You need to be signed in to Expo go and expo CLI" 오류가 나오면 컴퓨터에서 `npx expo login`으로 로그인하고, Expo Go 앱에도 같은 Expo 계정으로 로그인합니다.
- 웹(`npm run web`)은 레이아웃 확인용입니다. 삭제 확인 `Alert`와 CSV 내보내기·가져오기는 동작하지 않습니다. 웹에서 SQLite를 쓰려면 호스팅 서버에 COEP/COOP 헤더가 필요합니다(개발 서버는 `metro.config.js`에서 설정).
- 패키지를 추가하거나 `metro.config.js`, `app.json`을 바꾼 뒤에는 개발 서버를 다시 시작합니다. 캐시 문제가 의심되면 `npx expo start -c`를 사용합니다.

## 개발

| 명령 | 설명 |
| --- | --- |
| `npm run verify` | 타입체크, 린트, 테스트를 한 번에 실행. 작업 완료 전 반드시 통과해야 함 |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | `expo lint` |
| `npm test` | `jest` |

- 새 패키지는 `npm install`이 아니라 `npx expo install <package>`로 추가합니다.
- `expo` CLI 명령이 `tsconfig.json`을 재포맷하는 경우가 있습니다. 실행 후 `git diff tsconfig.json`을 확인해 되돌립니다.
- 작업 방식, 코드 규칙, Git·PR 규칙은 아래 문서를 따릅니다.

| 문서 | 내용 |
| --- | --- |
| [CLAUDE.md](CLAUDE.md) | 프로젝트 규칙 개요 |
| [docs/architecture.md](docs/architecture.md) | 디렉터리 구조, 계층, 데이터 모델, 마이그레이션 규칙 |
| [docs/conventions.md](docs/conventions.md) | 코드·도메인·네이밍 규칙 |
| [docs/testing-and-verification.md](docs/testing-and-verification.md) | 테스트 방침과 완료 전 검증 |
| [docs/workflow.md](docs/workflow.md) | 작업 추적과 Git·이슈·PR 규칙 |

## 데이터 구조

- `transactions`: 금액(정수 원 단위), 수입/지출 유형, 카테고리, 메모, 발생일
- `subscriptions`: 고정지출(구독·통신비·보험료 등)의 이름, 월 금액, 결제일, 카테고리, 활성 상태, 등록일

초기화와 마이그레이션은 `lib/database.ts`에 있습니다. 새 스키마 버전을 추가할 때는 `LATEST_SCHEMA_VERSION`을 높이고, 현재 버전에서 새 버전으로 넘어가는 블록을 추가하며, 이미 배포된 블록은 수정하지 않습니다. 마이그레이션을 추가하면 테스트도 함께 추가합니다.

## 알려진 한계

- 고정지출 해지 이력을 저장하지 않아, 과거 월의 고정지출도 현재 활성인 항목 기준으로 계산됩니다.
- 데이터는 기기 안에만 저장됩니다. 앱을 삭제하거나 기기를 바꾸면 사라지므로, 리포트에서 CSV로 내보내 보관하고 필요할 때 가져오세요. 백업 파일에는 내역과 고정지출(이름, 금액, 결제일, 카테고리, 상태, 등록일)이 한 파일로 담기고, 월을 고르면 그 달 내역과 그 달 합계에 들어가는 고정지출을, 전체 백업은 모든 내역과 해지한 고정지출까지 담습니다. 가져오기는 이 앱에서 내보낸 CSV만 지원하고(고정지출 구역이 없는 예전 파일도 가능), 이미 있는 내역·고정지출은 건너뛰며 오늘 이후 날짜가 든 행은 거부합니다.
