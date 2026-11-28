import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors } from '@/constants/theme';

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

/**
 * 매월 결제일(1~31일) 선택 시트. 7열 격자에서 하루를 고른다. 선택한 날은 모카 원으로 표시한다.
 * 날짜를 누르면 onSelect(일)을 부른 뒤 닫고, 배경을 누르면 선택 없이 닫는다.
 */
export function DayPickerModal({
  visible,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  selected: number | null;
  onSelect: (day: number) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {visible && (
        <View style={styles.root} testID="day-picker">
          <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="결제일 선택 닫기" />
          <View style={styles.panel}>
            <Text style={styles.title}>매월 결제일</Text>
            <View style={styles.grid}>
              {DAYS.map((day) => {
                const isSelected = day === selected;
                return (
                  <Pressable
                    key={day}
                    onPress={() => {
                      onSelect(day);
                      onClose();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`매월 ${day}일`}
                    accessibilityState={{ selected: isSelected }}
                    style={styles.cell}
                  >
                    <View style={[styles.day, isSelected && styles.daySelected]}>
                      <Text style={[styles.dayText, isSelected && styles.dayTextSelected]}>{day}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(43, 39, 36, 0.4)' },
  panel: { backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36, gap: 16 },
  title: { fontSize: 18, fontWeight: '600', color: colors.text, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 48, alignItems: 'center', justifyContent: 'center' },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  daySelected: { backgroundColor: colors.primary },
  dayText: { fontSize: 16, color: colors.text },
  dayTextSelected: { color: colors.onPrimary, fontWeight: '700' },
});
