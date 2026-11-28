# 아키텍처

## 디렉터리 구조

| 경로              | 역할                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------ |
| `src/app/`        | Expo Router 라우트 전용. 화면과 `_layout.tsx`만 둔다. 비라우트 코드 금지             |
| `src/app/(tabs)/` | 탭 화면: 홈(`index`), 내역(`transactions`), 분석(`analysis`), 고정지출(`subscriptions`), 리포트(`reports`) |
| `constants/`      | 디자인 토큰(`theme.ts`), 기본 카테고리(`categories.ts`), 카테고리·탭 아이콘 SVG 묶음(`categoryIconXml.ts`, `navIconXml.ts`, 자동 생성) |
| `assets/category-icons/`, `assets/nav-icons/` | 카테고리·하단 탭 아이콘 SVG 원본. 바꾸면 `npm run build:icons`로 `constants/*IconXml.ts`를 다시 생성한다 (탭 아이콘은 선 색을 `currentColor`로 바꿔 활성·비활성 색을 입힌다) |
| `components/`     | 재사용 UI 컴포넌트 (`Screen`, `Money`, 입력 모달 공용 부품 `FormParts`, `Fab` 등)                                            |
| `lib/`            | 비UI 로직. `database.ts`(연결·마이그레이션), `repositories.ts`(쿼리), `date.ts`(날짜·달력 계산), `month.ts`(월 계산), `analysis.ts`(분석 탭 집계) |
| `types/`          | 도메인 타입 (`domain.ts`)                                                            |
| `docs/`           | 프로젝트 규칙·설계 문서                                                              |

경로 별칭 `@/*`는 프로젝트 루트(`./*`)를 가리킨다. 예: `@/lib/database`, `@/types/domain`.

## 계층 규칙

- 화면 → `lib/repositories` → `lib/database` 방향으로만 의존한다.
- SQL은 `lib/` 안에서만 작성한다. 화면과 컴포넌트에서 DB를 직접 호출하지 않는다.
- 도메인 타입은 `types/domain.ts`에 두고, DB 행(snake_case)과 도메인 객체(camelCase)의 변환은 repository에서 한다.

## 데이터 모델

- `transactions`: `id`, `amount`(정수, > 0), `type`(`income`|`expense`), `category`, `memo`, `satisfaction`(지출 만족도 1 아쉬워요·2 보통이에요·3 만족해요·4 어쩔 수 없어요(줄일 수 없는 필수 지출, 분석 비율에서 제외), 수입·미평가는 NULL), `occurred_at`, `created_at`
- `settings`: `key`(PK), `value`(TEXT). 앱 설정 키-값 저장소. 현재 키: `monthly_budget`(매월 동일한 월 예산, 정수 원)
- `subscriptions` (화면 이름은 **고정지출**: 구독·통신비·보험료·월세처럼 매달 나가는 지출. 테이블 이름은 마이그레이션을 피하려고 그대로 둠): `id`, `name`, `amount`(정수, > 0), `billing_day`(1~31), `category`(기본 `구독`), `is_active`(0/1), `created_at`

## 마이그레이션

- 스키마 버전은 `PRAGMA user_version`으로 관리하고 `lib/database.ts`의 `LATEST_SCHEMA_VERSION`과 일치시킨다.
- 새 버전은 `if (currentVersion < N)` 블록으로 추가하며 `BEGIN`/`COMMIT` 트랜잭션 안에서 `user_version`을 올린다.
- 이미 배포된 마이그레이션 블록은 수정하지 않는다. 변경은 새 버전으로 추가한다.
- 마이그레이션을 추가하면 반드시 테스트를 함께 추가한다.

## 카테고리

- 기본 카테고리는 `constants/categories.ts`에 있다. 지출 14개(식비, 카페·간식, 교통, 주거·공과금, 통신, 쇼핑, 생활용품, 건강·의료, 보험·금융, 문화·여가, 교육, 경조사·선물, 구독, 기타), 수입 6개(급여, 부수입, 용돈, 금융수익, 환급·정산, 기타).
- 내역의 `category`는 이름 텍스트다. 입력 화면(내역 모달)에서는 카테고리 선택 필드를 눌러 시트에서 기본 카테고리만 고를 수 있고 직접 입력창은 없다. 다만 데이터에는 기본 목록에 없는 카테고리(이전에 입력했거나 CSV 가져오기로 들어온 것)가 있을 수 있어, 표시는 이니셜 배지로 하고 수정 화면에서는 그 카테고리를 칩으로 함께 보여 준다.
- 아이콘은 `CategoryIcon`이 이름으로 찾아 SVG를 그리고, 기본 목록에 없으면 첫 글자 이니셜 배지를 그린다. `기타`는 수입·지출이 같은 아이콘(`other`)을 쓴다.
