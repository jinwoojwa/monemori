import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { CategoryIcon } from '@/components/CategoryIcon';
import { SatisfactionMark } from '@/components/Icons';
import { MonthPickerModal } from '@/components/MonthPickerModal';
import { money } from '@/components/Money';
import { Screen } from '@/components/Screen';
import { confirmDeleteTransaction, TransactionFormModal } from '@/components/TransactionFormModal';
import { orderCategories } from '@/constants/categories';
import { colors, radius } from '@/constants/theme';
import { currentMonth, isFutureMonth, shiftMonth } from '@/lib/month';
import { listTransactionCategories, listTransactionMonths, listTransactions } from '@/lib/repositories';
import type { Transaction, TransactionType } from '@/types/domain';

type TypeFilter = TransactionType | 'all';

const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'expense', label: '지출' },
  { value: 'income', label: '수입' },
];

export default function TransactionsScreen() {
  const [items, setItems] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<string[]>([]);

  // 추가·수정 모달 (editing이 있으면 수정 모드)
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);

  // 필터
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  // 선택한 카테고리(여러 개 가능, 비어 있으면 모든 카테고리)
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  // 월 필터: 기본은 이번 달
  const [month, setMonth] = useState(currentMonth);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [markedMonths, setMarkedMonths] = useState<string[]>([]);

  const load = useCallback(() => {
    listTransactions({
      type: typeFilter === 'all' ? undefined : typeFilter,
      categories: selectedCategories,
      month,
    }).then(setItems);
    // 카테고리 칩은 내역에 쓰인 것만, 유형 필터가 있으면 그 유형 것만 보여준다.
    listTransactionCategories(typeFilter === 'all' ? undefined : typeFilter).then(setCategories);
    listTransactionMonths().then(setMarkedMonths);
  }, [typeFilter, selectedCategories, month]);
  useFocusEffect(load);

  function selectType(value: TypeFilter) {
    setTypeFilter(value);
    // 유형을 바꾸면 이전 유형의 카테고리 선택이 남지 않도록 푼다.
    setSelectedCategories([]);
  }

  function toggleCategory(name: string) {
    setSelectedCategories((current) => (current.includes(name) ? current.filter((c) => c !== name) : [...current, name]));
  }

  const canGoNext = !isFutureMonth(shiftMonth(month, 1));

  function openAdd() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(item: Transaction) {
    setEditing(item);
    setFormOpen(true);
  }

  return (
    <View style={styles.root}>
      <Screen>
        <View style={styles.monthRow}>
          <Pressable onPress={() => setMonth(shiftMonth(month, -1))} hitSlop={12} accessibilityLabel="이전 달">
            <Text style={styles.arrow}>‹</Text>
          </Pressable>
          <Pressable onPress={() => setPickerOpen(true)} style={styles.monthTitleButton} accessibilityRole="button" accessibilityLabel="월 선택 열기">
            <Text style={styles.monthTitle}>{month.replace('-', '년 ')}월</Text>
          </Pressable>
          <Pressable onPress={() => setMonth(shiftMonth(month, 1))} disabled={!canGoNext} hitSlop={12} accessibilityLabel="다음 달">
            <Text style={[styles.arrow, !canGoNext && styles.arrowDisabled]}>›</Text>
          </Pressable>
        </View>
        <View style={styles.chips}>
          {TYPE_FILTERS.map((f) => (
            <Chip key={f.value} label={f.label} active={typeFilter === f.value} onPress={() => selectType(f.value)} />
          ))}
        </View>
        {categories.length > 0 && (
          // 한 줄 가로 스크롤: 카테고리 수가 달라져도 영역 높이가 변하지 않는다. 화면 가장자리까지 스크롤되도록 바깥 여백을 상쇄한다.
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll} contentContainerStyle={styles.categoryRow} testID="category-filter">
            <Chip label="모든 카테고리" active={selectedCategories.length === 0} onPress={() => setSelectedCategories([])} />
            {orderCategories(categories, typeFilter === 'all' ? undefined : typeFilter).map((c) => (
              <Chip key={c} label={c} active={selectedCategories.includes(c)} onPress={() => toggleCategory(c)} />
            ))}
          </ScrollView>
        )}

        {items.length === 0 ? (
          <Text style={styles.empty}>해당 달에 수입•지출 내역이 없습니다.</Text>
        ) : (
          items.map((item) => (
            <Pressable key={item.id} onPress={() => openEdit(item)} onLongPress={() => confirmDeleteTransaction(item, load)} style={styles.item}>
              <CategoryIcon name={item.category} type={item.type} />
              <View style={styles.itemMain}>
                <Text style={styles.category}>{item.category}</Text>
                <Text style={styles.date}>{item.occurredAt}{item.memo ? ` · ${item.memo}` : ''}</Text>
              </View>
              {item.satisfaction && <SatisfactionMark value={item.satisfaction} />}
              <Text style={[styles.amount, item.type === 'income' && styles.incomeAmount]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{item.type === 'income' ? '+' : '-'}{money(item.amount)}</Text>
            </Pressable>
          ))
        )}
        {items.length > 0 && <Text style={styles.hint}>항목을 누르면 수정하거나 삭제할 수 있고, 길게 누르면 바로 삭제가 가능합니다.</Text>}
        {/* 플로팅 버튼에 마지막 항목이 가려지지 않도록 비워 둔다 */}
        <View style={styles.fabSpace} />
      </Screen>

      <Pressable onPress={openAdd} style={styles.fab} accessibilityRole="button" accessibilityLabel="내역 추가">
        <Text style={styles.fabText}>+</Text>
      </Pressable>

      <MonthPickerModal visible={pickerOpen} selected={month} markedMonths={markedMonths} onSelect={setMonth} onClose={() => setPickerOpen(false)} />
      <TransactionFormModal visible={formOpen} editing={editing} onClose={() => setFormOpen(false)} onChanged={load} />
    </View>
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
  root: { flex: 1 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // 눌러서 월을 고를 수 있다는 단서로 제목 아래에 은은한 선을 둔다. 글자 밑줄은 간격을 조절할 수 없어 아래 테두리로 그린다.
  monthTitleButton: { flexDirection: 'row', alignItems: 'center', paddingBottom: 3, borderBottomWidth: 1, borderBottomColor: colors.borderStrong },
  monthTitle: { fontSize: 20, fontWeight: '600', color: colors.text },
  arrow: { fontSize: 30, paddingHorizontal: 4, color: colors.primary },
  arrowDisabled: { color: colors.borderStrong },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  chipActive: { backgroundColor: colors.primary },
  chipText: { color: colors.textStrong },
  chipTextActive: { color: colors.onPrimary },
  categoryScroll: { marginHorizontal: -20 },
  categoryRow: { paddingHorizontal: 20, gap: 8 },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: 32 },
  hint: { color: colors.textSubtle, fontSize: 12 },
  item: { paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 12 },
  itemMain: { flex: 1 },
  category: { fontWeight: '600', color: colors.text },
  amount: { flexShrink: 1, fontWeight: '600', color: colors.text },
  // 수입만 색을 입힌다. 대부분인 지출은 본문색으로 두어 목록을 차분하게 유지한다.
  incomeAmount: { color: colors.incomeText },
  date: { color: colors.textMuted, marginTop: 3 },
  fabSpace: { height: 64 },
  fab: { position: 'absolute', right: 20, bottom: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  fabText: { color: colors.onPrimary, fontSize: 30, lineHeight: 34, fontWeight: '300' },
});
