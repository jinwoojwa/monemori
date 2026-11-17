import { Text, type StyleProp, type TextStyle } from 'react-native';

export function money(value: number) {
  return `${new Intl.NumberFormat('ko-KR').format(value)}원`;
}

export function Money({ value, style }: { value: number; style?: StyleProp<TextStyle> }) {
  return <Text style={style}>{money(value)}</Text>;
}
