import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, radius } from '@/constants/theme';
import { currentMonth, isFutureMonth, toMonth, yearOf } from '@/lib/month';

const MIN_YEAR = 2000;
const MONTH_NUMBERS = Array.from({ length: 12 }, (_, i) => i + 1);

/**
 * 월 선택 시트. 연도를 화살표로 바꾸고 12개 월 격자에서 고른다. 이번 달 이후(미래)는 고를 수 없다.
 * markedMonths(YYYY-MM)에 있는 달은 기록이 있다는 점으로 표시한다.
 * 선택하면 onSelect(YYYY-MM)을 부른 뒤 닫는다. 시트는 열려 있을 때만 마운트되므로 열 때마다 선택한 월의 연도에서 시작한다.
 */
export function MonthPickerModal({
  visible,
  selected,
  markedMonths = [],
  onSelect,
  onClose,
}: {
  visible: boolean;
  selected: string;
  markedMonths?: readonly string[];
  onSelect: (month: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {visible && <MonthPicker selected={selected} markedMonths={markedMonths} onSelect={onSelect} onClose={onClose} />}
    </Modal>
  );
}

function MonthPicker({
  selected,
  markedMonths,
  onSelect,
  onClose,
}: {
  selected: string;
  markedMonths: readonly string[];
  onSelect: (month: string) => void;
  onClose: () => void;
}) {
  const [year, setYear] = useState(yearOf(selected));
  const thisMonth = currentMonth();
  const maxYear = yearOf(thisMonth);
  const marked = new Set(markedMonths);

  function choose(month: string) {
    onSelect(month);
    onClose();
  }

  return (
    <View style={styles.root} testID="month-picker">
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="월 선택 닫기" />
      <View style={styles.panel}>
        <View style={styles.yearRow}>
          <Pressable onPress={() => setYear(year - 1)} disabled={year <= MIN_YEAR} hitSlop={12} accessibilityLabel="이전 연도">
            <Text style={[styles.arrow, year <= MIN_YEAR && styles.arrowDisabled]}>‹</Text>
          </Pressable>
          <Text style={styles.year}>{year}년</Text>
          <Pressable onPress={() => setYear(year + 1)} disabled={year >= maxYear} hitSlop={12} accessibilityLabel="다음 연도">
            <Text style={[styles.arrow, year >= maxYear && styles.arrowDisabled]}>›</Text>
          </Pressable>
        </View>

        <View style={styles.grid}>
          {MONTH_NUMBERS.map((n) => {
            const month = toMonth(year, n);
            const disabled = isFutureMonth(month);
            const isSelected = month === selected;
            return (
              <Pressable
                key={month}
                onPress={() => choose(month)}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityLabel={`${year}년 ${n}월`}
                accessibilityState={{ selected: isSelected, disabled }}
                style={[styles.cell, isSelected && styles.cellSelected, disabled && styles.cellDisabled]}
              >
                <Text style={[styles.cellText, isSelected && styles.cellTextSelected]}>{n}월</Text>
                {marked.has(month) && <View testID={`month-dot-${month}`} style={[styles.dot, isSelected && styles.dotSelected]} />}
              </Pressable>
            );
          })}
        </View>

        <Pressable onPress={() => choose(thisMonth)} style={styles.thisMonth} accessibilityRole="button">
          <Text style={styles.thisMonthText}>이번 달</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(43, 39, 36, 0.4)' },
  panel: { backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36, gap: 16 },
  yearRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  year: { fontSize: 20, fontWeight: '600', color: colors.text },
  arrow: { fontSize: 30, paddingHorizontal: 8, color: colors.primary },
  arrowDisabled: { color: colors.borderStrong },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: '31.5%', height: 52, borderRadius: radius.card / 1.5, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  cellSelected: { backgroundColor: colors.primary },
  cellDisabled: { opacity: 0.35 },
  cellText: { fontSize: 16, color: colors.textStrong },
  cellTextSelected: { color: colors.onPrimary, fontWeight: '600' },
  dot: { position: 'absolute', bottom: 7, width: 5, height: 5, borderRadius: 3, backgroundColor: colors.primary },
  dotSelected: { backgroundColor: colors.onPrimary },
  thisMonth: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  thisMonthText: { color: colors.primary, fontWeight: '600' },
});
