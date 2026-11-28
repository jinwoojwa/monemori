import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Button, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { money } from '@/components/Money';
import { CategoryIcon } from '@/components/CategoryIcon';
import { defaultCategories } from '@/constants/categories';
import { Screen } from '@/components/Screen';
import {
  addTransaction,
  deleteTransaction,
  listTransactionCategories,
  listTransactions,
  updateTransaction,
} from '@/lib/repositories';
import { formatLocalDate, isValidMonth, parseAmount, validateTransactionInput } from '@/lib/validation';
import type { Transaction, TransactionType } from '@/types/domain';
import { colors, radius } from '@/constants/theme';

type TypeFilter = TransactionType | 'all';

const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'expense', label: '지출' },
  { value: 'income', label: '수입' },
];

export default function TransactionsScreen() {
  const [items, setItems] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<string[]>([]);

  // 입력 폼 (editingId가 있으면 수정 모드)
  const [editingId, setEditingId] = useState<number | null>(null);
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('식비');
  const [date, setDate] = useState(formatLocalDate());
  const [memo, setMemo] = useState('');

  // 필터
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [monthFilter, setMonthFilter] = useState('');

  const load = useCallback(() => {
    listTransactions({
      type: typeFilter === 'all' ? undefined : typeFilter,
      category: categoryFilter ?? undefined,
      month: isValidMonth(monthFilter) ? monthFilter : undefined,
    }).then(setItems);
    listTransactionCategories().then(setCategories);
  }, [typeFilter, categoryFilter, monthFilter]);
  useFocusEffect(load);

  function resetForm() {
    setEditingId(null);
    setAmount('');
    setMemo('');
    setDate(formatLocalDate());
  }

  async function save() {
    const input = { amount: parseAmount(amount) ?? 0, type, category, memo, occurredAt: date };
    const error = validateTransactionInput(input);
    if (error) {
      Alert.alert('입력을 확인해 주세요', error);
      return;
    }
    try {
      if (editingId === null) await addTransaction(input);
      else await updateTransaction(editingId, input);
    } catch (e) {
      Alert.alert('저장하지 못했습니다', e instanceof Error ? e.message : '알 수 없는 오류');
      return;
    }
    resetForm();
    load();
  }

  function startEdit(item: Transaction) {
    setEditingId(item.id);
    setType(item.type);
    setAmount(String(item.amount));
    setCategory(item.category);
    setDate(item.occurredAt);
    setMemo(item.memo ?? '');
  }

  function confirmDelete(item: Transaction) {
    Alert.alert('내역 삭제', `${item.category} ${item.amount.toLocaleString('ko-KR')}원을 삭제할까요?`, [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          await deleteTransaction(item.id);
          if (editingId === item.id) resetForm();
          load();
        },
      },
    ]);
  }

  return (
    <Screen>
      <Text style={styles.heading}>{editingId === null ? '수입 · 지출 기록' : '내역 수정'}</Text>
      <View style={styles.form}>
        <View style={styles.toggle}>
          <Button title="지출" color={type === 'expense' ? colors.expense : colors.textSubtle} onPress={() => setType('expense')} />
          <Button title="수입" color={type === 'income' ? colors.income : colors.textSubtle} onPress={() => setType('income')} />
        </View>
        <TextInput value={amount} onChangeText={setAmount} placeholder="금액" keyboardType="numeric" style={styles.input} />
        <View style={styles.chips}>
          {defaultCategories(type).map((c) => (
            <Pressable key={c.name} onPress={() => setCategory(c.name)} accessibilityRole="button" accessibilityLabel={`${c.name} 카테고리 선택`} style={[styles.categoryChip, category === c.name && styles.categoryChipActive]}>
              <CategoryIcon name={c.name} type={type} size={20} />
              <Text style={[styles.chipText, category === c.name && styles.chipTextActive]}>{c.name}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput value={category} onChangeText={setCategory} placeholder="카테고리" style={styles.input} />
        <TextInput value={date} onChangeText={setDate} placeholder="날짜 (YYYY-MM-DD)" style={styles.input} />
        <TextInput value={memo} onChangeText={setMemo} placeholder="메모 (선택)" style={styles.input} />
        <Button title={editingId === null ? '저장' : '수정 완료'} onPress={save} />
        {editingId !== null && <Button title="취소" color={colors.textMuted} onPress={resetForm} />}
      </View>

      <Text style={styles.subheading}>내역</Text>
      <View style={styles.chips}>
        {TYPE_FILTERS.map((f) => (
          <Chip key={f.value} label={f.label} active={typeFilter === f.value} onPress={() => setTypeFilter(f.value)} />
        ))}
      </View>
      {categories.length > 0 && (
        <View style={styles.chips}>
          <Chip label="모든 카테고리" active={categoryFilter === null} onPress={() => setCategoryFilter(null)} />
          {categories.map((c) => (
            <Chip key={c} label={c} active={categoryFilter === c} onPress={() => setCategoryFilter(c)} />
          ))}
        </View>
      )}
      <TextInput
        value={monthFilter}
        onChangeText={setMonthFilter}
        placeholder="월 필터 (YYYY-MM, 비우면 전체)"
        style={styles.input}
      />

      {items.length === 0 ? (
        <Text style={styles.empty}>조건에 맞는 기록이 없습니다.</Text>
      ) : (
        items.map((item) => (
          <Pressable key={item.id} onPress={() => startEdit(item)} onLongPress={() => confirmDelete(item)} style={styles.item}>
            <CategoryIcon name={item.category} type={item.type} />
            <View style={styles.itemMain}>
              <Text style={styles.category}>{item.category}</Text>
              <Text style={styles.date}>{item.occurredAt}{item.memo ? ` · ${item.memo}` : ''}</Text>
            </View>
            <View style={styles.itemSide}>
              <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{item.type === 'income' ? '+' : '-'}{money(item.amount)}</Text>
              <Pressable onPress={() => confirmDelete(item)} hitSlop={8}>
                <Text style={styles.delete}>삭제</Text>
              </Pressable>
            </View>
          </Pressable>
        ))
      )}
      {items.length > 0 && <Text style={styles.hint}>항목을 누르면 수정, 길게 누르거나 ‘삭제’를 누르면 삭제합니다.</Text>}
    </Screen>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 22, fontWeight: '600' },
  form: { gap: 10, backgroundColor: colors.surfaceMuted, padding: 14, borderRadius: radius.card },
  toggle: { flexDirection: 'row', justifyContent: 'space-around' },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 12, padding: 12 },
  subheading: { fontSize: 18, fontWeight: '600' },
  categoryChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingLeft: 6, paddingRight: 12, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  categoryChipActive: { backgroundColor: colors.primary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  chipActive: { backgroundColor: colors.primary },
  chipText: { color: colors.textStrong },
  chipTextActive: { color: colors.onPrimary },
  empty: { color: colors.textMuted },
  hint: { color: colors.textSubtle, fontSize: 12 },
  item: { paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.border, flexDirection: 'row', justifyContent: 'space-between' },
  itemMain: { flex: 1 },
  itemSide: { alignItems: 'flex-end', gap: 6 },
  category: { fontWeight: '600' },
  amount: { flexShrink: 1, fontWeight: '600', color: colors.text },
  date: { color: colors.textMuted, marginTop: 3 },
  delete: { color: colors.expense, fontSize: 12 },
});
