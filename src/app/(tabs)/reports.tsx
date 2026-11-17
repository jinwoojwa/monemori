import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Money } from '@/components/Money';
import { Screen } from '@/components/Screen';
import { monthlySummary } from '@/lib/repositories';
import type { MonthlySummary } from '@/types/domain';

const month = new Date().toISOString().slice(0, 7);
export default function ReportsScreen() {
  const [summary, setSummary] = useState<MonthlySummary>({ income: 0, expense: 0, subscriptionExpense: 0 });
  useFocusEffect(useCallback(() => { monthlySummary(month).then(setSummary); }, []));
  const savings = summary.income - summary.expense;
  return <Screen>
    <Text style={styles.heading}>{month.replace('-', '년 ')}월 리포트</Text>
    <Metric title="총 수입" value={summary.income} />
    <Metric title="총 지출" value={summary.expense} />
    <Metric title="저축 · 잔액" value={savings} highlight={savings >= 0} />
    <View style={styles.note}><Text style={styles.noteTitle}>구독 고정비</Text><Money value={summary.subscriptionExpense} style={styles.number} /><Text style={styles.caption}>활성 구독의 월 합계입니다. 지출 내역과 별도로 보여 줍니다.</Text></View>
  </Screen>;
}
function Metric({ title, value, highlight }: { title: string; value: number; highlight?: boolean }) { return <View style={styles.metric}><Text>{title}</Text><Money value={value} style={[styles.number, highlight === false && styles.negative]} /></View>; }
const styles = StyleSheet.create({ heading: { fontSize: 22, fontWeight: '700' }, metric: { borderBottomWidth: 1, borderColor: '#EAECF0', paddingVertical: 18, flexDirection: 'row', justifyContent: 'space-between' }, number: { fontSize: 20, fontWeight: '700' }, negative: { color: '#BE3030' }, note: { padding: 16, borderRadius: 12, backgroundColor: '#F2F4F7', gap: 6 }, noteTitle: { fontWeight: '700' }, caption: { color: '#667085', fontSize: 13 } });
