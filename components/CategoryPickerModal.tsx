import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { CategoryIcon } from '@/components/CategoryIcon';
import { colors, radius } from '@/constants/theme';
import type { TransactionType } from '@/types/domain';

/**
 * 카테고리 선택 시트. 하나만 고르며, 3열 격자에 아이콘과 이름을 보여 준다.
 * 선택한 항목은 흰 배경 + 모카 테두리로 표시한다(아이콘 선이 모카색이라 모카로 채우지 않는다).
 * 항목을 누르면 onSelect(이름)을 부른 뒤 닫는다.
 */
export function CategoryPickerModal({
  visible,
  type,
  options,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  type: TransactionType;
  options: readonly string[];
  selected: string;
  onSelect: (name: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {visible && (
        <View style={styles.root} testID="category-picker">
          <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="카테고리 선택 닫기" />
          <View style={styles.panel}>
            <Text style={styles.title}>카테고리</Text>
            <ScrollView style={styles.scroll} contentContainerStyle={styles.grid}>
              {options.map((name) => {
                const isSelected = name === selected;
                return (
                  <Pressable
                    key={name}
                    onPress={() => {
                      onSelect(name);
                      onClose();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${name} 카테고리 선택`}
                    accessibilityState={{ selected: isSelected }}
                    style={[styles.tile, isSelected && styles.tileSelected]}
                  >
                    <CategoryIcon name={name} type={type} size={32} />
                    <Text style={[styles.tileText, isSelected && styles.tileTextSelected]} numberOfLines={1}>{name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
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
  scroll: { maxHeight: 420 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // 선택 시 테두리 두께가 달라지면 크기가 변하므로 평소에도 투명 테두리를 둔다.
  tile: { width: '31.5%', height: 84, borderRadius: radius.card / 1.5, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center', gap: 6 },
  tileSelected: { backgroundColor: colors.surface, borderColor: colors.primary },
  tileText: { fontSize: 14, color: colors.textStrong },
  tileTextSelected: { color: colors.primary, fontWeight: '600' },
});
