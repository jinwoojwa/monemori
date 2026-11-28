import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, radius } from '@/constants/theme';
import { daysInMonth, firstWeekdayOf, toDateString, todayString, WEEKDAY_LABELS } from '@/lib/date';

const MIN_YEAR = 2000;
const CELL_HEIGHT = 44;
// 달력은 한 달이 4~6줄이다(2월은 4줄, 31일인 달이 금·토에 시작하면 6줄). 월을 넘길 때 시트 높이가 변하지 않도록 가장 긴 6줄 높이로 고정한다.
const GRID_ROWS = 6;

/**
 * 날짜 선택 달력 시트. `‹ 2026년 11월 ›`로 월을 넘기고 일 격자에서 하루를 고른다.
 * 선택한 날은 모카 원, 오늘은 굵은 모카 글자로 표시한다. 오늘 이후(미래) 날짜는 고를 수 없고 달도 이번 달까지만 넘길 수 있다.
 * 날짜를 누르면 onSelect(YYYY-MM-DD)를 부른 뒤 닫는다. 시트는 열려 있을 때만 마운트되므로
 * 열 때마다 선택한 날짜의 달에서 시작한다. today는 테스트에서 고정하기 위한 값이다.
 */
export function DatePickerModal({
  visible,
  selected,
  today = todayString(),
  onSelect,
  onClose,
}: {
  visible: boolean;
  selected: string;
  today?: string;
  onSelect: (date: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {visible && <Calendar selected={selected} today={today} onSelect={onSelect} onClose={onClose} />}
    </Modal>
  );
}

function Calendar({ selected, today, onSelect, onClose }: { selected: string; today: string; onSelect: (date: string) => void; onClose: () => void }) {
  const [initialYear, initialMonth] = selected.split('-').map(Number);
  const [view, setView] = useState({ year: initialYear, month: initialMonth });
  const todayYear = Number(today.slice(0, 4));
  const todayMonth = Number(today.slice(5, 7));

  function shift(delta: number) {
    setView(({ year, month }) => {
      const index = year * 12 + (month - 1) + delta;
      return { year: Math.floor(index / 12), month: (index % 12) + 1 };
    });
  }

  const blanks = firstWeekdayOf(view.year, view.month);
  const days = Array.from({ length: daysInMonth(view.year, view.month) }, (_, i) => i + 1);
  const canGoPrev = view.year > MIN_YEAR || view.month > 1;
  const canGoNext = view.year < todayYear || (view.year === todayYear && view.month < todayMonth);

  function choose(date: string) {
    onSelect(date);
    onClose();
  }

  return (
    <View style={styles.root} testID="date-picker">
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="날짜 선택 닫기" />
      <View style={styles.panel}>
        <View style={styles.monthRow}>
          <Pressable onPress={() => shift(-1)} disabled={!canGoPrev} hitSlop={12} accessibilityLabel="이전 달">
            <Text style={[styles.arrow, !canGoPrev && styles.arrowDisabled]}>‹</Text>
          </Pressable>
          <Text style={styles.monthTitle}>{view.year}년 {view.month}월</Text>
          <Pressable onPress={() => shift(1)} disabled={!canGoNext} hitSlop={12} accessibilityLabel="다음 달">
            <Text style={[styles.arrow, !canGoNext && styles.arrowDisabled]}>›</Text>
          </Pressable>
        </View>

        <View style={styles.weekRow}>
          {WEEKDAY_LABELS.map((label) => (
            <Text key={label} style={styles.weekday}>{label}</Text>
          ))}
        </View>

        <View style={styles.grid} testID="date-grid">
          {Array.from({ length: blanks }, (_, i) => (
            <View key={`blank-${i}`} style={styles.cell} />
          ))}
          {days.map((day) => {
            const date = toDateString(view.year, view.month, day);
            const isSelected = date === selected;
            const isToday = date === today;
            const isFuture = date > today;
            return (
              <Pressable
                key={date}
                onPress={() => choose(date)}
                accessibilityRole="button"
                accessibilityLabel={`${view.year}년 ${view.month}월 ${day}일`}
                accessibilityState={{ selected: isSelected, disabled: isFuture }}
                disabled={isFuture}
                style={styles.cell}
              >
                <View style={[styles.day, isSelected && styles.daySelected]}>
                  <Text style={[styles.dayText, isToday && styles.dayTextToday, isSelected && styles.dayTextSelected, isFuture && styles.dayTextDisabled]}>{day}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <Pressable onPress={() => choose(today)} style={styles.todayButton} accessibilityRole="button">
          <Text style={styles.todayButtonText}>오늘</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(43, 39, 36, 0.4)' },
  panel: { backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36, gap: 12 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthTitle: { fontSize: 20, fontWeight: '600', color: colors.text },
  arrow: { fontSize: 30, paddingHorizontal: 8, color: colors.primary },
  arrowDisabled: { color: colors.borderStrong },
  weekRow: { flexDirection: 'row' },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', fontSize: 13, color: colors.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start', minHeight: GRID_ROWS * CELL_HEIGHT },
  cell: { width: `${100 / 7}%`, height: CELL_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  daySelected: { backgroundColor: colors.primary },
  dayText: { fontSize: 16, color: colors.text },
  dayTextToday: { fontWeight: '700', color: colors.primary },
  dayTextDisabled: { color: colors.borderStrong },
  dayTextSelected: { color: colors.onPrimary, fontWeight: '700' },
  todayButton: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  todayButtonText: { color: colors.primary, fontWeight: '600' },
});
