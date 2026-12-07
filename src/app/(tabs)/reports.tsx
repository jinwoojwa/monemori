import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { BudgetCard } from '@/components/BudgetCard';
import { CategoryIcon } from '@/components/CategoryIcon';
import { MonthPickerModal } from '@/components/MonthPickerModal';
import { DevSampleData } from '@/components/DevSampleData';
import { Money } from '@/components/Money';
import { EXPENSE_COLOR, HorizontalBar, INCOME_COLOR, MonthlyTrendChart } from '@/components/Charts';
import { Screen } from '@/components/Screen';
import { barRatio } from '@/lib/chart';
import { currentMonth, formatMonthLabel, isFutureMonth, shiftMonth } from '@/lib/month';
import { pickAndImportBackupCsv, type ImportOutcome } from '@/lib/importCsv';
import { exportBackupCsv } from '@/lib/shareCsv';
import { formatLocalDate } from '@/lib/validation';
import { categoryBreakdown, getMonthlyBudget, listTransactionMonths, monthlySummary, monthlyTotals, setMonthlyBudget } from '@/lib/repositories';
import type { CategoryTotal, MonthlySummary, MonthlyTotal, TransactionType } from '@/types/domain';
import { colors, radius } from '@/constants/theme';

const EMPTY_SUMMARY: MonthlySummary = { income: 0, expense: 0, subscriptionExpense: 0 };

export default function ReportsScreen() {
  const [month, setMonth] = useState(currentMonth);
  const [breakdownType, setBreakdownType] = useState<TransactionType>('expense');
  const [summary, setSummary] = useState<MonthlySummary>(EMPTY_SUMMARY);
  const [breakdown, setBreakdown] = useState<CategoryTotal[]>([]);
  const [trend, setTrend] = useState<MonthlyTotal[]>([]);
  const [nextMonthSubscription, setNextMonthSubscription] = useState(0);
  const [budget, setBudget] = useState<number | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [markedMonths, setMarkedMonths] = useState<string[]>([]);

  const load = useCallback(() => {
    monthlySummary(month).then(setSummary);
    getMonthlyBudget().then(setBudget);
    listTransactionMonths().then(setMarkedMonths);
    categoryBreakdown(month, breakdownType).then(setBreakdown);
    // 추이는 항상 이번 달이 마지막인 6개월. 미래 월은 보여주지 않는다.
    monthlyTotals(currentMonth()).then(setTrend);
    // 고정지출의 결제일·금액은 정해져 있으므로 다음 달 고정지출만 예상으로 보여준다.
    monthlySummary(shiftMonth(currentMonth(), 1)).then((next) => setNextMonthSubscription(next.subscriptionExpense));
  }, [month, breakdownType]);
  useFocusEffect(load);

  async function exportCsv(scope: 'month' | 'all') {
    const fileName = scope === 'month' ? `monemori-${month}.csv` : `monemori-backup-${formatLocalDate()}.csv`;
    try {
      const result = await exportBackupCsv(fileName, scope === 'month' ? month : undefined);
      if (result.status === 'empty') Alert.alert('내보낼 내용이 없습니다', scope === 'month' ? '이 달에 기록된 내역과 고정지출이 없습니다.' : '기록된 내역과 고정지출이 없습니다.');
      else if (result.status === 'unsupported') Alert.alert('내보낼 수 없습니다', '이 환경에서는 파일 공유를 지원하지 않습니다. iOS/Android 앱에서 사용해 주세요.');
    } catch (e) {
      Alert.alert('내보내지 못했습니다', e instanceof Error ? e.message : '알 수 없는 오류');
    }
  }

  async function importCsv() {
    try {
      const outcome = await pickAndImportBackupCsv();
      if (outcome.status === 'unsupported') {
        Alert.alert('가져올 수 없습니다', '이 환경에서는 파일 가져오기를 지원하지 않습니다. iOS/Android 앱에서 사용해 주세요.');
      } else if (outcome.status === 'invalid') {
        Alert.alert('가져오지 못했습니다', `${outcome.errors.join('\n')}\n\n아무것도 가져오지 않았습니다.`);
      } else if (outcome.status === 'done') {
        Alert.alert('가져오기 완료', importMessage(outcome));
        load();
      }
    } catch (e) {
      Alert.alert('가져오지 못했습니다', e instanceof Error ? e.message : '알 수 없는 오류');
    }
  }

  const savings = summary.income - summary.expense;
  const typeTotal = breakdownType === 'expense' ? summary.expense : summary.income;
  const isCurrentMonth = month === currentMonth();
  const canGoNext = !isFutureMonth(shiftMonth(month, 1));

  return (
    <Screen>
      <View style={styles.monthRow}>
        <Pressable onPress={() => setMonth(shiftMonth(month, -1))} hitSlop={12} accessibilityLabel="이전 달">
          <Text style={styles.arrow}>‹</Text>
        </Pressable>
        <Pressable onPress={() => setPickerOpen(true)} style={styles.headingButton} accessibilityRole="button" accessibilityLabel="월 선택 열기">
          <Text style={styles.heading}>{formatMonthLabel(month)} 리포트</Text>
        </Pressable>
        <Pressable onPress={() => setMonth(shiftMonth(month, 1))} disabled={!canGoNext} hitSlop={12} accessibilityLabel="다음 달">
          <Text style={[styles.arrow, !canGoNext && styles.arrowDisabled]}>›</Text>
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
      <BudgetCard
        budget={budget}
        spent={summary.expense + summary.subscriptionExpense}
        onSave={async (amount) => {
          await setMonthlyBudget(amount);
          setBudget(amount);
        }}
      />
      <View style={styles.note}>
        <Text style={styles.noteTitle}>고정지출</Text>
        <Money value={summary.subscriptionExpense} style={styles.number} />
        <Text style={styles.caption}>활성 고정지출(구독, 통신비, 보험료 등)의 월 합계입니다. 지출 내역과 별도로 보여 줍니다.</Text>
      </View>
      {isCurrentMonth && (
        <View style={styles.note}>
          <Text style={styles.noteTitle}>다음 달 예상 고정지출</Text>
          <Money value={nextMonthSubscription} style={styles.number} />
          <Text style={styles.caption}>현재 활성인 고정지출 기준 예상입니다.</Text>
        </View>
      )}

      <Text style={styles.subheading}>최근 6개월 추이</Text>
      <MonthlyTrendChart data={trend} selectedMonth={month} onSelect={setMonth} />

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
              <CategoryIcon name={row.category} type={breakdownType} />
              <View>
                <Text style={styles.category}>{row.category}</Text>
                <Text style={styles.caption}>{row.count}건 · {Math.round((row.total / typeTotal) * 100)}%</Text>
              </View>
            </View>
            <Money value={row.total} style={styles.rowAmount} />
            <View style={styles.rowBar}>
              <HorizontalBar ratio={barRatio(row.total, breakdown[0].total)} color={breakdownType === 'expense' ? EXPENSE_COLOR : INCOME_COLOR} />
            </View>
          </View>
        ))
      )}

      <Text style={styles.subheading}>백업 · 복원 (CSV)</Text>
      <Text style={styles.caption}>내보내기</Text>
      <View style={styles.chips}>
        <Chip label={`${formatMonthLabel(month)} 내역`} active={false} onPress={() => exportCsv('month')} />
        <Chip label="전체 백업" active={false} onPress={() => exportCsv('all')} />
      </View>
      <Text style={styles.caption}>내역(날짜, 유형, 카테고리, 금액, 메모, 만족도)과 고정지출(이름, 금액, 결제일, 카테고리, 상태, 등록일)을 한 CSV 파일로 공유합니다. 월을 고르면 그 달 내역과 그 달 합계에 들어가는 고정지출을, 전체 백업은 모든 내역과 해지한 고정지출까지 담습니다.</Text>
      <Text style={styles.caption}>가져오기</Text>
      <View style={styles.chips}>
        <Chip label="CSV 파일에서 가져오기" active={false} onPress={importCsv} />
      </View>
      <Text style={styles.caption}>이 앱에서 내보낸 CSV만 가져올 수 있습니다. 이미 있는 내역과 고정지출은 건너뛰고, 형식 오류가 있으면 아무것도 가져오지 않습니다.</Text>
      <DevSampleData onChanged={load} />
      <MonthPickerModal visible={pickerOpen} selected={month} markedMonths={markedMonths} onSelect={setMonth} onClose={() => setPickerOpen(false)} />
    </Screen>
  );
}

/** 가져오기 결과 문구. 고정지출이 없는 파일이면 예전처럼 내역 건수만 알린다. */
function importMessage({ imported, skipped, subscriptionsImported, subscriptionsSkipped }: Extract<ImportOutcome, { status: 'done' }>) {
  if (subscriptionsImported + subscriptionsSkipped === 0) {
    return skipped > 0 ? `${imported}건을 추가했습니다. 이미 있는 ${skipped}건은 건너뛰었습니다.` : `${imported}건을 추가했습니다.`;
  }
  const added = `내역 ${imported}건, 고정지출 ${subscriptionsImported}개를 추가했습니다.`;
  const skippedParts = [skipped > 0 ? `내역 ${skipped}건` : '', subscriptionsSkipped > 0 ? `고정지출 ${subscriptionsSkipped}개` : ''].filter(Boolean);
  return skippedParts.length > 0 ? `${added} 이미 있는 ${skippedParts.join(', ')}는 건너뛰었습니다.` : added;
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
  arrow: { fontSize: 32, paddingHorizontal: 8, color: colors.primary },
  arrowDisabled: { color: colors.borderStrong },
  // 눌러서 월을 고를 수 있다는 단서로 제목 아래에 은은한 선을 둔다. 글자 밑줄은 간격을 조절할 수 없어 아래 테두리로 그린다.
  headingButton: { flexDirection: 'row', alignItems: 'center', paddingBottom: 3, borderBottomWidth: 1, borderBottomColor: colors.borderStrong },
  heading: { fontSize: 22, fontWeight: '600' },
  todayButton: { alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  todayText: { color: colors.primary, fontSize: 13 },
  subheading: { fontSize: 18, fontWeight: '600' },
  metric: { borderBottomWidth: 1, borderColor: colors.border, paddingVertical: 18, flexDirection: 'row', justifyContent: 'space-between' },
  number: { fontSize: 20, fontWeight: '600' },
  negative: { color: colors.expense },
  note: { padding: 16, borderRadius: radius.card, backgroundColor: colors.surfaceMuted, gap: 6 },
  noteTitle: { fontWeight: '600' },
  caption: { color: colors.textMuted, fontSize: 13 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  chipActive: { backgroundColor: colors.primary },
  chipText: { color: colors.textStrong },
  chipTextActive: { color: colors.onPrimary },
  empty: { color: colors.textMuted },
  row: { paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.border, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  rowBar: { width: '100%' },
  rowMain: { flex: 1, paddingRight: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  category: { fontWeight: '600' },
  rowAmount: { fontWeight: '600' },
});
