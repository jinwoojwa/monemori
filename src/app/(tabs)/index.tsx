import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Money, money } from '@/components/Money';
import { Screen } from '@/components/Screen';
import { currentMonth } from '@/lib/month';
import { monthlySummary } from '@/lib/repositories';
import type { MonthlySummary } from '@/types/domain';

export default function HomeScreen() {
  const [month, setMonth] = useState(currentMonth);
  const [summary, setSummary] = useState<MonthlySummary>({ income: 0, expense: 0, subscriptionExpense: 0 });
  // 화면에 돌아올 때마다 현재 월을 다시 계산한다. (앱을 켜 둔 채 월이 바뀌어도 반영)
  useFocusEffect(useCallback(() => {
    const now = currentMonth();
    setMonth(now);
    monthlySummary(now).then(setSummary);
  }, []));
  const balance = summary.income - summary.expense;

  return <Screen>
    <Text style={styles.title}>{month.replace('-', '년 ')}월 요약</Text>
    <View style={styles.balance}><Text style={styles.label}>이번 달 잔액</Text><Money value={balance} style={styles.balanceText} /></View>
    <View style={styles.row}><Stat label="수입" value={summary.income} color="#177245" /><Stat label="지출" value={summary.expense} color="#BE3030" /></View>
    <View style={styles.card}><Text style={styles.label}>활성 구독 고정 지출</Text><Text style={styles.value}>{money(summary.subscriptionExpense)} / 월</Text></View>
  </Screen>;
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return <View style={styles.stat}><Text style={styles.label}>{label}</Text><Text style={[styles.value, { color }]}>{money(value)}</Text></View>;
}
const styles = StyleSheet.create({ title: { fontSize: 22, fontWeight: '700' }, balance: { backgroundColor: '#1D3557', padding: 20, borderRadius: 16, gap: 8 }, balanceText: { color: 'white', fontSize: 28, fontWeight: '700' }, label: { color: '#667085', fontSize: 14 }, row: { flexDirection: 'row', gap: 12 }, stat: { flex: 1, backgroundColor: '#F2F4F7', padding: 16, borderRadius: 12, gap: 8 }, card: { borderWidth: 1, borderColor: '#EAECF0', padding: 16, borderRadius: 12, gap: 8 }, value: { fontSize: 19, fontWeight: '700' } });
