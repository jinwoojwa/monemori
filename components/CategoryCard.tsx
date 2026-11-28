import { StyleSheet, View } from 'react-native';
import { CategoryIcon } from '@/components/CategoryIcon';
import { SegmentedDonut } from '@/components/Charts';
import { money } from '@/components/Money';
import { Text } from '@/components/Text';
import { colors, radius } from '@/constants/theme';
import type { CategorySummary } from '@/lib/analysis';

/** 칸 순서대로 모카 5단계를 쓰고, "그 외" 묶음은 회색을 쓴다. */
function sliceColor(index: number, isOther: boolean) {
  return isOther ? colors.chartCategoryOther : colors.chartCategory[index % colors.chartCategory.length];
}

/**
 * 카테고리 카드: 한 달 지출을 카테고리별 도넛과 TOP 5 목록으로 보여 준다(상위 5개, 나머지는 "그 외").
 * 목록에는 비율·금액과, 그 카테고리 지출 중 아쉬웠던 지출의 비중(있을 때만)을 함께 적는다.
 */
export function CategoryCard({ summary }: { summary: CategorySummary }) {
  const { slices, categoryCount } = summary;
  const top = slices[0];
  return (
    <View style={styles.card} testID="analysis-category">
      <View style={styles.header}>
        <Text style={styles.title}>카테고리</Text>
        <Text style={styles.caption}>{categoryCount}개 카테고리</Text>
      </View>

      <View style={styles.donutWrap}>
        <SegmentedDonut segments={slices.map((s, i) => ({ key: String(i), ratio: s.total / summary.total, color: sliceColor(i, s.isOther) }))}>
          <Text style={styles.centerLabel}>가장 많이 쓴 곳</Text>
          <Text style={styles.centerName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} testID="category-donut-top">
            {top.name}
          </Text>
          <Text style={styles.centerPercent}>{top.percent}%</Text>
        </SegmentedDonut>
      </View>

      <View style={styles.list}>
        {slices.map((slice, i) => (
          <View key={slice.name} style={styles.row} testID={`category-row-${slice.name}`}>
            <View style={[styles.dot, { backgroundColor: sliceColor(i, slice.isOther) }]} />
            {slice.isOther ? null : <CategoryIcon name={slice.name} type="expense" size={28} />}
            <View style={styles.rowBody}>
              <Text style={styles.rowName} numberOfLines={1}>
                {slice.isOther ? `그 외 ${slice.categoryCount}개` : slice.name}
              </Text>
              {slice.regretTotal > 0 && (
                <Text style={styles.regret} testID={`category-regret-${slice.name}`}>
                  아쉬운 지출 {money(slice.regretTotal)}
                </Text>
              )}
            </View>
            <View style={styles.rowValue}>
              <Text style={styles.rowAmount} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {money(slice.total)}
              </Text>
              <Text style={styles.rowPercent}>{slice.percent}%</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  title: { fontSize: 18, fontWeight: '600', color: colors.text },
  caption: { fontSize: 13, color: colors.textSubtle },
  donutWrap: { alignItems: 'center' },
  centerLabel: { fontSize: 12, color: colors.textMuted },
  centerName: { maxWidth: 80, fontSize: 16, fontWeight: '600', color: colors.text, marginTop: 2 },
  centerPercent: { fontSize: 14, fontWeight: '600', color: colors.primary },
  list: { gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  rowBody: { flex: 1, gap: 2 },
  rowName: { fontSize: 15, fontWeight: '600', color: colors.text },
  regret: { fontSize: 12, color: colors.expense },
  rowValue: { alignItems: 'flex-end', gap: 2, maxWidth: 120 },
  rowAmount: { fontSize: 15, fontWeight: '600', color: colors.text },
  rowPercent: { fontSize: 12, color: colors.textMuted },
});
