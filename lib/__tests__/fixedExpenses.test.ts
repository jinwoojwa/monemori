import { fixedExpenseTotal, formatDaysUntil, formatNextPaymentWhen, groupFixedExpenses, nextPayment, nextPaymentName, type NextPayment } from '@/lib/fixedExpenses';
import type { Subscription } from '@/types/domain';

const sub = (overrides: Partial<Subscription>): Subscription => ({
  id: 1,
  name: '항목',
  amount: 1000,
  billingDay: 1,
  category: '구독',
  isActive: true,
  createdAt: '2026-11-01 00:00:00',
  ...overrides,
});

describe('fixedExpenseTotal', () => {
  it('활성 항목의 금액만 합산한다', () => {
    expect(fixedExpenseTotal([sub({ amount: 17000 }), sub({ id: 2, amount: 55000, isActive: false }), sub({ id: 3, amount: 3000 })])).toBe(20000);
    expect(fixedExpenseTotal([])).toBe(0);
  });
});

describe('groupFixedExpenses', () => {
  it('카테고리별로 묶고 기본 카테고리 순서 뒤에 직접 입력한 카테고리를 가나다순으로 둔다', () => {
    const groups = groupFixedExpenses([
      sub({ id: 1, category: '구독' }),
      sub({ id: 2, category: '펫' }),
      sub({ id: 3, category: '통신' }),
      sub({ id: 4, category: '보험·금융' }),
      sub({ id: 5, category: '반려' }),
    ]);

    expect(groups.map((g) => g.category)).toEqual(['통신', '보험·금융', '구독', '반려', '펫']);
  });

  it('묶음 안은 결제일 순(같으면 id 순)이고 합계는 활성 항목만 더한다', () => {
    const [group] = groupFixedExpenses([
      sub({ id: 1, name: 'c', billingDay: 20, amount: 3000 }),
      sub({ id: 2, name: 'a', billingDay: 5, amount: 1000 }),
      sub({ id: 3, name: 'b', billingDay: 5, amount: 2000, isActive: false }),
    ]);

    expect(group.items.map((i) => i.name)).toEqual(['a', 'b', 'c']);
    expect(group.total).toBe(4000);
  });

  it('항목이 없으면 묶음도 없다', () => {
    expect(groupFixedExpenses([])).toEqual([]);
  });

  it('해지된 항목뿐인 묶음도 목록에는 남고 합계는 0이다', () => {
    const groups = groupFixedExpenses([sub({ isActive: false })]);

    expect(groups).toHaveLength(1);
    expect(groups[0].total).toBe(0);
  });
});

describe('nextPayment', () => {
  // 오늘은 2026-11-20(금)
  const today = new Date(2026, 10, 20);

  it('오늘(포함) 이후 가장 가까운 결제일의 항목을 찾는다', () => {
    const next = nextPayment([sub({ id: 1, billingDay: 25 }), sub({ id: 2, billingDay: 22, name: '인터넷' }), sub({ id: 3, billingDay: 5 })], today);

    expect(next).toMatchObject({ daysUntil: 2, others: 0 });
    expect(next?.representative.name).toBe('인터넷');
  });

  it('오늘이 결제일이면 0일 뒤(오늘)다', () => {
    expect(nextPayment([sub({ billingDay: 20 })], today)?.daysUntil).toBe(0);
  });

  it('이번 달 결제일이 모두 지났으면 다음 달 결제일을 센다', () => {
    const next = nextPayment([sub({ id: 1, billingDay: 5 }), sub({ id: 2, billingDay: 10, name: '나중' })], today);

    // 11/20 → 12/5까지 15일
    expect(next).toMatchObject({ daysUntil: 15 });
    expect(next?.representative.id).toBe(1);
  });

  it('연말에는 다음 해 1월로 넘어간다', () => {
    const next = nextPayment([sub({ billingDay: 3 })], new Date(2026, 11, 30));

    // 12/30 → 1/3까지 4일
    expect(next?.daysUntil).toBe(4);
  });

  it('결제일이 그 달에 없으면 말일로 본다 (31일 결제의 2월은 28일)', () => {
    // 2026-02-10 → 31일 결제는 2월 말일(28일)이라 18일 뒤
    expect(nextPayment([sub({ billingDay: 31 })], new Date(2026, 1, 10))?.daysUntil).toBe(18);
    // 윤년 2024-02: 29일
    expect(nextPayment([sub({ billingDay: 31 })], new Date(2024, 1, 10))?.daysUntil).toBe(19);
  });

  it('이번 달 말일 보정 결제가 오늘이면 0일 뒤다 (4월 30일에 31일 결제)', () => {
    expect(nextPayment([sub({ billingDay: 31 })], new Date(2026, 3, 30))?.daysUntil).toBe(0);
  });

  it('같은 날 여럿이면 금액이 가장 큰 항목이 대표이고 나머지는 others로 센다', () => {
    const next = nextPayment(
      [
        sub({ id: 1, name: '작은 것', amount: 1000, billingDay: 25 }),
        sub({ id: 2, name: '큰 것', amount: 55000, billingDay: 25 }),
        sub({ id: 3, name: '중간', amount: 17000, billingDay: 25 }),
        sub({ id: 4, name: '다른 날', amount: 99999, billingDay: 28 }),
      ],
      today,
    );

    expect(next?.daysUntil).toBe(5);
    expect(next?.representative.name).toBe('큰 것');
    expect(next?.others).toBe(2);
  });

  it('금액까지 같으면 먼저 등록한(id가 작은) 항목이 대표다', () => {
    const next = nextPayment([sub({ id: 7, name: '나중', amount: 5000, billingDay: 25 }), sub({ id: 3, name: '먼저', amount: 5000, billingDay: 25 })], today);

    expect(next?.representative.name).toBe('먼저');
  });

  it('해지된 항목은 제외하고, 활성 항목이 없으면 null이다', () => {
    expect(nextPayment([sub({ id: 1, billingDay: 21, isActive: false }), sub({ id: 2, billingDay: 25, name: '사용 중' })], today)?.representative.name).toBe('사용 중');
    expect(nextPayment([sub({ isActive: false })], today)).toBeNull();
    expect(nextPayment([], today)).toBeNull();
  });
});

describe('nextPayment 결제 월 정보', () => {
  it('이번 달 안의 결제는 inNextMonth가 false이고 결제 월·일을 알려 준다', () => {
    const next = nextPayment([sub({ billingDay: 25 })], new Date(2026, 10, 20));

    expect(next).toMatchObject({ dueMonth: 11, dueDay: 25, inNextMonth: false });
  });

  it('이번 달 결제가 모두 지나면 다음 달 결제로 inNextMonth가 true다', () => {
    const next = nextPayment([sub({ billingDay: 5 })], new Date(2026, 10, 28));

    expect(next).toMatchObject({ dueMonth: 12, dueDay: 5, inNextMonth: true, daysUntil: 7 });
  });

  it('12월에는 다음 달이 1월이다', () => {
    expect(nextPayment([sub({ billingDay: 3 })], new Date(2026, 11, 30))).toMatchObject({ dueMonth: 1, dueDay: 3, inNextMonth: true });
  });

  it('다음 달에 없는 날짜(31일)는 그 달 말일로 보정한 일이 나온다', () => {
    // 2026-01-31 이후 → 2월 결제는 28일로 보정
    expect(nextPayment([sub({ billingDay: 31, id: 1 }), sub({ id: 2, billingDay: 31, isActive: false })], new Date(2026, 0, 31))).toMatchObject({ dueMonth: 1, dueDay: 31, inNextMonth: false, daysUntil: 0 });
    expect(nextPayment([sub({ billingDay: 31 })], new Date(2026, 1, 28))).toMatchObject({ dueMonth: 2, dueDay: 28, daysUntil: 0 });
  });
});

describe('formatNextPaymentWhen', () => {
  const payment = (overrides: Partial<NextPayment>): NextPayment => ({
    daysUntil: 3,
    dueMonth: 11,
    dueDay: 25,
    inNextMonth: false,
    representative: sub({}),
    others: 0,
    ...overrides,
  });

  it('이번 달 안이면 오늘·내일·N일 뒤로 표시한다', () => {
    expect(formatNextPaymentWhen(payment({ daysUntil: 0 }))).toBe('오늘');
    expect(formatNextPaymentWhen(payment({ daysUntil: 1 }))).toBe('내일');
    expect(formatNextPaymentWhen(payment({ daysUntil: 5 }))).toBe('5일 뒤');
  });

  it('다음 달로 넘어가면 "12월 5일"처럼 날짜로 표시한다', () => {
    expect(formatNextPaymentWhen(payment({ daysUntil: 7, dueMonth: 12, dueDay: 5, inNextMonth: true }))).toBe('12월 5일');
    expect(formatNextPaymentWhen(payment({ daysUntil: 25, dueMonth: 1, dueDay: 1, inNextMonth: true }))).toBe('1월 1일');
  });

  it('달이 바뀌어도 내일(하루 뒤)은 "내일"로 표시한다', () => {
    // 11월 30일에 다음 날(12/1) 결제
    const next = nextPayment([sub({ billingDay: 1 })], new Date(2026, 10, 30))!;

    expect(next).toMatchObject({ inNextMonth: true, daysUntil: 1 });
    expect(formatNextPaymentWhen(next)).toBe('내일');
  });
});

describe('formatDaysUntil / nextPaymentName', () => {
  it('오늘·내일·N일 뒤로 표시한다', () => {
    expect([0, 1, 2, 15].map(formatDaysUntil)).toEqual(['오늘', '내일', '2일 뒤', '15일 뒤']);
  });

  it('같은 날 결제가 더 있으면 "외 N건"을 붙인다', () => {
    const representative = sub({ name: '휴대폰 요금' });
    expect(nextPaymentName({ daysUntil: 3, dueMonth: 11, dueDay: 23, inNextMonth: false, representative, others: 0 })).toBe('휴대폰 요금');
    expect(nextPaymentName({ daysUntil: 3, dueMonth: 11, dueDay: 23, inNextMonth: false, representative, others: 1 })).toBe('휴대폰 요금 외 1건');
  });
});
