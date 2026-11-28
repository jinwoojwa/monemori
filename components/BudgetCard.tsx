import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppButton } from '@/components/AppButton';
import { Text, TextInput } from '@/components/Text';
import { DonutChart } from '@/components/Charts';
import { money } from '@/components/Money';
import { colors, radius } from '@/constants/theme';
import { budgetUsage, budgetUsageLabel } from '@/lib/chart';
import { parseAmount } from '@/lib/validation';

/**
 * 월 예산 카드: 예산 대비 지출 소진율 도넛과 예산 설정·수정.
 * spent에는 호출하는 쪽에서 구독 고정비를 포함해 넘긴다. 저장은 onSave가 맡고, 실패하면 오류를 보여준다.
 */
export function BudgetCard({ budget, spent, onSave }: { budget: number | null; spent: number; onSave: (amount: number) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const usage = budget ? budgetUsage(spent, budget) : null;
  const color = usage?.over ? colors.expense : colors.primary;

  const startEditing = () => {
    setText(budget ? String(budget) : '');
    setError(null);
    setEditing(true);
  };
  const save = async () => {
    const amount = parseAmount(text);
    if (amount === null) {
      setError('예산은 1원 이상의 정수로 입력해 주세요.');
      return;
    }
    try {
      await onSave(amount);
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장하지 못했습니다.');
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>월 예산</Text>
      <View style={styles.body}>
        <DonutChart ratio={usage?.ratio ?? 0} color={color} trackColor={colors.border} size={112} strokeWidth={13}>
          <Text
            style={[styles.percent, { color: usage ? color : colors.textSubtle }]}
            accessibilityLabel={usage ? (usage.over ? '예산 초과' : `예산의 ${usage.percent}퍼센트 사용`) : '예산 미설정'}
          >{usage ? budgetUsageLabel(usage) : '-'}</Text>
        </DonutChart>
        <View style={styles.info}>
          {usage && budget ? (
            <>
              <Text style={styles.label}>예산 {money(budget)}</Text>
              <Text style={styles.label}>사용 {money(spent)}</Text>
              <Text style={[styles.remaining, { color }]}>{usage.over ? `${money(-usage.remaining)} 초과` : `${money(usage.remaining)} 남음`}</Text>
            </>
          ) : (
            <Text style={styles.label}>월 예산을 설정하면 지출이 얼마나 쌓였는지 보여드려요.</Text>
          )}
        </View>
      </View>
      <Text style={styles.caption}>사용 금액에는 활성 구독 고정비가 포함됩니다.</Text>
      {editing ? (
        <View style={styles.form}>
          <TextInput value={text} onChangeText={setText} placeholder="월 예산 (원)" keyboardType="numeric" style={styles.input} />
          {error && <Text style={styles.error}>{error}</Text>}
          <View style={styles.actions}>
            <AppButton title="저장" color={colors.primary} onPress={save} />
            <AppButton title="취소" color={colors.textMuted} onPress={() => setEditing(false)} />
          </View>
        </View>
      ) : (
        <AppButton title={budget ? '예산 수정' : '예산 설정'} color={colors.primary} onPress={startEditing} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, gap: 12 },
  title: { fontSize: 18, fontWeight: '600', color: colors.text },
  body: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  info: { flex: 1, gap: 4 },
  percent: { fontSize: 22, fontWeight: '600' },
  label: { color: colors.textMuted, fontSize: 14 },
  remaining: { fontSize: 16, fontWeight: '600' },
  caption: { color: colors.textSubtle, fontSize: 12 },
  form: { gap: 10, backgroundColor: colors.surfaceMuted, padding: 14, borderRadius: radius.card },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 12, padding: 12 },
  error: { color: colors.expense },
  actions: { flexDirection: 'row', gap: 12, justifyContent: 'center' },
});
