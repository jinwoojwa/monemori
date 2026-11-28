const number = new Intl.NumberFormat('ko-KR');

const EOK = 100_000_000;
const JO = 1_000_000_000_000;

/** 정수 원 단위 금액을 "12,000원"으로. */
export function formatMoney(value: number): string {
  return `${number.format(value)}원`;
}

/**
 * 카드처럼 폭이 좁은 곳용 표기. 1억 미만은 전체 금액을 그대로, 1억 이상은 소수 첫째 자리까지(버림)
 * "1.2억원", 1조 이상은 "1.2조원"으로 줄인다. 음수는 앞에 "-"를 붙인다.
 */
export function formatMoneyCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs < EOK) return formatMoney(value);
  const [unit, label] = abs >= JO ? [JO, '조'] : [EOK, '억'];
  // 부동소수점 오차를 피하려고 정수 나눗셈으로 소수 첫째 자리까지 구한다.
  const tenths = Math.floor(abs / (unit / 10));
  const whole = Math.floor(tenths / 10);
  const decimal = tenths % 10;
  return `${value < 0 ? '-' : ''}${number.format(whole)}${decimal ? `.${decimal}` : ''}${label}원`;
}

const MAX_AMOUNT_DIGITS = 15;

/**
 * 금액 입력창용 포맷. 숫자 이외의 글자는 지우고 맨 앞의 0을 없앤 뒤 천 단위마다 쉼표를 넣는다.
 * "50000" → "50,000", "12abc" → "12", "" → "". 안전한 정수 범위를 넘지 않도록 15자리까지만 받는다.
 */
export function formatAmountInput(text: string): string {
  const digits = text.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, MAX_AMOUNT_DIGITS);
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * 차트 축에 쓰는 짧은 금액. 1만 원 미만은 "5,000원", 1억 미만은 "73만", 1억 이상은 "1.2억"으로 줄인다.
 * 만 단위는 반올림하고, 억 단위는 소수 첫째 자리까지 버림한다.
 */
export function formatAxisAmount(value: number): string {
  const abs = Math.abs(value);
  if (abs < 10_000) return formatMoney(value);
  if (abs < EOK) return `${number.format(Math.round(value / 10_000))}만`;
  return `${Math.floor(value / (EOK / 10)) / 10}억`;
}
