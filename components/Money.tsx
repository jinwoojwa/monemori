import { type StyleProp, type TextStyle } from 'react-native';
import { Text } from '@/components/Text';
import { formatMoney, formatMoneyCompact } from '@/lib/format';

export function money(value: number) {
  return formatMoney(value);
}

/**
 * 금액 텍스트. `compact`는 1억 이상을 "1.2억원"으로 줄이고, `fit`은 한 줄을 유지하며
 * 넘치면 글자를 최대 80%까지 줄인다. 카드처럼 폭이 좁은 곳에서 "원"만 줄바꿈되는 것을 막는다.
 */
export function Money({ value, style, compact, fit }: { value: number; style?: StyleProp<TextStyle>; compact?: boolean; fit?: boolean }) {
  const fitProps = fit ? { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.8 } : {};
  return <Text style={style} {...fitProps}>{compact ? formatMoneyCompact(value) : money(value)}</Text>;
}
