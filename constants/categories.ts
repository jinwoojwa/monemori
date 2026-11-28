import type { CategoryIconKey } from '@/constants/categoryIconXml';
import type { TransactionType } from '@/types/domain';

export type DefaultCategory = { name: string; icon: CategoryIconKey };

/** 기본 지출 카테고리(13개 + 기타). 고정지출 탭의 기본 카테고리 '구독'과 보험료 등을 담는 '보험·금융'을 포함한다. */
export const EXPENSE_CATEGORIES: readonly DefaultCategory[] = [
  { name: '식비', icon: 'expense_food' },
  { name: '카페·간식', icon: 'expense_cafe' },
  { name: '교통', icon: 'expense_transport' },
  { name: '주거·공과금', icon: 'expense_housing' },
  { name: '통신', icon: 'expense_telecom' },
  { name: '쇼핑', icon: 'expense_shopping' },
  { name: '생활용품', icon: 'expense_household' },
  { name: '건강·의료', icon: 'expense_health' },
  { name: '보험·금융', icon: 'expense_insurance' },
  { name: '문화·여가', icon: 'expense_culture' },
  { name: '교육', icon: 'expense_education' },
  { name: '경조사·선물', icon: 'expense_gift' },
  { name: '구독', icon: 'expense_subscription' },
  { name: '기타', icon: 'other' },
];

/** 기본 수입 카테고리(5개 + 기타). */
export const INCOME_CATEGORIES: readonly DefaultCategory[] = [
  { name: '급여', icon: 'income_salary' },
  { name: '부수입', icon: 'income_side' },
  { name: '용돈', icon: 'income_allowance' },
  { name: '금융수익', icon: 'income_finance' },
  { name: '환급·정산', icon: 'income_refund' },
  { name: '기타', icon: 'other' },
];

export function defaultCategories(type: TransactionType): readonly DefaultCategory[] {
  return type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

/**
 * 이름으로 기본 카테고리의 아이콘 키를 찾는다. 기본 목록에 없으면(직접 입력한 카테고리 등) undefined.
 * type을 알면 해당 유형의 목록에서만 찾는다. '기타'는 두 유형이 같은 아이콘을 쓴다.
 */
export function categoryIconKey(name: string, type?: TransactionType): CategoryIconKey | undefined {
  const lists = type ? [defaultCategories(type)] : [EXPENSE_CATEGORIES, INCOME_CATEGORIES];
  for (const list of lists) {
    const found = list.find((c) => c.name === name);
    if (found) return found.icon;
  }
  return undefined;
}

/**
 * 필터 칩 등에 보여줄 카테고리 이름 순서. 기본 카테고리는 기본 목록 순서로 앞에 두고,
 * 직접 입력한 카테고리는 그 뒤에 가나다순으로 둔다. type을 주면 그 유형의 기본 목록을 기준으로 하고,
 * 주지 않으면 지출 목록 다음 수입 목록 순서다. 같은 이름(기타)은 한 번만 나온다.
 */
export function orderCategories(names: readonly string[], type?: TransactionType): string[] {
  const used = new Set(names);
  const defaults = [...new Set((type ? defaultCategories(type) : [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]).map((c) => c.name))];
  const known = new Set(defaults);
  const custom = [...used].filter((name) => !known.has(name)).sort((a, b) => a.localeCompare(b, 'ko'));
  return [...defaults.filter((name) => used.has(name)), ...custom];
}
