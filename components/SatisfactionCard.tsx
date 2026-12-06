import { Pressable, StyleSheet, View } from 'react-native';
import { SatisfactionIcon } from '@/components/Icons';
import { money } from '@/components/Money';
import { Text } from '@/components/Text';
import { colors, radius } from '@/constants/theme';
import type { RatedLevel, SatisfactionSummary } from '@/lib/analysis';
import { SATISFACTION_LABELS } from '@/lib/satisfaction';

// 막대·범례 순서: 만족 → 보통 → 아쉬움. 색은 수입/지출에 쓰는 세이지·테라코타와 중립 회색을 그대로 쓴다.
const LEVELS: { level: RatedLevel; short: string; color: string }[] = [
  { level: 3, short: '만족', color: colors.income },
  { level: 2, short: '보통', color: colors.borderStrong },
  { level: 1, short: '아쉬움', color: colors.expense },
];

/**
 * 만족도 분석 카드: 평가한 지출의 만족/보통/아쉬움 금액 비율 막대, 아쉬운 지출 합계와 전체 지출 대비 비율,
 * 가장 아쉬운 카테고리, 아직 평가하지 않은 지출 안내. 평가한 지출이 없으면 막대 대신 안내만 보여 준다.
 */
export function SatisfactionCard({ summary, onReview }: { summary: SatisfactionSummary; onReview: () => void }) {
  const { rated, unavoidable, unrated, byLevel, topRegretCategory } = summary;
  return (
    <View style={styles.card} testID="analysis-satisfaction">
      <View style={styles.header}>
        <Text style={styles.title}>만족도</Text>
        {rated.count > 0 && <Text style={styles.caption}>평가한 지출 {rated.count}건 기준</Text>}
      </View>

      {rated.count === 0 ? (
        <Text style={styles.guide}>아직 평가한 지출이 없어요. 내역에서 지출을 눌러 만족도를 남기면 여기에 분석이 보여요.</Text>
      ) : (
        <>
          {/* 금액 비율 막대. 비율이 0인 구간은 그리지 않는다. */}
          <View style={styles.bar} testID="satisfaction-bar">
            {LEVELS.filter(({ level }) => byLevel[level].percent > 0).map(({ level, color }) => (
              <View
                key={level}
                testID={`satisfaction-bar-${level}`}
                accessibilityLabel={`${SATISFACTION_LABELS[level]} ${byLevel[level].percent}%`}
                style={{ flex: byLevel[level].percent, backgroundColor: color }}
              />
            ))}
          </View>
          <View style={styles.legend}>
            {LEVELS.map(({ level, short, color }) => (
              <View key={level} style={styles.legendItem} testID={`satisfaction-legend-${level}`}>
                <View style={styles.legendHead}>
                  <SatisfactionIcon value={level} color={color === colors.borderStrong ? colors.textSubtle : color} size={16} />
                  <Text style={styles.legendLabel}>{short}</Text>
                </View>
                <Text style={styles.legendPercent}>{byLevel[level].percent}%</Text>
                <Text style={styles.legendAmount} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{money(byLevel[level].total)}</Text>
              </View>
            ))}
          </View>

          {/* 범례에 아쉬움 금액이 이미 있어, 여기서는 가장 아쉬운 카테고리만 알려 준다. */}
          {byLevel[1].count > 0 && (
            <View style={styles.regret} testID="satisfaction-regret">
              {topRegretCategory && (
                <Text style={styles.regretSub}>가장 아쉬운 카테고리는 {topRegretCategory.category}({money(topRegretCategory.total)})예요</Text>
              )}
            </View>
          )}
        </>
      )}

      {unavoidable.count > 0 && (
        <Text style={styles.unavoidable} testID="satisfaction-unavoidable">
          어쩔 수 없는 지출 <Text style={styles.unavoidableValue}>{money(unavoidable.total)}</Text> ({unavoidable.count}건)은 위 비율에서 뺐어요.
        </Text>
      )}

      {unrated.count > 0 && (
        <View style={styles.unrated} testID="satisfaction-unrated">
          <Text style={styles.unratedText}>아직 평가하지 않은 지출 {unrated.count}건이 있어요.</Text>
          <Pressable onPress={onReview} accessibilityRole="button" accessibilityLabel="지출 돌아보기 열기" style={styles.reviewButton} testID="satisfaction-review-button">
            <Text style={styles.reviewButtonText}>돌아보기</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  title: { fontSize: 18, fontWeight: '600', color: colors.text },
  caption: { fontSize: 13, color: colors.textSubtle },
  guide: { fontSize: 14, color: colors.textMuted, lineHeight: 20 },
  bar: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', backgroundColor: colors.surfaceMuted, gap: 2 },
  legend: { flexDirection: 'row', gap: 8 },
  legendItem: { flex: 1, gap: 2 },
  legendHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendLabel: { fontSize: 13, color: colors.textMuted },
  legendPercent: { fontSize: 20, fontWeight: '600', color: colors.text },
  legendAmount: { fontSize: 13, color: colors.textMuted },
  regret: { gap: 4, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  regretSub: { fontSize: 14, color: colors.textMuted },
  unavoidable: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  unavoidableValue: { fontWeight: '600', color: colors.textStrong },
  unrated: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  unratedText: { flex: 1, fontSize: 13, color: colors.textSubtle, lineHeight: 18 },
  reviewButton: { paddingHorizontal: 14, height: 34, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  reviewButtonText: { fontSize: 13, fontWeight: '600', color: colors.onPrimary },
});
