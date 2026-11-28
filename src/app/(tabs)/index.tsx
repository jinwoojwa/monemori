import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, radius } from '@/constants/theme';
import { Money, money } from '@/components/Money';
import { CategoryIcon } from '@/components/CategoryIcon';
import { Screen } from '@/components/Screen';
import { TypeDot } from '@/components/TypeDot';
import { currentMonth, formatMonthLabel } from '@/lib/month';
import { listRecentTransactions, monthlySummary } from '@/lib/repositories';
import type { MonthlySummary, Transaction, TransactionType } from '@/types/domain';

const RECENT_COUNT = 5;

export default function HomeScreen() {
  const [month, setMonth] = useState(currentMonth);
  const [summary, setSummary] = useState<MonthlySummary>({ income: 0, expense: 0, subscriptionExpense: 0 });
  const [recent, setRecent] = useState<Transaction[]>([]);
  // 화면에 돌아올 때마다 현재 월을 다시 계산한다. (앱을 켜 둔 채 월이 바뀌어도 반영)
  useFocusEffect(useCallback(() => {
    const now = currentMonth();
    setMonth(now);
    monthlySummary(now).then(setSummary);
    listRecentTransactions(RECENT_COUNT).then(setRecent);
  }, []));
  const balance = summary.income - summary.expense;

  return <Screen>
    <View style={styles.section}>
    <Text style={styles.sectionTitle}>{formatMonthLabel(month)} 요약</Text>
    <View style={styles.row}>
      <SummaryCard label="수입" type="income" value={summary.income} />
      <SummaryCard label="지출" type="expense" value={summary.expense} />
    </View>
    <View style={styles.balance}>
      <View style={styles.balanceMain}>
        <Text style={styles.balanceLabel}>이번 달 잔액</Text>
        <Money value={balance} compact fit style={styles.balanceText} />
      </View>
    </View>
    </View>

    <View style={[styles.section, styles.sectionSpaced]}>
    <View style={styles.recentHeader}>
      <Text style={styles.sectionTitle}>최근 내역</Text>
      <Pressable onPress={() => router.push('/transactions')} accessibilityRole="link"><Text style={styles.link}>전체 보기</Text></Pressable>
    </View>
    <View style={styles.recentCard}>
      {recent.length === 0
        ? <Text style={[styles.label, styles.empty]}>아직 내역이 없어요. 내역 탭에서 추가해 보세요.</Text>
        : recent.map((t, i) => <RecentItem key={t.id} transaction={t} divider={i > 0} />)}
    </View>
    </View>
  </Screen>;
}

function RecentItem({ transaction: t, divider }: { transaction: Transaction; divider: boolean }) {
  const isIncome = t.type === 'income';
  return <View style={[styles.item, divider && styles.itemDivider]}>
    <CategoryIcon name={t.category} type={t.type} />
    <View style={styles.itemMain}>
      <Text style={styles.itemTitle}>{t.category}</Text>
      <Text style={styles.label} numberOfLines={1}>{t.occurredAt}{t.memo ? ` · ${t.memo}` : ''}</Text>
    </View>
    <Text style={[styles.itemAmount, isIncome && styles.incomeAmount]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{isIncome ? '+' : '-'}{money(t.amount)}</Text>
  </View>;
}

function SummaryCard({ label, type, value }: { label: string; type: TransactionType; value: number }) {
  return <View style={styles.stat}>
    <View style={styles.statHeader}><TypeDot type={type} /><Text style={styles.statLabel}>{label}</Text></View>
    <Money value={value} compact fit style={styles.value} />
  </View>;
}

const styles = StyleSheet.create({
  // 섹션 제목은 요약·최근 내역 모두 같은 스타일을 쓴다. 섹션 사이에는 Screen의 gap에 더해 여백을 둔다.
  section: { gap: 16 },
  sectionSpaced: { marginTop: 16 },
  sectionTitle: { fontSize: 20, fontWeight: '600', color: colors.text },
  label: { color: colors.textMuted, fontSize: 14 },
  row: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, padding: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, gap: 8 },
  statHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statLabel: { fontSize: 14, color: colors.textMuted },
  value: { fontSize: 19, fontWeight: '600', color: colors.text },
  balance: { backgroundColor: colors.primary, padding: 22, borderRadius: radius.card, gap: 8 },
  balanceMain: { gap: 8 },
  balanceLabel: { color: colors.onPrimaryMuted, fontSize: 14 },
  balanceText: { color: colors.onPrimary, fontSize: 28, fontWeight: '600' },
  recentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  link: { color: colors.primary, fontSize: 14, fontWeight: '600' },
  // 최근 내역은 카드 하나 안에 항목 사이 구분선으로 보여준다.
  recentCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, overflow: 'hidden' },
  empty: { padding: 20 },
  item: { paddingVertical: 14, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  itemDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  itemMain: { flex: 1, gap: 4 },
  itemTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  itemAmount: { flexShrink: 1, fontSize: 16, fontWeight: '600', color: colors.text },
  // 수입만 색을 입힌다. 대부분인 지출은 본문색으로 두어 목록을 차분하게 유지한다.
  incomeAmount: { color: colors.incomeText },
});
