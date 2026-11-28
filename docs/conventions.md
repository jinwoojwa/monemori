# 코딩 컨벤션

## 도메인 규칙

- **금액은 정수 원 단위**로 저장·계산한다. 소수와 부동소수점 금액을 쓰지 않는다.
- 날짜는 ISO 문자열을 쓴다. `occurred_at`은 `YYYY-MM-DD` 이상으로 시작하고, 월 집계는 `YYYY-MM` 접두사로 한다.
- 수입/지출 구분은 `TransactionType`(`'income' | 'expense'`)만 사용한다. 금액은 항상 양수이고 부호는 type으로 표현한다.
- 사용자에게 보이는 문구는 한국어로 작성한다.

## 네이밍

- DB 컬럼: `snake_case`. TS 도메인 필드: `camelCase`.
- 컴포넌트 파일: `PascalCase.tsx`. 그 외 모듈: `camelCase.ts`.
- 라우트 파일은 Expo Router 규칙(소문자, `_layout.tsx`, `(group)`)을 따른다.

## TypeScript / React Native

- `strict` 모드를 유지하고 `any`는 쓰지 않는다.
- 타입 전용 import는 `import type`을 쓴다.
- 글자는 `react-native`의 `Text`·`TextInput`·`Button` 대신 `@/components/Text`의 `Text`·`TextInput`과 `@/components/AppButton`을 쓴다. 앱 폰트(Pretendard)는 굵기별 파일이라 이 래퍼가 `fontWeight`를 폰트 이름으로 바꿔 준다(테스트가 직접 import를 막는다). `fontWeight`는 400·600·700만 쓴다.
- 색상·모서리는 `constants/theme.ts` 토큰(`colors`, `radius`)을 쓰고 hex 값을 화면에 하드코딩하지 않는다.
- 스타일은 `StyleSheet.create`를 쓴다. 플랫폼 분기는 `Platform`을 사용하고 iOS/Android 양쪽에서 동작해야 한다.
- 새 패키지는 `npx expo install <package>`로 추가한다. `npm install`로 직접 추가하지 않는다.
- Expo/RN API를 사용하기 전에 `AGENTS.md`의 지침대로 SDK 58 문서를 확인한다.
- `ios/`와 `android/`는 CNG로 생성되므로 직접 만들거나 수정하지 않는다. 네이티브 설정은 `app.json`과 config plugin으로 한다.

## 보안

- 비밀 값은 코드에 넣지 않고 환경변수로 주입한다. `.env*.local`은 커밋하지 않는다.
- SQL은 항상 파라미터 바인딩(`?`)을 사용한다. 문자열 연결로 쿼리를 만들지 않는다.
