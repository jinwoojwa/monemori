import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Money, money } from '@/components/Money';
import { CategoryCard } from '@/components/CategoryCard';
import { MonthBar } from '@/components/MonthBar';
import { SatisfactionCard } from '@/components/SatisfactionCard';
import { ReviewModal } from '@/components/ReviewModal';
import { Screen } from '@/components/Screen';
import { SpendingFlowChart } from '@/components/SpendingFlowChart';
import { Text } from '@/components/Text';
import { colors, radius } from '@/constants/theme';
import { buildDailyFlow, summarizeCategories, summarizeExpenses, summarizeSatisfaction, type CategorySummary, type DailyFlow, type ExpenseSummary, type SatisfactionSummary } from '@/lib/analysis';
import { currentMonth, shiftMonth } from '@/lib/month';
import { listTransactionMonths, monthlyExpenseDays, monthlySatisfactionRows, monthlySummary } from '@/lib/repositories';

/**
 * 분석 탭: 소비 습관을 해석해 보여 주는 화면(리포트는 숫자 요약·기록). 지금은 이번 달 요약, 만족도, 지출 흐름(일별 꺾은선), 카테고리(도넛과 TOP 5)가 있고,
 * 패턴 분석이 이어서 붙는다. 지출은 내역(기록) 기준이며 고정지출은 따로 한 줄로 보여 준다.
 */
export default function AnalysisScreen() {
  const [month, setMonth] = useState(currentMonth);
  const [summary, setSummary] = useState<ExpenseSummary | null>(null);
  const [satisfaction, setSatisfaction] = useState<SatisfactionSummary | null>(null);
  const [categories, setCategories] = useState<CategorySummary | null>(null);
  const [flow, setFlow] = useState<DailyFlow | null>(null);
  const [fixedTotal, setFixedTotal] = useState(0);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [markedMonths, setMarkedMonths] = useState<string[]>([]);

  const load = useCallback(() => {
    Promise.all([monthlyExpenseDays(month), monthlyExpenseDays(shiftMonth(month, -1)), monthlySummary(month), monthlySatisfactionRows(month)]).then(([current, previous, monthly, rows]) => {
      setSummary(summarizeExpenses(current, previous, month));
      setSatisfaction(summarizeSatisfaction(rows));
      setCategories(summarizeCategories(rows));
      setFlow(buildDailyFlow(current, month));
      setFixedTotal(monthly.subscriptionExpense);
    });
    listTransactionMonths().then(setMarkedMonths);
  }, [month]);
  useFocusEffect(load);

  return (
    <Screen>
      <MonthBar month={month} onChange={setMonth} markedMonths={markedMonths} />
      {summary && <SummaryCard month={month} summary={summary} fixedTotal={fixedTotal} />}
      {/* 이 달에 지출이 있을 때만 만족도 분석을 보여 준다. */}
      {summary && summary.count > 0 && satisfaction && <SatisfactionCard summary={satisfaction} onReview={() => setReviewOpen(true)} />}
      {/* 날짜마다 그날 얼마를 썼는지 보는 일별 꺾은선(하루 평균 점선과 가장 많이 쓴 날 강조). 이 달에 지출이 있을 때만 보여 준다. */}
      {summary && summary.count > 0 && flow && <SpendingFlowChart flow={flow} />}
      {/* 카테고리별 비중 도넛과 TOP 5(아쉬운 지출 비중 포함). 이 달에 지출이 있을 때만 보여 준다. */}
      {summary && summary.count > 0 && categories && <CategoryCard summary={categories} />}
      {/* 평가하지 않은 지출을 한 줄씩 평가하는 시트. 닫으면 분석을 새로 불러온다. */}
      <ReviewModal
        visible={reviewOpen}
        month={month}
        onClose={() => {
          setReviewOpen(false);
          load();
        }}
      />
    </Screen>
  );
}

type Comparison = { label: string; value?: string; color: string };

/**
 * 지난달과의 비교를 한 줄로 만든다. 진행 중인 달은 지난달 같은 날짜까지(이맘때)와 비교한다.
 * 증감이 있으면 `지난달 이맘때 대비` + `▲ 8% (+54,000원)`(늘면 테라코타, 줄면 세이지), 같거나 비교할 수 없으면 한 문장이다.
 */
function comparison(summary: ExpenseSummary): Comparison | null {
  if (summary.daysElapsed === 0) return null;
  const { total, previous, isCurrentMonth } = summary;
  if (previous.total === 0) return { label: total === 0 ? '지난달에도 지출 기록이 없어요' : '지난달 지출 기록이 없어 비교할 수 없어요', color: colors.textMuted };
  if (previous.delta === 0) return { label: '지난달과 같아요', color: colors.textMuted };
  if (previous.percent === 0) return { label: '지난달과 거의 비슷해요', color: colors.textMuted };
  const label = isCurrentMonth ? '지난달 이맘때 대비' : '지난달 대비';
  const amount = money(Math.abs(previous.delta));
  return previous.delta > 0
    ? { label, value: `▲ ${previous.percent}% (+${amount})`, color: colors.expense }
    : { label, value: `▼ ${Math.abs(previous.percent ?? 0)}% (-${amount})`, color: colors.incomeText };
}

function SummaryCard({ month, summary, fixedTotal }: { month: string; summary: ExpenseSummary; fixedTotal: number }) {
  const compare = comparison(summary);
  const title = summary.isCurrentMonth ? '이번 달 지출' : `${Number(month.slice(5))}월 지출`;
  return (
    <View style={styles.card} testID="analysis-summary">
      <Text style={styles.cardLabel}>{title}</Text>
      <Money value={summary.total} fit style={styles.total} />
      {summary.count === 0 ? (
        <Text style={styles.empty}>이 달에는 지출 내역이 없어요.</Text>
      ) : (
        <>
          {compare && (
            <Text style={styles.compare} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              <Text style={{ color: compare.value ? colors.textMuted : compare.color }}>{compare.label}</Text>
              {compare.value && <Text style={{ color: compare.color }}> {compare.value}</Text>}
            </Text>
          )}
          <View style={styles.stats}>
            <Stat label="지출 건수" value={`${summary.count}건`} />
            <Stat label="하루 평균" value={money(summary.dailyAverage)} />
            {summary.projectedTotal !== null && <Stat label="월말 예상" value={money(summary.projectedTotal)} />}
          </View>
        </>
      )}
      {fixedTotal > 0 && <Text style={styles.fixed}>고정지출 포함 시 {money(summary.total + fixedTotal)}</Text>}
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, gap: 8 },
  cardLabel: { fontSize: 14, color: colors.textMuted },
  total: { fontSize: 28, fontWeight: '600', color: colors.text },
  compare: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  empty: { fontSize: 14, color: colors.textMuted },
  stats: { flexDirection: 'row', gap: 12, marginTop: 8, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  stat: { flex: 1, gap: 4 },
  statLabel: { fontSize: 13, color: colors.textMuted },
  statValue: { fontSize: 16, fontWeight: '600', color: colors.text },
  fixed: { fontSize: 13, color: colors.textSubtle, marginTop: 4 },
});
