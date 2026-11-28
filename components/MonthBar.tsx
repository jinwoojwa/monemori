import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MonthPickerModal } from '@/components/MonthPickerModal';
import { Text } from '@/components/Text';
import { colors } from '@/constants/theme';
import { formatMonthLabel, isFutureMonth, shiftMonth } from '@/lib/month';

/**
 * `‹ 2026년 11월 ›` 월 이동 바. 화살표로 한 달씩 이동하고(이번 달 이후로는 못 감),
 * 가운데 제목을 누르면 월 선택 시트가 열린다. markedMonths는 시트에서 기록이 있는 달을 점으로 표시한다.
 */
export function MonthBar({ month, onChange, markedMonths }: { month: string; onChange: (month: string) => void; markedMonths?: readonly string[] }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const canGoNext = !isFutureMonth(shiftMonth(month, 1));

  return (
    <>
      <View style={styles.row}>
        <Pressable onPress={() => onChange(shiftMonth(month, -1))} hitSlop={12} accessibilityLabel="이전 달">
          <Text style={styles.arrow}>‹</Text>
        </Pressable>
        <Pressable onPress={() => setPickerOpen(true)} style={styles.titleButton} accessibilityRole="button" accessibilityLabel="월 선택 열기">
          <Text style={styles.title}>{formatMonthLabel(month)}</Text>
        </Pressable>
        <Pressable onPress={() => onChange(shiftMonth(month, 1))} disabled={!canGoNext} hitSlop={12} accessibilityLabel="다음 달">
          <Text style={[styles.arrow, !canGoNext && styles.arrowDisabled]}>›</Text>
        </Pressable>
      </View>
      <MonthPickerModal visible={pickerOpen} selected={month} markedMonths={markedMonths} onSelect={onChange} onClose={() => setPickerOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { fontSize: 30, paddingHorizontal: 4, color: colors.primary },
  arrowDisabled: { color: colors.borderStrong },
  // 눌러서 월을 고를 수 있다는 단서로 제목 아래에 은은한 선을 둔다. (내역·리포트와 같은 모양)
  titleButton: { flexDirection: 'row', alignItems: 'center', paddingBottom: 3, borderBottomWidth: 1, borderBottomColor: colors.borderStrong },
  title: { fontSize: 20, fontWeight: '600', color: colors.text },
});
