import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Button, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DonutChart, EXPENSE_COLOR, INCOME_COLOR } from '@/components/Charts';
import { Money, money } from '@/components/Money';
import { Screen } from '@/components/Screen';
import { budgetUsage } from '@/lib/chart';
import { currentMonth } from '@/lib/month';
import { getMonthlyBudget, listRecentTransactions, monthlySummary, setMonthlyBudget } from '@/lib/repositories';
import { parseAmount } from '@/lib/validation';
import type { MonthlySummary, Transaction } from '@/types/domain';

const OVER_COLOR = '#B42318';
const RECENT_COUNT = 5;

export default function HomeScreen() {
  const [month, setMonth] = useState(currentMonth);
  const [summary, setSummary] = useState<MonthlySummary>({ income: 0, expense: 0, subscriptionExpense: 0 });
  const [recent, setRecent] = useState<Transaction[]>([]);
  const [budget, setBudget] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [budgetText, setBudgetText] = useState('');
  const [error, setError] = useState<string | null>(null);
  // 화면에 돌아올 때마다 현재 월을 다시 계산한다. (앱을 켜 둔 채 월이 바뀌어도 반영)
  useFocusEffect(useCallback(() => {
    const now = currentMonth();
    setMonth(now);
    monthlySummary(now).then(setSummary);
    getMonthlyBudget().then(setBudget);
    listRecentTransactions(RECENT_COUNT).then(setRecent);
  }, []));
  const balance = summary.income - summary.expense;
  // 예산 소진율에는 활성 구독 고정비를 포함한다.
  const spent = summary.expense + summary.subscriptionExpense;

  const startEditing = () => {
    setBudgetText(budget ? String(budget) : '');
    setError(null);
    setEditing(true);
  };
  const saveBudget = async () => {
    const amount = parseAmount(budgetText);
    if (amount === null) {
      setError('예산은 1원 이상의 정수로 입력해 주세요.');
      return;
    }
    await setMonthlyBudget(amount);
    setBudget(amount);
    setEditing(false);
  };

  return <Screen>
    <Text style={styles.title}>{month.replace('-', '년 ')}월 요약</Text>
    <View style={styles.row}>
      <SummaryCard label="수입" value={summary.income} color={INCOME_COLOR} background="#E7F5EE" />
      <SummaryCard label="지출" value={summary.expense} color={EXPENSE_COLOR} background="#FCEBEB" />
    </View>
    <View style={styles.balance}><Text style={styles.balanceLabel}>이번 달 잔액</Text><Money value={balance} style={styles.balanceText} /></View>
    <BudgetSection
      budget={budget}
      spent={spent}
      editing={editing}
      budgetText={budgetText}
      error={error}
      onChangeText={setBudgetText}
      onEdit={startEditing}
      onSave={saveBudget}
      onCancel={() => setEditing(false)}
    />

    <View style={styles.recentHeader}>
      <Text style={styles.sectionTitle}>최근 내역</Text>
      <Pressable onPress={() => router.push('/transactions')} accessibilityRole="link"><Text style={styles.link}>전체 보기</Text></Pressable>
    </View>
    {recent.length === 0
      ? <View style={styles.empty}><Text style={styles.label}>아직 내역이 없어요. 내역 탭에서 추가해 보세요.</Text></View>
      : recent.map((t) => <RecentItem key={t.id} transaction={t} />)}
  </Screen>;
}

function RecentItem({ transaction: t }: { transaction: Transaction }) {
  const isIncome = t.type === 'income';
  return <View style={styles.item}>
    <View style={styles.itemMain}>
      <Text style={styles.itemTitle}>{t.category}</Text>
      <Text style={styles.label} numberOfLines={1}>{t.occurredAt}{t.memo ? ` · ${t.memo}` : ''}</Text>
    </View>
    <Text style={[styles.itemAmount, { color: isIncome ? INCOME_COLOR : EXPENSE_COLOR }]}>{isIncome ? '+' : '-'}{money(t.amount)}</Text>
  </View>;
}

function SummaryCard({ label, value, color, background }: { label: string; value: number; color: string; background: string }) {
  return <View style={[styles.stat, { backgroundColor: background }]}>
    <Text style={[styles.statLabel, { color }]}>{label}</Text>
    <Text style={[styles.value, { color }]}>{money(value)}</Text>
  </View>;
}

type BudgetSectionProps = {
  budget: number | null;
  spent: number;
  editing: boolean;
  budgetText: string;
  error: string | null;
  onChangeText: (text: string) => void;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
};

function BudgetSection({ budget, spent, editing, budgetText, error, onChangeText, onEdit, onSave, onCancel }: BudgetSectionProps) {
  const usage = budget ? budgetUsage(spent, budget) : null;
  const color = usage?.over ? OVER_COLOR : EXPENSE_COLOR;
  return <View style={styles.budgetCard}>
    <Text style={styles.sectionTitle}>예산 소진율</Text>
    <View style={styles.donutWrap}>
      <DonutChart ratio={usage?.ratio ?? 0} color={color}>
        {usage
          ? <Text style={[styles.percent, { color }]} accessibilityLabel={`예산의 ${usage.percent}퍼센트 사용`}>{usage.percent}%</Text>
          : <Text style={styles.label}>예산 미설정</Text>}
      </DonutChart>
    </View>
    {usage && budget
      ? <View style={styles.budgetInfo}>
          <Text style={[styles.label, styles.center]}>예산 {money(budget)} 중 {money(spent)} 사용 (구독 고정비 포함)</Text>
          <Text style={[styles.remaining, { color }]}>{usage.over ? `${money(-usage.remaining)} 초과` : `${money(usage.remaining)} 남음`}</Text>
        </View>
      : <Text style={styles.hint}>월 예산을 설정하면 지출이 얼마나 쌓였는지 보여드려요.</Text>}
    {editing
      ? <View style={styles.form}>
          <TextInput value={budgetText} onChangeText={onChangeText} placeholder="월 예산 (원)" keyboardType="numeric" style={styles.input} />
          {error && <Text style={styles.error}>{error}</Text>}
          <View style={styles.actions}><Button title="저장" onPress={onSave} /><Button title="취소" color="#667085" onPress={onCancel} /></View>
        </View>
      : <Button title={budget ? '예산 수정' : '예산 설정'} onPress={onEdit} />}
  </View>;
}

const styles = StyleSheet.create({
  title: { fontSize: 22, fontWeight: '700' },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  label: { color: '#667085', fontSize: 14 },
  row: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, padding: 16, borderRadius: 12, gap: 8 },
  statLabel: { fontSize: 14, fontWeight: '600' },
  value: { fontSize: 19, fontWeight: '700' },
  budgetCard: { borderWidth: 1, borderColor: '#EAECF0', borderRadius: 16, padding: 16, gap: 12 },
  donutWrap: { alignItems: 'center' },
  percent: { fontSize: 32, fontWeight: '700' },
  budgetInfo: { alignItems: 'center', gap: 4 },
  center: { textAlign: 'center' },
  hint: { color: '#667085', fontSize: 14, textAlign: 'center' },
  remaining: { fontSize: 16, fontWeight: '700' },
  form: { gap: 10, backgroundColor: '#F9FAFB', padding: 14, borderRadius: 12 },
  input: { backgroundColor: 'white', borderWidth: 1, borderColor: '#D0D5DD', borderRadius: 8, padding: 12 },
  error: { color: OVER_COLOR },
  actions: { flexDirection: 'row', gap: 12, justifyContent: 'center' },
  balance: { backgroundColor: '#1D3557', padding: 20, borderRadius: 16, gap: 8 },
  balanceLabel: { color: '#D0D5DD', fontSize: 14 },
  balanceText: { color: 'white', fontSize: 28, fontWeight: '700' },
  recentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  link: { color: '#1D3557', fontSize: 14, fontWeight: '600' },
  empty: { padding: 20, borderRadius: 12, backgroundColor: '#F2F4F7' },
  item: { padding: 16, borderWidth: 1, borderColor: '#EAECF0', borderRadius: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemMain: { flex: 1, paddingRight: 12, gap: 4 },
  itemTitle: { fontSize: 16, fontWeight: '700' },
  itemAmount: { fontSize: 16, fontWeight: '700' },
});
