import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { money } from '@/components/Money';
import { Text } from '@/components/Text';
import { colors, radius } from '@/constants/theme';
import { formatFlowTick, type DailyFlow } from '@/lib/analysis';
import { formatAxisAmount } from '@/lib/format';

const HEIGHT = 150;
const PAD = { top: 26, right: 10, bottom: 8, left: 10 };
// 화면 좌우 여백(20)과 카드 안쪽 여백(20)을 뺀 값. 카드 너비를 따로 재지 않아도 되도록 창 너비에서 계산한다.
const CARD_INSET = 80;
const TICK_WIDTH = 44;
const PEAK_LABEL_WIDTH = 92;

/**
 * 지출 흐름 카드: 날짜마다 그날 얼마를 썼는지를 잇는 꺾은선(누적이 아님). 지출한 날에 점을 찍고,
 * 하루 평균을 점선으로 깔아 "이날이 평소보다 많았는지" 기준을 주며, 가장 많이 쓴 날은 큰 점과 라벨로 강조한다.
 * x축은 월/일(11/1·11/10·11/20·마지막 날)이고 이번 달은 오늘까지만 그린다.
 */
export function SpendingFlowChart({ flow }: { flow: DailyFlow }) {
  const { width: windowWidth } = useWindowDimensions();
  const width = Math.max(windowWidth - CARD_INSET, 120);
  const plotWidth = width - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;

  const x = (day: number) => PAD.left + ((day - 1) / Math.max(flow.domainEnd - 1, 1)) * plotWidth;
  const y = (value: number) => PAD.top + (1 - value / flow.max) * plotHeight;
  const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
  const spendDays = flow.points.filter((p) => p.value > 0);

  return (
    <View style={styles.card} testID="analysis-flow">
      <View style={styles.header}>
        <Text style={styles.title}>지출 흐름</Text>
        <Text style={styles.caption}>일별</Text>
      </View>

      <View style={styles.legend}>
        <View style={styles.legendItem} testID="flow-legend-daily">
          <View style={[styles.swatch, styles.swatchDaily]} />
          <Text style={styles.legendLabel}>하루 지출</Text>
        </View>
        <View style={styles.legendItem} testID="flow-legend-average">
          <Svg width={20} height={4} testID="flow-legend-average-swatch">
            <Line x1={0} x2={20} y1={2} y2={2} stroke={colors.textMuted} strokeWidth={2} strokeDasharray="5 3" />
          </Svg>
          <Text style={styles.legendLabel}>하루 평균</Text>
          <Text style={styles.legendValue}>{money(flow.average)}</Text>
        </View>
      </View>

      <View style={styles.chart}>
        <Svg width={width} height={HEIGHT}>
          {/* 가로 눈금: 맨 아래(0)와 중간, 맨 위(최대) */}
          {[0, 0.5, 1].map((ratio) => (
            <Line key={ratio} x1={PAD.left} x2={width - PAD.right} y1={y(flow.max * ratio)} y2={y(flow.max * ratio)} stroke={colors.border} strokeWidth={1} />
          ))}
          {/* 하루 평균 점선 */}
          {flow.average > 0 && (
            <Line testID="flow-average-line" x1={PAD.left} x2={width - PAD.right} y1={y(flow.average)} y2={y(flow.average)} stroke={colors.textMuted} strokeWidth={2} strokeDasharray="6 4" />
          )}
          {flow.points.length > 1 && (
            <Polyline
              testID="flow-line"
              points={flow.points.map((p) => `${x(p.day)},${y(p.value)}`).join(' ')}
              fill="none"
              stroke={colors.primary}
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {spendDays.map((p) => (
            <Circle key={p.day} testID={`flow-dot-${p.day}`} cx={x(p.day)} cy={y(p.value)} r={flow.peak?.day === p.day ? 5.5 : 3} fill={colors.primary} stroke={colors.surface} strokeWidth={flow.peak?.day === p.day ? 2 : 1} />
          ))}
        </Svg>

        {/* 최대값 눈금 라벨과 가장 많이 쓴 날 라벨. SVG 글자 대신 일반 텍스트로 올려 폰트와 테스트를 단순하게 한다. */}
        <Text style={styles.maxLabel} testID="flow-max-label">{formatAxisAmount(flow.max)}</Text>
        {flow.average > 0 && (
          <Text testID="flow-average-label" style={[styles.averageLabel, { top: Math.max(y(flow.average) - 18, 0) }]}>
            평균 {formatAxisAmount(flow.average)}
          </Text>
        )}
        {flow.peak && (
          <Text
            testID="flow-peak-label"
            style={[styles.peakLabel, { left: clamp(x(flow.peak.day) - PEAK_LABEL_WIDTH / 2, 0, width - PEAK_LABEL_WIDTH), top: Math.max(y(flow.peak.value) - 24, 0) }]}
          >
            {flow.peak.day}일 · {formatAxisAmount(flow.peak.value)}
          </Text>
        )}

        {/* x축 날짜 라벨: 11/1·11/10·11/20·마지막 날. 양 끝 라벨이 잘리지 않도록 가운데 정렬 위치를 안쪽으로 보정한다. */}
        <View style={[styles.ticks, { width }]}>
          {flow.ticks.map((day) => (
            <Text key={day} testID={`flow-tick-${day}`} style={[styles.tick, { left: clamp(x(day) - TICK_WIDTH / 2, 0, width - TICK_WIDTH) }]}>
              {formatFlowTick(flow.month, day)}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  title: { fontSize: 18, fontWeight: '600', color: colors.text },
  caption: { fontSize: 13, color: colors.textSubtle },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 16, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 20, borderRadius: 2 },
  swatchDaily: { height: 3, backgroundColor: colors.primary },
  legendLabel: { fontSize: 13, color: colors.textMuted },
  legendValue: { fontSize: 13, fontWeight: '600', color: colors.text },
  chart: { gap: 4 },
  maxLabel: { position: 'absolute', top: 2, left: 0, fontSize: 12, color: colors.textSubtle },
  averageLabel: { position: 'absolute', right: PAD.right, fontSize: 12, color: colors.textMuted },
  peakLabel: { position: 'absolute', width: PEAK_LABEL_WIDTH, textAlign: 'center', fontSize: 12, fontWeight: '600', color: colors.primary },
  ticks: { height: 18 },
  tick: { position: 'absolute', width: TICK_WIDTH, textAlign: 'center', fontSize: 12, color: colors.textMuted },
});
