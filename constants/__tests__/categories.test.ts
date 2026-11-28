import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { categoryIconKey, defaultCategories, EXPENSE_CATEGORIES, INCOME_CATEGORIES, orderCategories } from '@/constants/categories';
import { CATEGORY_ICON_XML } from '@/constants/categoryIconXml';
import { NAV_ICON_XML } from '@/constants/navIconXml';

describe('기본 카테고리', () => {
  it('지출 13개(12 + 기타), 수입 6개(5 + 기타)이고 유형 안에서 이름이 겹치지 않는다', () => {
    expect(EXPENSE_CATEGORIES).toHaveLength(13);
    expect(INCOME_CATEGORIES).toHaveLength(6);
    for (const list of [EXPENSE_CATEGORIES, INCOME_CATEGORIES]) {
      expect(new Set(list.map((c) => c.name)).size).toBe(list.length);
    }
  });

  it('모든 카테고리의 아이콘 키가 실제 아이콘에 있고, 모든 아이콘이 쓰인다', () => {
    const used = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map((c) => c.icon);
    for (const key of used) expect(CATEGORY_ICON_XML).toHaveProperty(key);
    expect(new Set(used)).toEqual(new Set(Object.keys(CATEGORY_ICON_XML)));
  });

  it('구독 탭의 기본 카테고리 "구독"이 지출 목록에 있다', () => {
    expect(EXPENSE_CATEGORIES.map((c) => c.name)).toContain('구독');
  });

  it('유형별 목록을 돌려준다', () => {
    expect(defaultCategories('expense')).toBe(EXPENSE_CATEGORIES);
    expect(defaultCategories('income')).toBe(INCOME_CATEGORIES);
  });
});

describe('categoryIconKey', () => {
  it('이름으로 아이콘 키를 찾고, 목록에 없으면 undefined(이니셜 배지 대상)다', () => {
    expect(categoryIconKey('식비')).toBe('expense_food');
    expect(categoryIconKey('급여')).toBe('income_salary');
    expect(categoryIconKey('여행')).toBeUndefined();
  });

  it('유형을 주면 그 유형의 목록에서만 찾는다', () => {
    expect(categoryIconKey('식비', 'income')).toBeUndefined();
    expect(categoryIconKey('급여', 'expense')).toBeUndefined();
    expect(categoryIconKey('기타', 'income')).toBe('other');
    expect(categoryIconKey('기타', 'expense')).toBe('other');
  });
});

describe('생성된 아이콘 파일', () => {
  it('assets/category-icons의 SVG와 constants/categoryIconXml.ts가 일치한다 (npm run build:icons)', () => {
    const dir = join(__dirname, '..', '..', 'assets', 'category-icons');
    const files = readdirSync(dir).filter((f) => f.endsWith('.svg')).sort();
    expect(files.map((f) => f.replace(/\.svg$/, ''))).toEqual(Object.keys(CATEGORY_ICON_XML).sort());
    for (const file of files) {
      const xml = readFileSync(join(dir, file), 'utf8').trim().replace(/\r?\n\s*/g, '');
      expect(CATEGORY_ICON_XML[file.replace(/\.svg$/, '') as keyof typeof CATEGORY_ICON_XML]).toBe(xml);
    }
  });
});

describe('생성된 탭 아이콘 파일', () => {
  it('assets/nav-icons의 SVG와 constants/navIconXml.ts가 일치한다 (선 색은 currentColor로 치환)', () => {
    const dir = join(__dirname, '..', '..', 'assets', 'nav-icons');
    const files = readdirSync(dir).filter((f) => f.endsWith('.svg')).sort();
    expect(files.map((f) => f.replace(/\.svg$/, ''))).toEqual(Object.keys(NAV_ICON_XML).sort());
    for (const file of files) {
      const xml = readFileSync(join(dir, file), 'utf8').trim().replace(/\r?\n\s*/g, '').replaceAll('stroke="#5B4636"', 'stroke="currentColor"');
      expect(NAV_ICON_XML[file.replace(/\.svg$/, '') as keyof typeof NAV_ICON_XML]).toBe(xml);
    }
  });
});

describe('orderCategories', () => {
  it('기본 카테고리는 기본 목록 순서로 앞에, 직접 입력한 카테고리는 가나다순으로 뒤에 둔다', () => {
    expect(orderCategories(['펫', '교통', '반려', '식비'], 'expense')).toEqual(['식비', '교통', '반려', '펫']);
  });

  it('유형을 주지 않으면 지출 목록 다음 수입 목록 순서이고 같은 이름(기타)은 한 번만 나온다', () => {
    expect(orderCategories(['용돈', '기타', '급여', '식비'])).toEqual(['식비', '기타', '급여', '용돈']);
  });

  it('유형 목록에 없는 기본 이름(지출에 쓴 급여)은 직접 입력한 것으로 보고 뒤에 둔다', () => {
    expect(orderCategories(['급여', '식비'], 'expense')).toEqual(['식비', '급여']);
  });

  it('비어 있으면 빈 목록이다', () => {
    expect(orderCategories([])).toEqual([]);
  });
});
