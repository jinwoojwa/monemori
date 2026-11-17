# Monity

개인 입력형 가계부 앱의 초기 스켈레톤입니다. 계좌 연동이나 서버 없이 기기 내 SQLite에 수입·지출 및 구독 데이터를 저장합니다.

## 포함된 기반

- React Native + Expo + TypeScript
- Expo Router 탭: 홈, 내역, 구독, 리포트
- `expo-sqlite` 기반 로컬 데이터베이스
- 스키마 버전(`PRAGMA user_version`)을 이용한 마이그레이션 출발점

## 로컬 실행

1. Node.js LTS와 Expo Go(iOS/Android)를 준비합니다.
2. 프로젝트에서 의존성을 설치합니다: `npm install`
3. 개발 서버를 시작합니다: `npm start`
4. 터미널의 QR 코드를 Expo Go로 스캔하거나, `npm run ios` 또는 `npm run android`를 사용합니다.

## 데이터 구조

- `transactions`: 금액, 수입/지출 유형, 카테고리, 메모, 발생일
- `subscriptions`: 구독명, 월 금액, 결제일, 카테고리, 활성 상태

초기화 및 마이그레이션은 `lib/database.ts`에 있습니다. 다음 버전을 추가할 때는 `LATEST_SCHEMA_VERSION`을 높이고, 현재 버전에서 새 버전으로 넘어가는 블록을 추가하세요.

## 다음 단계

1. 내역 화면에 날짜·메모 입력, 수정/삭제와 필터를 추가합니다.
2. 구독 화면에 등록·수정·비활성화 기능 및 결제 예정 알림을 연결합니다.
3. 월 선택, 카테고리별 집계/차트, CSV 내보내기를 리포트에 추가합니다.
4. 앱 아이콘, 개인정보 처리방침, EAS Build/앱스토어 배포 설정을 준비합니다.
