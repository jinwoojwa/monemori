import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/components/Text';
import { CategoryIcon } from '@/components/CategoryIcon';
import { CategoryPickerModal } from '@/components/CategoryPickerModal';
import { DatePickerModal } from '@/components/DatePickerModal';
import { CloseIcon, SatisfactionIcon } from '@/components/Icons';
import { defaultCategories } from '@/constants/categories';
import { colors, radius } from '@/constants/theme';
import { daysAgoString, formatDateLabel, todayString } from '@/lib/date';
import { formatAmountInput } from '@/lib/format';
import { SATISFACTIONS, SATISFACTION_LABELS } from '@/lib/satisfaction';
import { addTransaction, deleteTransaction, updateTransaction } from '@/lib/repositories';
import { useKeyboardHeight } from '@/lib/useKeyboardHeight';
import { parseAmount, validateTransactionInput } from '@/lib/validation';
import type { Satisfaction, Transaction, TransactionType } from '@/types/domain';

const DEFAULT_CATEGORY = '식비';
const FORM_GAP = 22;

const TYPE_OPTIONS: { value: TransactionType; label: string }[] = [
  { value: 'expense', label: '지출' },
  { value: 'income', label: '수입' },
];

/**
 * 고를 수 있는 카테고리: 해당 유형의 기본 카테고리. 사용자가 새 카테고리를 입력할 수는 없지만,
 * 이미 직접 입력돼 있던(가져오기 등) 내역을 수정할 때는 그 카테고리를 칩으로 함께 보여줘 값이 사라지지 않게 한다.
 */
function categoryOptions(type: TransactionType, editing: Transaction | null): string[] {
  const names = defaultCategories(type).map((c) => c.name);
  if (editing && editing.type === type && !names.includes(editing.category)) names.push(editing.category);
  return names;
}

/** 삭제 확인 Alert를 띄우고, 확인하면 내역을 지운 뒤 onDeleted를 부른다. */
export function confirmDeleteTransaction(item: Transaction, onDeleted: () => void) {
  Alert.alert('내역 삭제', `${item.category} ${item.amount.toLocaleString('ko-KR')}원을 삭제할까요?`, [
    { text: '취소', style: 'cancel' },
    {
      text: '삭제',
      style: 'destructive',
      onPress: async () => {
        await deleteTransaction(item.id);
        onDeleted();
      },
    },
  ]);
}

/**
 * 내역 추가·수정 모달. editing이 있으면 수정 모드(값이 채워지고 삭제 버튼이 보인다).
 * 저장하거나 삭제하면 onChanged를 부른 뒤 닫는다. 폼은 열려 있을 때만 마운트되므로
 * 열릴 때마다 추가는 빈 폼으로, 수정은 해당 내역 값으로 시작한다.
 */
export function TransactionFormModal({
  visible,
  editing,
  onClose,
  onChanged,
}: {
  visible: boolean;
  editing: Transaction | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible && <TransactionForm key={editing?.id ?? 'new'} editing={editing} onClose={onClose} onChanged={onChanged} />}
    </Modal>
  );
}

function TransactionForm({ editing, onClose, onChanged }: { editing: Transaction | null; onClose: () => void; onChanged: () => void }) {
  const [type, setType] = useState<TransactionType>(editing?.type ?? 'expense');
  const [amount, setAmount] = useState(editing ? formatAmountInput(String(editing.amount)) : '');
  const [category, setCategory] = useState(editing?.category ?? DEFAULT_CATEGORY);
  const [date, setDate] = useState(editing?.occurredAt ?? todayString());
  const [memo, setMemo] = useState(editing?.memo ?? '');
  // 지출 만족도: 기본은 미선택이고, 같은 알약을 다시 누르면 해제된다. 수입에는 없다.
  const [satisfaction, setSatisfaction] = useState<Satisfaction | null>(editing?.satisfaction ?? null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const keyboardHeight = useKeyboardHeight();
  // 빠른 선택 칩: 대부분의 기록은 오늘·어제·그제라 한 번에 고르게 한다.
  const quickDates = [
    { label: '오늘', date: todayString() },
    { label: '어제', date: daysAgoString(1) },
    { label: '그제', date: daysAgoString(2) },
  ];

  function selectType(next: TransactionType) {
    setType(next);
    if (next === 'income') setSatisfaction(null);
    // 이전 유형의 카테고리가 남지 않도록, 새 유형에 없는 카테고리면 첫 기본 카테고리로 바꾼다.
    const options = categoryOptions(next, editing);
    if (!options.includes(category)) setCategory(options[0]);
  }

  async function save() {
    const input = { amount: parseAmount(amount) ?? 0, type, category, memo, occurredAt: date, satisfaction: type === 'expense' ? satisfaction : null };
    const error = validateTransactionInput(input);
    if (error) {
      Alert.alert('입력을 확인해 주세요', error);
      return;
    }
    // 미래 날짜는 입력할 수 없다. (달력과 빠른 칩은 오늘까지만 고르게 하지만, 이미 미래 날짜인 내역을 수정할 때를 막는다.)
    if (date > todayString()) {
      Alert.alert('입력을 확인해 주세요', '미래 날짜는 입력할 수 없습니다. 오늘 이전 날짜를 선택해 주세요.');
      return;
    }
    try {
      if (editing) await updateTransaction(editing.id, input);
      else await addTransaction(input);
    } catch (e) {
      Alert.alert('저장하지 못했습니다', e instanceof Error ? e.message : '알 수 없는 오류');
      return;
    }
    onChanged();
    onClose();
  }

  return (
      <View style={styles.sheet} testID="transaction-form">
        <View style={styles.header}>
          {/* 제목을 가운데에 두기 위해 오른쪽 닫기 버튼과 같은 너비의 빈 칸을 왼쪽에 둔다. */}
          <View style={styles.headerSide} />
          <Text style={styles.title}>{editing ? '기록 수정' : '기록하기'}</Text>
          <View style={[styles.headerSide, styles.headerSideEnd]}>
            <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="닫기" style={styles.closeButton}>
              <CloseIcon color={colors.textMuted} size={16} />
            </Pressable>
          </View>
        </View>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled" testID="form-scroll">
          <View style={styles.typeRow}>
            {TYPE_OPTIONS.map((option) => (
              <Pressable
                key={option.value}
                onPress={() => selectType(option.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: type === option.value }}
                style={[styles.typePill, type === option.value && styles.typePillActive]}
              >
                <Text style={[styles.typePillText, type === option.value && styles.typePillTextActive]}>{option.label}</Text>
              </Pressable>
            ))}
          </View>
          {/* 원화 기준이라 입력창 오른쪽에 단위 "원"을 붙인다. 단위는 입력값에 포함되지 않는다. */}
          <View style={[styles.input, styles.amountField]} testID="amount-field">
            <TextInput
              value={amount}
              onChangeText={(text) => setAmount(formatAmountInput(text))}
              placeholder="금액을 입력하세요"
              placeholderTextColor={colors.textSubtle}
              keyboardType="numeric"
              autoFocus={!editing}
              accessibilityLabel="금액"
              style={styles.amountInput}
            />
            <Text style={styles.currency} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">원</Text>
          </View>
          {/* 카테고리는 한 줄 필드로 보여 주고, 누르면 시트에서 고른다. */}
          <Pressable
            onPress={() => setPickerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`카테고리 선택 열기, 현재 ${category}`}
            style={[styles.input, styles.categoryField]}
            testID="category-field"
          >
            <CategoryIcon name={category} type={type} size={24} />
            <Text style={styles.categoryName}>{category}</Text>
            <Text style={styles.categoryArrow}>›</Text>
          </Pressable>
          <CategoryPickerModal
            visible={pickerOpen}
            type={type}
            options={categoryOptions(type, editing)}
            selected={category}
            onSelect={setCategory}
            onClose={() => setPickerOpen(false)}
          />
          {/* 날짜: 오늘·어제·그제 빠른 선택 칩과, 누르면 달력 시트가 열리는 한 줄 필드(요일 표시). 칩과 필드는 한 묶음이라 서로 가깝게 둔다. */}
          <View style={styles.dateBlock}>
          <View style={styles.quickRow}>
            {quickDates.map((q) => (
              <Pressable
                key={q.label}
                onPress={() => setDate(q.date)}
                accessibilityRole="button"
                accessibilityLabel={`${q.label}로 날짜 선택`}
                accessibilityState={{ selected: date === q.date }}
                style={[styles.quickChip, date === q.date && styles.quickChipActive]}
              >
                <Text style={[styles.quickChipText, date === q.date && styles.quickChipTextActive]}>{q.label}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            onPress={() => setDateOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`날짜 선택 열기, 현재 ${formatDateLabel(date)}`}
            style={[styles.input, styles.dateField]}
            testID="date-field"
          >
            <Text style={styles.dateText}>{formatDateLabel(date)}</Text>
            <Text style={styles.categoryArrow}>›</Text>
          </Pressable>
          <DatePickerModal visible={dateOpen} selected={date} onSelect={setDate} onClose={() => setDateOpen(false)} />
          </View>
          {type === 'expense' && (
            <View style={styles.satisfactionBlock} testID="satisfaction-section">
              <Text style={styles.satisfactionLabel}>이 지출, 어땠나요?</Text>
              <View style={styles.satisfactionRow}>
                {SATISFACTIONS.map((value) => {
                  const selected = satisfaction === value;
                  return (
                    <Pressable
                      key={value}
                      onPress={() => setSatisfaction(selected ? null : value)}
                      accessibilityRole="button"
                      accessibilityLabel={`만족도 ${SATISFACTION_LABELS[value]} 선택`}
                      accessibilityState={{ selected }}
                      style={[styles.satisfactionPill, selected && styles.satisfactionPillActive]}
                    >
                      <SatisfactionIcon value={value} color={selected ? colors.onPrimary : colors.textStrong} size={18} />
                      <Text style={[styles.satisfactionText, selected && styles.satisfactionTextActive]}>{SATISFACTION_LABELS[value]}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
          <TextInput value={memo} onChangeText={setMemo} placeholder="메모 (선택)" placeholderTextColor={colors.textSubtle} style={styles.input} />
        </ScrollView>

        {/* 저장 버튼은 스크롤 밖 하단에 고정한다. 키보드가 올라오면 그 높이만큼 위로 띄워 겹치지 않게 한다. */}
        <View style={[styles.footer, { marginBottom: keyboardHeight, paddingBottom: keyboardHeight > 0 ? 12 : 28 }]} testID="form-footer">
          {editing && (
            <Pressable
              onPress={() =>
                confirmDeleteTransaction(editing, () => {
                  onChanged();
                  onClose();
                })
              }
              accessibilityRole="button"
              style={styles.deleteButton}
            >
              <Text style={styles.deleteText}>삭제</Text>
            </Pressable>
          )}
          <Pressable onPress={save} accessibilityRole="button" style={styles.saveButton}>
            <Text style={styles.saveText}>{editing ? '수정 완료' : '저장'}</Text>
          </Pressable>
        </View>
      </View>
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
  // 입력 항목(유형, 금액, 카테고리, 날짜, 만족도, 메모) 사이의 간격. 한 묶음인 항목(날짜 칩+필드, 만족도 제목+알약)은 안쪽 간격을 따로 작게 둔다.
  form: { padding: 20, paddingBottom: 28, gap: FORM_GAP },
  dateBlock: { gap: 8 },
  typeRow: { flexDirection: 'row', gap: 8 },
  typePill: { flex: 1, height: 40, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  typePillActive: { backgroundColor: colors.primary },
  typePillText: { fontSize: 16, color: colors.textStrong },
  typePillTextActive: { color: colors.onPrimary, fontWeight: '600' },
  // 높이를 고정해, 글자를 입력하기 전(placeholder)과 후에 입력창 높이가 미세하게 달라지지 않게 한다.
  input: { height: 48, paddingHorizontal: 12, paddingVertical: 0, fontSize: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 12 },
  categoryField: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  categoryName: { flex: 1, fontSize: 16, color: colors.text },
  categoryArrow: { fontSize: 22, color: colors.textMuted },
  satisfactionBlock: { gap: 8 },
  satisfactionLabel: { fontSize: 14, color: colors.textMuted },
  satisfactionRow: { flexDirection: 'row', gap: 8 },
  satisfactionPill: { flex: 1, height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  satisfactionPillActive: { backgroundColor: colors.primary },
  satisfactionText: { fontSize: 13, color: colors.textStrong },
  satisfactionTextActive: { color: colors.onPrimary, fontWeight: '600' },
  quickRow: { flexDirection: 'row', gap: 8 },
  quickChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  quickChipActive: { backgroundColor: colors.primary },
  quickChipText: { fontSize: 14, color: colors.textStrong },
  quickChipTextActive: { color: colors.onPrimary, fontWeight: '600' },
  dateField: { flexDirection: 'row', alignItems: 'center' },
  dateText: { flex: 1, fontSize: 16, color: colors.text },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.background },
  saveButton: { flex: 1, height: 48, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  saveText: { fontSize: 16, fontWeight: '600', color: colors.onPrimary },
  deleteButton: { paddingHorizontal: 20, height: 48, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  deleteText: { fontSize: 16, color: colors.expense },
  amountField: { flexDirection: 'row', alignItems: 'center' },
  amountInput: { flex: 1, height: '100%', paddingVertical: 0, fontSize: 16, color: colors.text },
  currency: { marginLeft: 6, fontSize: 16, color: colors.textMuted },
});
