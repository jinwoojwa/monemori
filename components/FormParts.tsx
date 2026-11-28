import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type TextInputProps } from 'react-native';
import { CloseIcon } from '@/components/Icons';
import { Text, TextInput } from '@/components/Text';
import { colors, radius } from '@/constants/theme';
import { formatAmountInput } from '@/lib/format';
import { useKeyboardHeight } from '@/lib/useKeyboardHeight';

/** 입력 항목 사이의 간격. 한 묶음인 항목(칩+필드, 제목+알약)은 안쪽 간격을 따로 작게 둔다. */
export const FORM_GAP = 22;

/**
 * 기록·구독 입력 모달이 같이 쓰는 시트 틀: 가운데 정렬 제목과 원형 닫기 버튼, 스크롤되는 입력 영역,
 * 스크롤 밖 하단에 고정된 버튼 영역. iOS에서는 키보드 높이만큼 하단 영역을 띄워 키보드와 겹치지 않게 한다.
 * onDelete가 있으면(수정 모드) 저장 버튼 옆에 삭제 버튼을 보여 준다.
 */
export function FormSheet({
  title,
  onClose,
  submitLabel,
  onSubmit,
  onDelete,
  testID,
  children,
}: {
  title: string;
  onClose: () => void;
  submitLabel: string;
  onSubmit: () => void;
  onDelete?: () => void;
  testID?: string;
  children: ReactNode;
}) {
  const keyboardHeight = useKeyboardHeight();
  return (
    <View style={styles.sheet} testID={testID}>
      <View style={styles.header}>
        {/* 제목을 가운데에 두기 위해 오른쪽 닫기 버튼과 같은 너비의 빈 칸을 왼쪽에 둔다. */}
        <View style={styles.headerSide} />
        <Text style={styles.title}>{title}</Text>
        <View style={[styles.headerSide, styles.headerSideEnd]}>
          <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="닫기" style={styles.closeButton}>
            <CloseIcon color={colors.textMuted} size={16} />
          </Pressable>
        </View>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled" testID="form-scroll">
        {children}
      </ScrollView>

      {/* 저장 버튼은 스크롤 밖 하단에 고정한다. 키보드가 올라오면 그 높이만큼 위로 띄워 겹치지 않게 한다. */}
      <View style={[styles.footer, { marginBottom: keyboardHeight, paddingBottom: keyboardHeight > 0 ? 12 : 28 }]} testID="form-footer">
        {onDelete && (
          <Pressable onPress={onDelete} accessibilityRole="button" style={styles.deleteButton}>
            <Text style={styles.deleteText}>삭제</Text>
          </Pressable>
        )}
        <Pressable onPress={onSubmit} accessibilityRole="button" style={styles.saveButton}>
          <Text style={styles.saveText}>{submitLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** 높이를 고정한 한 줄 입력창. 글자를 입력하기 전(placeholder)과 후에 높이가 미세하게 달라지지 않는다. */
export function FormTextInput(props: TextInputProps) {
  return <TextInput placeholderTextColor={colors.textSubtle} {...props} style={[styles.input, props.style]} />;
}

/** 금액 입력창: 천 단위 쉼표를 자동으로 넣고 오른쪽에 단위 "원"을 붙인다. 단위는 입력값에 포함되지 않는다. */
export function AmountField({ value, onChange, autoFocus, placeholder = '금액을 입력하세요' }: { value: string; onChange: (formatted: string) => void; autoFocus?: boolean; placeholder?: string }) {
  return (
    <View style={[styles.input, styles.amountField]} testID="amount-field">
      <TextInput
        value={value}
        onChangeText={(text) => onChange(formatAmountInput(text))}
        placeholder={placeholder}
        placeholderTextColor={colors.textSubtle}
        keyboardType="numeric"
        autoFocus={autoFocus}
        accessibilityLabel="금액"
        style={styles.amountInput}
      />
      <Text style={styles.currency} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">원</Text>
    </View>
  );
}

/** 누르면 시트가 열리는 한 줄 선택 필드. 왼쪽에 아이콘(선택), 가운데에 값, 오른쪽 끝에 ›가 있다. 아직 고르지 않았으면 muted로 안내 문구를 연하게 보여 준다. */
export function SelectField({ label, leading, children, onPress, testID, muted }: { label: string; leading?: ReactNode; children: ReactNode; onPress: () => void; testID?: string; muted?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={[styles.input, styles.selectField]} testID={testID}>
      {leading}
      <Text style={[styles.selectValue, muted && styles.selectMuted]}>{children}</Text>
      <Text style={styles.selectArrow}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  headerSide: { width: 32 },
  headerSideEnd: { alignItems: 'flex-end' },
  title: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '600', color: colors.text },
  closeButton: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  scroll: { flex: 1 },
  form: { padding: 20, paddingBottom: 28, gap: FORM_GAP },
  input: { height: 48, paddingHorizontal: 12, paddingVertical: 0, fontSize: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 12 },
  amountField: { flexDirection: 'row', alignItems: 'center' },
  amountInput: { flex: 1, height: '100%', paddingVertical: 0, fontSize: 16, color: colors.text },
  currency: { marginLeft: 6, fontSize: 16, color: colors.textMuted },
  selectField: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  selectValue: { flex: 1, fontSize: 16, color: colors.text },
  selectMuted: { color: colors.textSubtle },
  selectArrow: { fontSize: 22, color: colors.textMuted },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.background },
  saveButton: { flex: 1, height: 48, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  saveText: { fontSize: 16, fontWeight: '600', color: colors.onPrimary },
  deleteButton: { paddingHorizontal: 20, height: 48, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  deleteText: { fontSize: 16, color: colors.expense },
});
