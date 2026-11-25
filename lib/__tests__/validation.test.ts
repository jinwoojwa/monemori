import {
  formatLocalDate,
  isValidDate,
  isValidMonth,
  parseAmount,
  validateBudget,
  validateSubscriptionInput,
  validateTransactionInput,
} from '@/lib/validation';

describe('parseAmount', () => {
  it.each([
    ['5000', 5000],
    ['12,000', 12000],
    [' 3 000 ', 3000],
  ])('%s → %d', (text, expected) => {
    expect(parseAmount(text)).toBe(expected);
  });

  it.each(['', '0', '-100', '1.5', 'abc', '10원', '9'.repeat(20)])('"%s"는 null', (text) => {
    expect(parseAmount(text)).toBeNull();
  });
});

describe('isValidDate', () => {
  it('실제 존재하는 날짜만 허용한다', () => {
    expect(isValidDate('2026-11-17')).toBe(true);
    expect(isValidDate('2024-02-29')).toBe(true);
    expect(isValidDate('2026-02-29')).toBe(false);
    expect(isValidDate('2026-13-01')).toBe(false);
    expect(isValidDate('2026-11-31')).toBe(false);
    expect(isValidDate('2026-1-5')).toBe(false);
    expect(isValidDate('')).toBe(false);
  });
});

describe('isValidMonth', () => {
  it('YYYY-MM 형식만 허용한다', () => {
    expect(isValidMonth('2026-11')).toBe(true);
    expect(isValidMonth('2026-00')).toBe(false);
    expect(isValidMonth('2026-13')).toBe(false);
    expect(isValidMonth('2026-1')).toBe(false);
  });
});

describe('validateTransactionInput', () => {
  const valid = { amount: 1000, type: 'expense', category: '식비', occurredAt: '2026-11-17' } as const;

  it('유효하면 null', () => {
    expect(validateTransactionInput(valid)).toBeNull();
  });

  it('각 필드 오류에 메시지를 돌려준다', () => {
    expect(validateTransactionInput({ ...valid, amount: 0 })).toContain('금액');
    expect(validateTransactionInput({ ...valid, amount: 1.5 })).toContain('금액');
    expect(validateTransactionInput({ ...valid, category: '  ' })).toContain('카테고리');
    expect(validateTransactionInput({ ...valid, occurredAt: '2026-02-30' })).toContain('날짜');
    expect(validateTransactionInput({ ...valid, type: 'etc' as never })).toContain('수입 또는 지출');
  });
});

describe('validateSubscriptionInput', () => {
  const valid = { name: '넷플릭스', amount: 17000, billingDay: 5 };

  it('유효하면 null', () => {
    expect(validateSubscriptionInput(valid)).toBeNull();
    expect(validateSubscriptionInput({ ...valid, billingDay: 31 })).toBeNull();
  });

  it('각 필드 오류에 메시지를 돌려준다', () => {
    expect(validateSubscriptionInput({ ...valid, name: '  ' })).toContain('이름');
    expect(validateSubscriptionInput({ ...valid, amount: 0 })).toContain('금액');
    expect(validateSubscriptionInput({ ...valid, amount: 1.5 })).toContain('금액');
    expect(validateSubscriptionInput({ ...valid, billingDay: 0 })).toContain('결제일');
    expect(validateSubscriptionInput({ ...valid, billingDay: 32 })).toContain('결제일');
    expect(validateSubscriptionInput({ ...valid, billingDay: 1.5 })).toContain('결제일');
  });
});

describe('formatLocalDate', () => {
  it('로컬 날짜를 YYYY-MM-DD로 만든다', () => {
    expect(formatLocalDate(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
    expect(formatLocalDate(new Date(2026, 10, 17, 23, 59))).toBe('2026-11-17');
  });
});

describe('validateBudget', () => {
  it('양의 정수는 통과시킨다', () => {
    expect(validateBudget(1)).toBeNull();
    expect(validateBudget(500000)).toBeNull();
  });

  it('0, 음수, 소수, NaN은 거부한다', () => {
    for (const value of [0, -1, 1.5, Number.NaN, Infinity]) {
      expect(validateBudget(value)).toContain('예산');
    }
  });
});
