import { orderCategories } from '@/constants/categories';
import { daysInMonth } from '@/lib/date';
import type { Subscription } from '@/types/domain';

export type FixedExpenseGroup = {
  category: string;
  items: Subscription[];
  /** 활성 항목의 월 합계. 해지된 항목은 목록에는 남지만 합계에서 빠진다. */
  total: number;
};

/** 월 고정지출 합계(활성 항목만). */
export function fixedExpenseTotal(items: readonly Subscription[]): number {
  return items.filter((item) => item.isActive).reduce((sum, item) => sum + item.amount, 0);
}

/**
 * 고정지출을 카테고리별로 묶는다. 카테고리는 기본 지출 카테고리 순서 뒤에 직접 입력한 카테고리를 가나다순으로 두고,
 * 묶음 안의 항목은 결제일 순서(같으면 id 순)를 따른다.
 */
export function groupFixedExpenses(items: readonly Subscription[]): FixedExpenseGroup[] {
  const categories = orderCategories(items.map((item) => item.category), 'expense');
  return categories.map((category) => {
    const members = items
      .filter((item) => item.category === category)
      .sort((a, b) => a.billingDay - b.billingDay || a.id - b.id);
    return { category, items: members, total: fixedExpenseTotal(members) };
  });
}

export type NextPayment = {
  /** 오늘부터 다음 결제일까지 남은 일수. 오늘 결제면 0. */
  daysUntil: number;
  /** 다음 결제일의 월(1~12)과 일. 29~31일 결제가 그 달에 없으면 말일로 보정된 값이다. */
  dueMonth: number;
  dueDay: number;
  /** 다음 결제일이 다음 달이면 true (이번 달 결제가 모두 끝난 경우). */
  inNextMonth: boolean;
  /** 같은 결제일의 항목 중 금액이 가장 큰 것(같으면 먼저 등록한 것). */
  representative: Subscription;
  /** 같은 결제일에 대표 항목 말고 더 결제되는 항목 수. */
  others: number;
};

const dayNumber = (year: number, month: number, day: number) => Date.UTC(year, month - 1, day) / 86_400_000;

/** 항목의 결제일을 그 달의 일수에 맞춘다. 29~31일 결제가 그 달에 없으면 말일이다. */
function dueDay(billingDay: number, year: number, month: number) {
  return Math.min(billingDay, daysInMonth(year, month));
}

/**
 * 활성 고정지출 중 오늘(포함)부터 가장 가까운 다음 결제를 찾는다. 이번 달 결제일이 이미 지났으면 다음 달 결제일이다.
 * 같은 날 결제가 여럿이면 금액이 가장 큰 항목을 대표로 하고 나머지는 `others`로 센다. 활성 항목이 없으면 null.
 */
export function nextPayment(items: readonly Subscription[], now: Date = new Date()): NextPayment | null {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const today = dayNumber(year, month, now.getDate());
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;

  const due = items
    .filter((item) => item.isActive)
    .map((item) => {
      const thisMonthDay = dueDay(item.billingDay, year, month);
      const thisMonth = dayNumber(year, month, thisMonthDay);
      if (thisMonth >= today) return { item, daysUntil: thisMonth - today, dueMonth: month, dueDay: thisMonthDay, inNextMonth: false };
      const nextMonthDay = dueDay(item.billingDay, nextYear, nextMonth);
      return { item, daysUntil: dayNumber(nextYear, nextMonth, nextMonthDay) - today, dueMonth: nextMonth, dueDay: nextMonthDay, inNextMonth: true };
    });
  if (due.length === 0) return null;

  const nearest = Math.min(...due.map((d) => d.daysUntil));
  const sameDay = due.filter((d) => d.daysUntil === nearest);
  sameDay.sort((a, b) => b.item.amount - a.item.amount || a.item.id - b.item.id);
  const { dueMonth, dueDay: day, inNextMonth } = sameDay[0];
  return { daysUntil: nearest, dueMonth, dueDay: day, inNextMonth, representative: sameDay[0].item, others: sameDay.length - 1 };
}

/** "오늘" / "내일" / "N일 뒤". */
export function formatDaysUntil(daysUntil: number): string {
  if (daysUntil === 0) return '오늘';
  if (daysUntil === 1) return '내일';
  return `${daysUntil}일 뒤`;
}

/**
 * 다음 결제 시점 문구. 오늘·내일은 달이 넘어가도 그대로 쓰고, 이번 달 안이면 "N일 뒤",
 * 이번 달 결제가 모두 끝나 다음 달로 넘어간 경우에는 "12월 5일"처럼 날짜로 보여 이번 달 합계와 섞여 읽히지 않게 한다.
 */
export function formatNextPaymentWhen(payment: NextPayment): string {
  if (payment.daysUntil <= 1 || !payment.inNextMonth) return formatDaysUntil(payment.daysUntil);
  return `${payment.dueMonth}월 ${payment.dueDay}일`;
}

/** 대표 항목 이름. 같은 날 결제가 더 있으면 "휴대폰 요금 외 1건". */
export function nextPaymentName(payment: NextPayment): string {
  return payment.others > 0 ? `${payment.representative.name} 외 ${payment.others}건` : payment.representative.name;
}
