import { useState } from 'react';
import { Alert, Button, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CategoryIcon } from '@/components/CategoryIcon';
import { defaultCategories } from '@/constants/categories';
import { colors, radius } from '@/constants/theme';
import { addTransaction, deleteTransaction, updateTransaction } from '@/lib/repositories';
import { formatLocalDate, parseAmount, validateTransactionInput } from '@/lib/validation';
import type { Transaction, TransactionType } from '@/types/domain';

const DEFAULT_CATEGORY = '식비';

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
  const [amount, setAmount] = useState(editing ? String(editing.amount) : '');
  const [category, setCategory] = useState(editing?.category ?? DEFAULT_CATEGORY);
  const [date, setDate] = useState(editing?.occurredAt ?? formatLocalDate());
  const [memo, setMemo] = useState(editing?.memo ?? '');

  async function save() {
    const input = { amount: parseAmount(amount) ?? 0, type, category, memo, occurredAt: date };
    const error = validateTransactionInput(input);
    if (error) {
      Alert.alert('입력을 확인해 주세요', error);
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
          <Text style={styles.title}>{editing ? '내역 수정' : '내역 추가'}</Text>
          <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="닫기">
            <Text style={styles.close}>닫기</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          <View style={styles.toggle}>
            <Button title="지출" color={type === 'expense' ? colors.expense : colors.textSubtle} onPress={() => setType('expense')} />
            <Button title="수입" color={type === 'income' ? colors.income : colors.textSubtle} onPress={() => setType('income')} />
          </View>
          <TextInput value={amount} onChangeText={setAmount} placeholder="금액" keyboardType="numeric" style={styles.input} />
          <View style={styles.chips}>
            {defaultCategories(type).map((c) => (
              <Pressable
                key={c.name}
                onPress={() => setCategory(c.name)}
                accessibilityRole="button"
                accessibilityLabel={`${c.name} 카테고리 선택`}
                style={[styles.categoryChip, category === c.name && styles.categoryChipActive]}
              >
                <CategoryIcon name={c.name} type={type} size={20} />
                <Text style={[styles.chipText, category === c.name && styles.chipTextActive]}>{c.name}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput value={category} onChangeText={setCategory} placeholder="카테고리" style={styles.input} />
          <TextInput value={date} onChangeText={setDate} placeholder="날짜 (YYYY-MM-DD)" style={styles.input} />
          <TextInput value={memo} onChangeText={setMemo} placeholder="메모 (선택)" style={styles.input} />
          <Button title={editing ? '수정 완료' : '저장'} color={colors.primary} onPress={save} />
          {editing && (
            <Button
              title="삭제"
              color={colors.expense}
              onPress={() =>
                confirmDeleteTransaction(editing, () => {
                  onChanged();
                  onClose();
                })
              }
            />
          )}
        </ScrollView>
      </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 },
  title: { fontSize: 20, fontWeight: '600', color: colors.text },
  close: { color: colors.textMuted, fontSize: 16 },
  form: { padding: 20, gap: 12 },
  toggle: { flexDirection: 'row', justifyContent: 'space-around' },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 12, padding: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingLeft: 6, paddingRight: 12, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  categoryChipActive: { backgroundColor: colors.primary },
  chipText: { color: colors.textStrong },
  chipTextActive: { color: colors.onPrimary },
});
