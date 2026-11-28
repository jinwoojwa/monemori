import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CategoryIcon } from '@/components/CategoryIcon';
import { Fab, FAB_SPACE } from '@/components/Fab';
import { Money } from '@/components/Money';
import { Screen } from '@/components/Screen';
import { confirmDeleteSubscription, SubscriptionFormModal } from '@/components/SubscriptionFormModal';
import { Text } from '@/components/Text';
import { colors, radius } from '@/constants/theme';
import { fixedExpenseTotal, formatNextPaymentWhen, groupFixedExpenses, nextPayment, nextPaymentName } from '@/lib/fixedExpenses';
import { listSubscriptions } from '@/lib/repositories';
import type { Subscription } from '@/types/domain';

const GROUP_GAP = 28;

/** 고정지출 탭: 매달 나가는 구독·통신비·보험료·월세 등을 카테고리별로 묶어 보여 준다. (내부 이름은 subscriptions) */
export default function SubscriptionsScreen() {
  const [items, setItems] = useState<Subscription[]>([]);

  // 등록·수정 모달 (editing이 있으면 수정 모드)
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Subscription | null>(null);

  const load = useCallback(() => {
    listSubscriptions().then(setItems);
  }, []);
  useFocusEffect(load);

  function openAdd() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(item: Subscription) {
    setEditing(item);
    setFormOpen(true);
  }

  const activeCount = items.filter((item) => item.isActive).length;
  const next = nextPayment(items);

  return (
    <View style={styles.root}>
      <Screen>
        {items.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>등록된 고정지출이 없습니다</Text>
            <Text style={styles.emptyText}>통신비, 보험료, 넷플릭스처럼 매달 나가는 비용을 오른쪽 아래 + 버튼으로 등록해 보세요.</Text>
          </View>
        ) : (
          <>
            <View style={styles.summary} testID="fixed-summary">
              <View style={styles.summaryMain}>
                <Text style={styles.summaryLabel}>이번 달 고정지출</Text>
                <Money value={fixedExpenseTotal(items)} fit style={styles.summaryAmount} />
                <Text style={styles.summaryCaption}>활성 {activeCount}개</Text>
              </View>
              {/* 가장 가까운 다음 결제. 같은 날 여럿이면 금액이 가장 큰 항목 이름에 "외 N건"을 붙인다. 활성 항목이 없으면 숨긴다. */}
              {next && (
                <View style={styles.next} testID="next-payment">
                  <Text style={styles.nextLabel}>다음 결제</Text>
                  <Text style={styles.nextWhen}>{formatNextPaymentWhen(next)}</Text>
                  <Text style={styles.nextName} numberOfLines={1}>{nextPaymentName(next)}</Text>
                </View>
              )}
            </View>
            <View style={styles.groups} testID="fixed-groups">
            {groupFixedExpenses(items).map((group) => (
              <View key={group.category} style={styles.group} testID={`fixed-group-${group.category}`}>
                <View style={styles.groupHeader} testID={`fixed-group-header-${group.category}`}>
                  <CategoryIcon name={group.category} type="expense" size={24} />
                  <Text style={styles.groupTitle}>{group.category}</Text>
                  <Money value={group.total} style={styles.groupTotal} />
                </View>
                <View style={styles.card}>
                  {group.items.map((item, index) => (
                    <Pressable
                      key={item.id}
                      onPress={() => openEdit(item)}
                      onLongPress={() => confirmDeleteSubscription(item, load)}
                      style={[styles.item, index > 0 && styles.itemDivider, !item.isActive && styles.itemInactive]}
                    >
                      <View style={styles.itemMain}>
                        <Text style={[styles.name, !item.isActive && styles.muted]}>{item.name}</Text>
                        <Text style={styles.day}>매월 {item.billingDay}일</Text>
                      </View>
                      <View style={styles.itemSide}>
                        <Money value={item.amount} style={[styles.amount, !item.isActive && styles.muted]} />
                        {/* 해지·재개는 수정 모달에서 한다. 목록에는 상태만 보여 준다. */}
                        <Text style={[styles.status, !item.isActive && styles.muted]}>{item.isActive ? '사용 중' : '해지됨'}</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}
            </View>
            <Text style={styles.hint}>항목을 누르면 수정하거나 삭제할 수 있고, 길게 누르면 바로 삭제가 가능합니다. 해지는 수정 화면에서 할 수 있고, 합계에서만 빠지며 기록은 남습니다.</Text>
          </>
        )}
        {/* 플로팅 버튼에 마지막 항목이 가려지지 않도록 비워 둔다 */}
        <View style={{ height: FAB_SPACE }} />
      </Screen>

      <Fab label="고정지출 추가" onPress={openAdd} />

      <SubscriptionFormModal visible={formOpen} editing={editing} onClose={() => setFormOpen(false)} onChanged={load} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  empty: { padding: 20, borderRadius: radius.card, backgroundColor: colors.surfaceMuted, gap: 6 },
  emptyTitle: { fontWeight: '600', color: colors.text },
  emptyText: { color: colors.textMuted },
  summary: { padding: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, flexDirection: 'row', alignItems: 'center', gap: 16 },
  summaryMain: { flex: 1, gap: 6 },
  // 오른쪽 블록은 너비를 고정해 왼쪽 합계 금액과 겹치지 않게 하고, 합계보다 작은 글자로 시선이 합계에 먼저 가게 한다.
  next: { width: 104, alignItems: 'flex-end', gap: 4 },
  nextLabel: { fontSize: 13, color: colors.textMuted },
  nextWhen: { fontSize: 18, fontWeight: '600', color: colors.text },
  nextName: { maxWidth: '100%', fontSize: 13, color: colors.textMuted, textAlign: 'right' },
  summaryLabel: { fontSize: 14, color: colors.textMuted },
  summaryAmount: { fontSize: 26, fontWeight: '600', color: colors.text },
  summaryCaption: { fontSize: 13, color: colors.textSubtle },
  // 합계와 묶음 사이, 묶음과 묶음 사이를 넉넉히 띄운다. 묶음 제목과 카드는 한 덩어리라 조금만 띄운다.
  groups: { gap: GROUP_GAP, marginTop: 8 },
  group: { gap: 12 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  groupTitle: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.text },
  groupTotal: { fontSize: 15, color: colors.textMuted },
  // 한 카테고리의 항목은 카드 하나 안에 구분선으로 보여 준다.
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, overflow: 'hidden' },
  item: { paddingVertical: 17, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 12 },
  itemDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  itemInactive: { backgroundColor: colors.surfaceMuted },
  itemMain: { flex: 1 },
  itemSide: { alignItems: 'flex-end', gap: 6 },
  name: { fontSize: 16, fontWeight: '600', color: colors.text },
  muted: { color: colors.textSubtle },
  day: { color: colors.textMuted, marginTop: 4 },
  amount: { fontSize: 16, fontWeight: '600', color: colors.text },
  status: { color: colors.textMuted, fontSize: 12 },
  hint: { color: colors.textSubtle, fontSize: 12 },
});
