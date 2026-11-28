# 아키텍처

## 디렉터리 구조

| 경로              | 역할                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------ |
| `src/app/`        | Expo Router 라우트 전용. 화면과 `_layout.tsx`만 둔다. 비라우트 코드 금지             |
| `src/app/(tabs)/` | 탭 화면: 홈(`index`), 내역(`transactions`), 구독(`subscriptions`), 리포트(`reports`) |
| `constants/`      | 디자인 토큰(`theme.ts`: 색상·모서리). 색상은 하드코딩하지 않고 여기서 가져온다 |
| `components/`     | 재사용 UI 컴포넌트 (`Screen`, `Money` 등)                                            |
| `lib/`            | 비UI 로직. `database.ts`(연결·마이그레이션), `repositories.ts`(쿼리)                 |
| `types/`          | 도메인 타입 (`domain.ts`)                                                            |
| `docs/`           | 프로젝트 규칙·설계 문서                                                              |

경로 별칭 `@/*`는 프로젝트 루트(`./*`)를 가리킨다. 예: `@/lib/database`, `@/types/domain`.

## 계층 규칙

- 화면 → `lib/repositories` → `lib/database` 방향으로만 의존한다.
- SQL은 `lib/` 안에서만 작성한다. 화면과 컴포넌트에서 DB를 직접 호출하지 않는다.
- 도메인 타입은 `types/domain.ts`에 두고, DB 행(snake_case)과 도메인 객체(camelCase)의 변환은 repository에서 한다.

## 데이터 모델

- `transactions`: `id`, `amount`(정수, > 0), `type`(`income`|`expense`), `category`, `memo`, `occurred_at`, `created_at`
- `settings`: `key`(PK), `value`(TEXT). 앱 설정 키-값 저장소. 현재 키: `monthly_budget`(매월 동일한 월 예산, 정수 원)
- `subscriptions`: `id`, `name`, `amount`(정수, > 0), `billing_day`(1~31), `category`(기본 `구독`), `is_active`(0/1), `created_at`

## 마이그레이션

- 스키마 버전은 `PRAGMA user_version`으로 관리하고 `lib/database.ts`의 `LATEST_SCHEMA_VERSION`과 일치시킨다.
- 새 버전은 `if (currentVersion < N)` 블록으로 추가하며 `BEGIN`/`COMMIT` 트랜잭션 안에서 `user_version`을 올린다.
- 이미 배포된 마이그레이션 블록은 수정하지 않는다. 변경은 새 버전으로 추가한다.
- 마이그레이션을 추가하면 반드시 테스트를 함께 추가한다.
