import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import Svg, { Circle } from 'react-native-svg';
import { colors } from '@/constants/theme';
import { barRatio, maxOf } from '@/lib/chart';
import type { MonthlyTotal } from '@/types/domain';

/** 가로 막대. ratio는 0~1. */
export function HorizontalBar({ ratio, color }: { ratio: number; color: string }) {
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.round(ratio * 100)}%`, backgroundColor: color }]} />
    </View>
  );
}

const CHART_HEIGHT = 120;

/** 월별 수입·지출 세로 막대. 막대를 누르면 해당 월을 선택한다. */
export function MonthlyTrendChart({
  data,
  selectedMonth,
  onSelect,
}: {
  data: MonthlyTotal[];
  selectedMonth: string;
  onSelect: (month: string) => void;
}) {
  const max = maxOf(data.flatMap((d) => [d.income, d.expense]));
  return (
    <View>
      <View style={styles.legend}>
        <Legend color={INCOME_COLOR} label="수입" />
        <Legend color={EXPENSE_COLOR} label="지출" />
      </View>
      <View style={styles.chart}>
        {data.map((d) => {
          const selected = d.month === selectedMonth;
          return (
            <Pressable
              key={d.month}
              onPress={() => onSelect(d.month)}
              style={[styles.column, selected && styles.columnSelected]}
              accessibilityLabel={`${d.month} 수입 ${d.income}원 지출 ${d.expense}원`}
            >
              <View style={styles.bars}>
                <View style={[styles.bar, { height: Math.max(barRatio(d.income, max) * CHART_HEIGHT, d.income > 0 ? 2 : 0), backgroundColor: INCOME_COLOR }]} />
                <View style={[styles.bar, { height: Math.max(barRatio(d.expense, max) * CHART_HEIGHT, d.expense > 0 ? 2 : 0), backgroundColor: EXPENSE_COLOR }]} />
              </View>
              <Text style={[styles.label, selected && styles.labelSelected]}>{Number(d.month.slice(5))}월</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

/** 도넛 차트. ratio는 0~1이며 12시 방향부터 시계 방향으로 채운다. 가운데에 children을 그린다. */
export function DonutChart({
  ratio,
  color,
  trackColor = colors.border,
  size = 160,
  strokeWidth = 18,
  children,
}: {
  ratio: number;
  color: string;
  trackColor?: string;
  size?: number;
  strokeWidth?: number;
  children?: ReactNode;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = Math.min(Math.max(ratio, 0), 1) * circumference;
  const center = size / 2;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={center} cy={center} r={radius} stroke={trackColor} strokeWidth={strokeWidth} fill="none" />
        {filled > 0 && (
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${filled} ${circumference}`}
            fill="none"
            transform={`rotate(-90 ${center} ${center})`}
          />
        )}
      </Svg>
      <View style={styles.donutCenter} pointerEvents="none">{children}</View>
    </View>
  );
}

/** 여러 칸으로 나뉜 도넛. 각 칸의 ratio 합이 1이고, 12시 방향부터 시계 방향으로 이어서 채운다. 칸 사이에 작은 틈을 둔다. */
export function SegmentedDonut({
  segments,
  size = 140,
  strokeWidth = 22,
  children,
}: {
  segments: { key: string; ratio: number; color: string }[];
  size?: number;
  strokeWidth?: number;
  children?: ReactNode;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  const gap = segments.length > 1 ? 2 : 0;
  // 각 칸이 시작하는 위치(둘레 기준 길이)를 앞 칸들의 길이를 더해 미리 구한다.
  const lengths = segments.map((segment) => Math.max(segment.ratio * circumference, 0));
  const starts = lengths.map((_, i) => lengths.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        {segments.map((segment, i) => {
          const length = lengths[i];
          const start = starts[i];
          if (length <= 0) return null;
          return (
            <Circle
              key={segment.key}
              testID={`donut-segment-${segment.key}`}
              cx={center}
              cy={center}
              r={radius}
              stroke={segment.color}
              strokeWidth={strokeWidth}
              strokeDasharray={`${Math.max(length - gap, 0.5)} ${circumference}`}
              strokeDashoffset={-start}
              fill="none"
              transform={`rotate(-90 ${center} ${center})`}
            />
          );
        })}
      </Svg>
      <View style={styles.donutCenter} pointerEvents="none">{children}</View>
    </View>
  );
}

export const INCOME_COLOR = colors.chartIncome;
export const EXPENSE_COLOR = colors.primary;

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  legend: { flexDirection: 'row', gap: 12, marginBottom: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  legendText: { color: colors.textMuted, fontSize: 12 },
  chart: { flexDirection: 'row', justifyContent: 'space-between' },
  column: { flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: 8 },
  columnSelected: { backgroundColor: colors.surfaceMuted },
  bars: { height: CHART_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  bar: { width: 12, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  label: { marginTop: 6, color: colors.textMuted, fontSize: 12 },
  donutCenter: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  labelSelected: { color: colors.primary, fontWeight: '600' },
});
