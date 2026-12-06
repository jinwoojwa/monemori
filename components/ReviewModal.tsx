import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { CategoryIcon } from '@/components/CategoryIcon';
import { SatisfactionIcon } from '@/components/Icons';
import { money } from '@/components/Money';
import { Text } from '@/components/Text';
import { colors, radius } from '@/constants/theme';
import { countUnratedExpenses, listUnratedExpenses, setTransactionSatisfaction } from '@/lib/repositories';
import { SATISFACTIONS, SATISFACTION_LABELS } from '@/lib/satisfaction';
import type { Satisfaction, Transaction } from '@/types/domain';

/** 한 번에 보여 주는 지출 수. 다 평가하면 이어서 돌아보기로 다음 지출을 불러온다. */
const PAGE_SIZE = 20;

// 표정 색은 목록의 만족도 표시와 같다: 아쉬움 테라코타, 만족 세이지, 나머지는 회색.
const ICON_COLORS: Record<Satisfaction, string> = { 1: colors.expense, 2: colors.textMuted, 3: colors.income, 4: colors.textMuted };

/** 흐려질 때와 되돌릴 때 막이 나타나고 사라지는 시간(ms). 은은하게 보이도록 짧지 않게 둔다. */
const FADE_IN_MS = 260;
const FADE_OUT_MS = 220;

/** 평가하지 않은 지출 목록(최신순, 한 번에 PAGE_SIZE건)과 전체 건수. */
function fetchPage(month: string) {
  return Promise.all([listUnratedExpenses(month, PAGE_SIZE), countUnratedExpenses(month)]);
}

/** "2026-11-05" → "11월 5일" */
function shortDate(date: string) {
  return `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;
}

/**
 * 지출 돌아보기 시트: 선택한 달에 아직 평가하지 않은 지출을 최신순으로 한 줄씩 보여 주고,
 * 네 가지 만족도 버튼을 눌러 바로 평가한다(탭하는 즉시 저장). 평가한 줄은 사라지지 않고 흐려지며
 * 가운데에 `되돌리기`가 떠서, 잘못 눌렀으면 그 줄만 미평가로 되돌릴 수 있다.
 * 보이는 지출을 다 평가하고도 더 있으면 `이어서 돌아보기`로 다음 지출을 불러온다.
 * 닫을 때 onClose를 불러 분석 화면이 새로 불러오게 한다.
 */
export function ReviewModal({ visible, month, onClose }: { visible: boolean; month: string; onClose: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/* 열릴 때마다 새로 마운트해서 평가 횟수와 목록을 처음 상태로 시작한다. */}
      {visible && <ReviewSheet month={month} onClose={onClose} />}
    </Modal>
  );
}

function ReviewSheet({ month, onClose }: { month: string; onClose: () => void }) {
  const [items, setItems] = useState<Transaction[]>([]);
  // 이 목록을 불러온 시점의 평가하지 않은 지출 전체 건수. 지금 남은 건수는 여기서 이 목록에서 평가한 만큼 뺀다.
  const [remainingAtLoad, setRemainingAtLoad] = useState(0);
  const [loaded, setLoaded] = useState(false);
  // 이 목록에서 평가한 지출(id → 만족도). 흐리게 보여 주고 되돌릴 수 있다.
  const [ratings, setRatings] = useState<Record<number, Satisfaction>>({});
  // 되돌리는 중인 줄(id → 직전 만족도). 막이 서서히 사라질 때까지 남겨 둔다.
  const [fading, setFading] = useState<Record<number, Satisfaction>>({});
  // 이어서 돌아보기로 넘어가기 전의 목록에서 평가한 건수.
  const [ratedBefore, setRatedBefore] = useState(0);

  const apply = useCallback(([list, count]: [Transaction[], number]) => {
    setItems(list);
    setRemainingAtLoad(count);
    setLoaded(true);
  }, []);

  useEffect(() => {
    let active = true;
    fetchPage(month).then((page) => {
      if (active) apply(page);
    });
    return () => {
      active = false;
    };
  }, [month, apply]);

  const ratingsInList = Object.keys(ratings).length;
  const remaining = remainingAtLoad - ratingsInList;
  const ratedTotal = ratedBefore + ratingsInList;
  // 보이는 지출을 모두 평가했는데 더 남아 있으면 이어서 불러올 수 있다.
  const hasMore = remaining > 0 && items.length > 0 && ratingsInList === items.length;

  async function rate(item: Transaction, value: Satisfaction) {
    await setTransactionSatisfaction(item.id, value);
    setFading(({ [item.id]: _fading, ...rest }) => rest);
    setRatings((current) => ({ ...current, [item.id]: value }));
  }

  async function undo(item: Transaction) {
    const previous = ratings[item.id];
    await setTransactionSatisfaction(item.id, null);
    setRatings(({ [item.id]: _removed, ...rest }) => rest);
    if (previous !== undefined) setFading((current) => ({ ...current, [item.id]: previous }));
  }

  function gone(id: number) {
    setFading(({ [id]: _gone, ...rest }) => rest);
  }

  async function loadMore() {
    setRatedBefore((n) => n + ratingsInList);
    setRatings({});
    setFading({});
    apply(await fetchPage(month));
  }

  return (
    <View style={styles.root} testID="review-modal">
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="돌아보기 닫기" />
      <View style={styles.panel}>
        <Text style={styles.title}>지출 돌아보기</Text>
        {loaded && remaining > 0 && (
          <Text style={styles.sub} testID="review-remaining">
            {Number(month.slice(5))}월에 평가하지 않은 지출 {remaining}건 · 이번에 {ratedTotal}건 평가했어요
          </Text>
        )}

        {loaded && remaining === 0 && (
          <View style={styles.done} testID="review-done">
            <Text style={styles.doneTitle}>모두 돌아봤어요</Text>
            <Text style={styles.doneText}>{Number(month.slice(5))}월의 지출을 전부 평가했어요.</Text>
          </View>
        )}

        {items.length > 0 && (
          <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
            {items.map((item) => {
              const rated = ratings[item.id];
              const shown = rated ?? fading[item.id];
              return (
                <View key={item.id} style={styles.row} testID={`review-row-${item.id}`}>
                  <View style={styles.content} accessibilityElementsHidden={rated !== undefined} importantForAccessibility={rated !== undefined ? 'no-hide-descendants' : 'auto'}>
                    <View style={styles.info}>
                      <CategoryIcon name={item.category} type="expense" size={32} />
                      <View style={styles.infoText}>
                        <Text style={styles.category} numberOfLines={1}>
                          {item.category}
                        </Text>
                        <Text style={styles.meta} numberOfLines={1}>
                          {shortDate(item.occurredAt)}
                          {item.memo ? ` · ${item.memo}` : ''}
                        </Text>
                      </View>
                      <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                        {money(item.amount)}
                      </Text>
                    </View>
                    <View style={styles.buttons}>
                      {SATISFACTIONS.map((value) => (
                        <Pressable
                          key={value}
                          testID={`review-${item.id}-${value}`}
                          disabled={rated !== undefined}
                          onPress={() => rate(item, value)}
                          accessibilityRole="button"
                          accessibilityLabel={`${item.category} ${money(item.amount)} ${SATISFACTION_LABELS[value]}로 평가`}
                          style={styles.button}
                        >
                          <SatisfactionIcon value={value} color={ICON_COLORS[value]} size={22} />
                          <Text style={styles.buttonText} numberOfLines={2}>
                            {SATISFACTION_LABELS[value]}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>

                  {/* 평가한 줄: 반투명한 막으로 서서히 흐리게 덮고 가운데에 결과와 되돌리기를 보여 준다. 되돌리면 서서히 걷힌다. */}
                  {shown !== undefined && (
                    <RatedOverlay
                      testID={`review-overlay-${item.id}`}
                      undoTestID={`review-undo-${item.id}`}
                      label={`${SATISFACTION_LABELS[shown]}로 평가했어요`}
                      undoLabel={`${item.category} ${money(item.amount)} 평가 되돌리기`}
                      leaving={rated === undefined}
                      onUndo={() => undo(item)}
                      onGone={() => gone(item.id)}
                    />
                  )}
                </View>
              );
            })}
          </ScrollView>
        )}

        {hasMore && (
          <Pressable onPress={loadMore} accessibilityRole="button" accessibilityLabel="이어서 돌아보기" style={styles.more} testID="review-more">
            <Text style={styles.moreText}>이어서 돌아보기 (남은 {remaining}건)</Text>
          </Pressable>
        )}

        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="돌아보기 마치기" style={styles.close}>
          <Text style={styles.closeText}>마치기</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** 평가한 줄 위에 덮는 막. 나타날 때 서서히 흐려지고, leaving이 되면 서서히 사라진 뒤 onGone을 부른다. */
function RatedOverlay({ testID, undoTestID, label, undoLabel, leaving, onUndo, onGone }: { testID: string; undoTestID: string; label: string; undoLabel: string; leaving: boolean; onUndo: () => void; onGone: () => void }) {
  const [opacity] = useState(() => new Animated.Value(0));
  // onGone은 부모가 다시 그려질 때마다 새 함수라, 의존성에 넣어 애니메이션이 다시 시작되지 않도록 최신 값만 들고 있는다.
  const onGoneRef = useRef(onGone);
  useEffect(() => {
    onGoneRef.current = onGone;
  });
  useEffect(() => {
    const animation = Animated.timing(opacity, { toValue: leaving ? 0 : 1, duration: leaving ? FADE_OUT_MS : FADE_IN_MS, easing: Easing.inOut(Easing.ease), useNativeDriver: true });
    animation.start(({ finished }) => {
      if (leaving && finished) onGoneRef.current();
    });
    return () => animation.stop();
  }, [leaving, opacity]);

  return (
    // 걷히는 동안에는 터치가 아래 버튼으로 가도록 막는다(바로 다시 평가할 수 있다).
    <Animated.View style={[styles.overlay, { opacity }]} pointerEvents={leaving ? 'none' : 'auto'} testID={testID}>
      <Text style={styles.overlayText}>{label}</Text>
      <Pressable onPress={onUndo} accessibilityRole="button" accessibilityLabel={undoLabel} style={styles.undoButton} testID={undoTestID}>
        <Text style={styles.undoButtonText}>되돌리기</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(43, 39, 36, 0.4)' },
  panel: { backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 32, gap: 14, maxHeight: '88%' },
  title: { fontSize: 18, fontWeight: '600', color: colors.text, textAlign: 'center' },
  sub: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
  scroll: { flexGrow: 0 },
  list: { gap: 10 },
  row: { borderRadius: radius.card / 1.5, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  content: { padding: 14, gap: 12 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  infoText: { flex: 1, gap: 2 },
  category: { fontSize: 15, fontWeight: '600', color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted },
  amount: { maxWidth: 110, fontSize: 15, fontWeight: '600', color: colors.text },
  buttons: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, minHeight: 62, paddingVertical: 8, paddingHorizontal: 2, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 12, backgroundColor: colors.surfaceMuted },
  buttonText: { fontSize: 11, color: colors.textStrong, textAlign: 'center' },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: `${colors.background}EB`, alignItems: 'center', justifyContent: 'center', gap: 10 },
  overlayText: { fontSize: 14, fontWeight: '600', color: colors.textStrong },
  undoButton: { paddingHorizontal: 16, height: 36, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  undoButtonText: { fontSize: 13, fontWeight: '600', color: colors.primary },
  done: { paddingVertical: 28, alignItems: 'center', gap: 6 },
  doneTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  doneText: { fontSize: 14, color: colors.textMuted },
  more: { height: 48, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  moreText: { fontSize: 15, fontWeight: '600', color: colors.primary },
  close: { height: 48, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 16, fontWeight: '600', color: colors.onPrimary },
});
