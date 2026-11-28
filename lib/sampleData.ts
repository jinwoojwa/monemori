import { getDatabase } from '@/lib/database';
import { currentMonth, shiftMonth } from '@/lib/month';
import { addSubscription, addTransaction, getMonthlyBudget, setMonthlyBudget } from '@/lib/repositories';
import type { TransactionType } from '@/types/domain';

/** 샘플 데이터 식별용 접두. 실제 데이터와 구분해 지울 때 이것만 삭제한다. */
export const SAMPLE_TAG = '[샘플]';
export const SAMPLE_BUDGET = 1_000_000;

type SampleTransaction = { day: number; type: TransactionType; category: string; amount: number; label: string };

// 카테고리는 기본 목록의 이름을 쓰고, '여행'만 직접 입력 카테고리(이니셜 배지) 예시로 둔다.
// 이번 달: 지출 695,150원 + 구독 31,900원 → 예산 100만 원의 약 73%
const THIS_MONTH: SampleTransaction[] = [
  { day: 1, type: 'income', category: '급여', amount: 3_000_000, label: '월급' },
  { day: 3, type: 'income', category: '용돈', amount: 150_000, label: '부수입' },
  { day: 1, type: 'expense', category: '통신', amount: 55_000, label: '휴대폰 요금' },
  { day: 2, type: 'expense', category: '식비', amount: 12_000, label: '점심' },
  { day: 3, type: 'expense', category: '교통', amount: 1_450, label: '지하철' },
  { day: 4, type: 'expense', category: '카페·간식', amount: 4_800, label: '아메리카노' },
  { day: 5, type: 'expense', category: '식비', amount: 23_000, label: '저녁 약속' },
  { day: 6, type: 'expense', category: '쇼핑', amount: 89_000, label: '신발' },
  { day: 7, type: 'expense', category: '생활용품', amount: 52_000, label: '생필품' },
  { day: 8, type: 'expense', category: '교통', amount: 1_450, label: '지하철' },
  { day: 9, type: 'expense', category: '문화·여가', amount: 28_000, label: '영화·전시' },
  { day: 10, type: 'expense', category: '식비', amount: 8_500, label: '점심' },
  { day: 11, type: 'expense', category: '경조사·선물', amount: 100_000, label: '축의금' },
  { day: 12, type: 'expense', category: '카페·간식', amount: 5_500, label: '라떼' },
  { day: 13, type: 'expense', category: '건강·의료', amount: 18_000, label: '병원' },
  { day: 14, type: 'expense', category: '여행', amount: 200_000, label: '숙소 예약' },
  { day: 15, type: 'expense', category: '식비', amount: 35_000, label: '장보기' },
  { day: 16, type: 'expense', category: '교통', amount: 1_450, label: '지하철' },
  { day: 17, type: 'expense', category: '쇼핑', amount: 60_000, label: '옷' },
];

// 이전 달: 추이 차트 확인용
const PAST_MONTH: SampleTransaction[] = [
  { day: 1, type: 'income', category: '급여', amount: 3_000_000, label: '월급' },
  { day: 3, type: 'expense', category: '통신', amount: 55_000, label: '휴대폰 요금' },
  { day: 10, type: 'expense', category: '식비', amount: 300_000, label: '한 달 식비' },
  { day: 18, type: 'expense', category: '쇼핑', amount: 150_000, label: '쇼핑' },
];

const SUBSCRIPTIONS = [
  { name: '넷플릭스', amount: 17_000, billingDay: 5 },
  { name: '유튜브 프리미엄', amount: 14_900, billingDay: 20 },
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
