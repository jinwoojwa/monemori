import { getDatabase } from '@/lib/database';
import { currentMonth, shiftMonth } from '@/lib/month';
import { addSubscription, addTransaction, getMonthlyBudget, setMonthlyBudget } from '@/lib/repositories';
import type { Satisfaction, TransactionType } from '@/types/domain';

/** 샘플 데이터 식별용 접두. 실제 데이터와 구분해 지울 때 이것만 삭제한다. */
export const SAMPLE_TAG = '[샘플]';
export const SAMPLE_BUDGET = 1_000_000;

type SampleTransaction = { day: number; type: TransactionType; category: string; amount: number; label: string; satisfaction?: Satisfaction };

// 카테고리는 기본 목록의 이름을 쓰고, '여행'만 직접 입력 카테고리(이니셜 배지) 예시로 둔다.
// 이번 달: 지출 695,150원 + 고정지출 91,900원 → 예산 100만 원의 약 79%
const THIS_MONTH: SampleTransaction[] = [
  { day: 1, type: 'income', category: '급여', amount: 3_000_000, label: '월급' },
  { day: 3, type: 'income', category: '용돈', amount: 150_000, label: '부수입' },
  { day: 1, type: 'expense', category: '통신', amount: 55_000, label: '휴대폰 요금' },
  { day: 2, type: 'expense', category: '식비', amount: 12_000, label: '점심', satisfaction: 2 },
  { day: 3, type: 'expense', category: '교통', amount: 1_450, label: '지하철' },
  { day: 4, type: 'expense', category: '카페·간식', amount: 4_800, label: '아메리카노', satisfaction: 2 },
  { day: 5, type: 'expense', category: '식비', amount: 23_000, label: '저녁 약속', satisfaction: 1 },
  { day: 6, type: 'expense', category: '쇼핑', amount: 89_000, label: '신발', satisfaction: 3 },
  { day: 7, type: 'expense', category: '생활용품', amount: 52_000, label: '생필품', satisfaction: 2 },
  { day: 8, type: 'expense', category: '교통', amount: 1_450, label: '지하철' },
  { day: 9, type: 'expense', category: '문화·여가', amount: 28_000, label: '영화·전시', satisfaction: 3 },
  { day: 10, type: 'expense', category: '식비', amount: 8_500, label: '점심', satisfaction: 3 },
  { day: 11, type: 'expense', category: '경조사·선물', amount: 100_000, label: '축의금', satisfaction: 2 },
  { day: 12, type: 'expense', category: '카페·간식', amount: 5_500, label: '라떼', satisfaction: 3 },
  { day: 13, type: 'expense', category: '건강·의료', amount: 18_000, label: '병원', satisfaction: 3 },
  { day: 14, type: 'expense', category: '여행', amount: 200_000, label: '숙소 예약', satisfaction: 3 },
  { day: 15, type: 'expense', category: '식비', amount: 35_000, label: '장보기', satisfaction: 2 },
  { day: 16, type: 'expense', category: '교통', amount: 1_450, label: '지하철' },
  { day: 17, type: 'expense', category: '쇼핑', amount: 60_000, label: '옷', satisfaction: 1 },
];

// 이전 달: 추이 차트와 만족도 분석 확인용. 식비·쇼핑에 아쉬운 지출이 몰리도록 만족도를 섞어 둔다.
const PAST_MONTH: SampleTransaction[] = [
  { day: 1, type: 'income', category: '급여', amount: 3_000_000, label: '월급' },
  { day: 3, type: 'expense', category: '통신', amount: 55_000, label: '휴대폰 요금' },
  { day: 4, type: 'expense', category: '식비', amount: 25_000, label: '배달 음식', satisfaction: 1 },
  { day: 6, type: 'expense', category: '식비', amount: 38_000, label: '외식', satisfaction: 1 },
  { day: 8, type: 'expense', category: '식비', amount: 9_000, label: '점심', satisfaction: 2 },
  { day: 11, type: 'expense', category: '식비', amount: 45_000, label: '장보기', satisfaction: 2 },
  { day: 12, type: 'expense', category: '카페·간식', amount: 5_200, label: '라떼', satisfaction: 2 },
  { day: 14, type: 'expense', category: '쇼핑', amount: 150_000, label: '쇼핑', satisfaction: 1 },
  { day: 16, type: 'expense', category: '쇼핑', amount: 40_000, label: '이어폰', satisfaction: 3 },
  { day: 18, type: 'expense', category: '교통', amount: 1_450, label: '지하철', satisfaction: 2 },
  { day: 20, type: 'expense', category: '문화·여가', amount: 22_000, label: '영화', satisfaction: 3 },
  { day: 22, type: 'expense', category: '생활용품', amount: 30_000, label: '생필품', satisfaction: 2 },
  { day: 25, type: 'expense', category: '경조사·선물', amount: 50_000, label: '선물' },
];

// 고정지출: 구독, 통신, 보험을 섞어 고정지출 탭의 카테고리별 묶음을 확인할 수 있게 한다.
const SUBSCRIPTIONS = [
  { name: '넷플릭스', amount: 17_000, billingDay: 5, category: '구독' },
  { name: '유튜브 프리미엄', amount: 14_900, billingDay: 20, category: '구독' },
  { name: '인터넷 요금', amount: 22_000, billingDay: 12, category: '통신' },
  { name: '실손보험', amount: 38_000, billingDay: 15, category: '보험·금융' },
];

export type SampleDataResult = { transactions: number; subscriptions: number };

/** 샘플 내역·구독을 지운다. `[샘플]`로 시작하는 메모/이름만 대상이라 실제 데이터는 건드리지 않는다. */
export async function clearSampleData(): Promise<SampleDataResult> {
  const database = await getDatabase();
  const transactions = await database.runAsync('DELETE FROM transactions WHERE substr(memo, 1, ?) = ?', SAMPLE_TAG.length, SAMPLE_TAG);
  const subscriptions = await database.runAsync('DELETE FROM subscriptions WHERE substr(name, 1, ?) = ?', SAMPLE_TAG.length, SAMPLE_TAG);
  return { transactions: transactions.changes, subscriptions: subscriptions.changes };
}

/**
 * 확인용 샘플 데이터를 넣는다. 이미 넣은 샘플은 먼저 지우므로 여러 번 눌러도 중복되지 않는다.
 * 월 예산은 아직 설정하지 않았을 때만 100만 원으로 설정한다.
 */
export async function seedSampleData(now: Date = new Date()): Promise<SampleDataResult> {
  await clearSampleData();
  const month = currentMonth(now);
  const today = now.getDate();
  const insert = async (targetMonth: string, items: SampleTransaction[], clampDay: boolean) => {
    for (const item of items) {
      const day = clampDay ? Math.min(item.day, today) : item.day;
      await addTransaction({
        amount: item.amount,
        type: item.type,
        category: item.category,
        memo: `${SAMPLE_TAG} ${item.label}`,
        satisfaction: item.satisfaction,
        occurredAt: `${targetMonth}-${String(day).padStart(2, '0')}`,
      });
    }
  };
  await insert(month, THIS_MONTH, true);
  await insert(shiftMonth(month, -1), PAST_MONTH, false);
  await insert(shiftMonth(month, -2), PAST_MONTH, false);
  for (const subscription of SUBSCRIPTIONS) {
    await addSubscription({ ...subscription, name: `${SAMPLE_TAG} ${subscription.name}` });
  }
  if ((await getMonthlyBudget()) === null) await setMonthlyBudget(SAMPLE_BUDGET);
  return { transactions: THIS_MONTH.length + PAST_MONTH.length * 2, subscriptions: SUBSCRIPTIONS.length };
}
