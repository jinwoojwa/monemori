import { StyleSheet, View } from 'react-native';
import { colors } from '@/constants/theme';
import type { TransactionType } from '@/types/domain';

/** 수입(세이지)·지출(테라코타)을 작은 점으로만 구분한다. 금액 글자색은 본문색을 쓴다. */
export function TypeDot({ type }: { type: TransactionType }) {
  return <View style={[styles.dot, { backgroundColor: type === 'income' ? colors.income : colors.expense }]} />;
}

const styles = StyleSheet.create({ dot: { width: 8, height: 8, borderRadius: 4 } });
