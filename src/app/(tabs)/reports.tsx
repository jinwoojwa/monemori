import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Money } from '@/components/Money';
import { Screen } from '@/components/Screen';
import { currentMonth, shiftMonth } from '@/lib/month';
import { categoryBreakdown, monthlySummary } from '@/lib/repositories';
import type { CategoryTotal, MonthlySummary, TransactionType } from '@/types/domain';

const EMPTY_SUMMARY: MonthlySummary = { income: 0, expense: 0, subscriptionExpense: 0 };

export default function ReportsScreen() {
  const [month, setMonth] = useState(currentMonth);
  const [breakdownType, setBreakdownType] = useState<TransactionType>('expense');
  const [summary, setSummary] = useState<MonthlySummary>(EMPTY_SUMMARY);
  const [breakdown, setBreakdown] = useState<CategoryTotal[]>([]);

  useFocusEffect(
    useCallback(() => {
      monthlySummary(month).then(setSummary);
      categoryBreakdown(month, breakdownType).then(setBreakdown);
    }, [month, breakdownType]),
  );

  const savings = summary.income - summary.expense;
  const typeTotal = breakdownType === 'expense' ? summary.expense : summary.income;
  const isCurrentMonth = month === currentMonth();

  return (
    <Screen>
      <View style={styles.monthRow}>
        <Pressable onPress={() => setMonth(shiftMonth(month, -1))} hitSlop={12} accessibilityLabel="이전 달">
          <Text style={styles.arrow}>‹</Text>
        </Pressable>
        <Text style={styles.heading}>{month.replace('-', '년 ')}월 리포트</Text>
        <Pressable onPress={() => setMonth(shiftMonth(month, 1))} hitSlop={12} accessibilityLabel="다음 달">
          <Text style={styles.arrow}>›</Text>
        </Pressable>
      </View>
      {!isCurrentMonth && (
        <Pressable onPress={() => setMonth(currentMonth())} style={styles.todayButton}>
          <Text style={styles.todayText}>이번 달로 이동</Text>
        </Pressable>
      )}

      <Metric title="총 수입" value={summary.income} />
      <Metric title="총 지출" value={summary.expense} />
      <Metric title="저축 · 잔액" value={savings} highlight={savings >= 0} />
      <View style={styles.note}>
        <Text style={styles.noteTitle}>구독 고정비</Text>
        <Money value={summary.subscriptionExpense} style={styles.number} />
        <Text style={styles.caption}>활성 구독의 월 합계입니다. 지출 내역과 별도로 보여 줍니다.</Text>
      </View>

      <Text style={styles.subheading}>카테고리별 집계</Text>
      <View style={styles.chips}>
        <Chip label="지출" active={breakdownType === 'expense'} onPress={() => setBreakdownType('expense')} />
        <Chip label="수입" active={breakdownType === 'income'} onPress={() => setBreakdownType('income')} />
      </View>
      {breakdown.length === 0 ? (
        <Text style={styles.empty}>이 달의 {breakdownType === 'expense' ? '지출' : '수입'} 내역이 없습니다.</Text>
      ) : (
        breakdown.map((row) => (
          <View key={row.category} style={styles.row}>
            <View style={styles.rowMain}>
              <Text style={styles.category}>{row.category}</Text>
              <Text style={styles.caption}>{row.count}건 · {Math.round((row.total / typeTotal) * 100)}%</Text>
            </View>
            <Money value={row.total} style={styles.rowAmount} />
          </View>
        ))
      )}
    </Screen>
  );
}

function Metric({ title, value, highlight }: { title: string; value: number; highlight?: boolean }) {
  return (
    <View style={styles.metric}>
      <Text>{title}</Text>
      <Money value={value} style={[styles.number, highlight === false && styles.negative]} />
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
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { fontSize: 32, paddingHorizontal: 8, color: '#1D3557' },
  heading: { fontSize: 22, fontWeight: '700' },
  todayButton: { alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#F2F4F7' },
  todayText: { color: '#1D3557', fontSize: 13 },
  subheading: { fontSize: 18, fontWeight: '700' },
  metric: { borderBottomWidth: 1, borderColor: '#EAECF0', paddingVertical: 18, flexDirection: 'row', justifyContent: 'space-between' },
  number: { fontSize: 20, fontWeight: '700' },
  negative: { color: '#BE3030' },
  note: { padding: 16, borderRadius: 12, backgroundColor: '#F2F4F7', gap: 6 },
  noteTitle: { fontWeight: '700' },
  caption: { color: '#667085', fontSize: 13 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#F2F4F7' },
  chipActive: { backgroundColor: '#1D3557' },
  chipText: { color: '#344054' },
  chipTextActive: { color: 'white' },
  empty: { color: '#667085' },
  row: { paddingVertical: 12, borderBottomWidth: 1, borderColor: '#EAECF0', flexDirection: 'row', justifyContent: 'space-between' },
  rowMain: { flex: 1, paddingRight: 12 },
  category: { fontWeight: '600' },
  rowAmount: { fontWeight: '700' },
});
