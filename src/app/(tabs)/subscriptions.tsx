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
import { listSubscriptions, setSubscriptionActive } from '@/lib/repositories';
import type { Subscription } from '@/types/domain';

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

  async function toggleActive(item: Subscription) {
    await setSubscriptionActive(item.id, !item.isActive);
    load();
  }

  return (
    <View style={styles.root}>
      <Screen>
        {items.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>등록된 구독이 없습니다</Text>
            <Text style={styles.emptyText}>넷플릭스, 통신비처럼 매달 나가는 비용을 오른쪽 아래 + 버튼으로 등록해 보세요.</Text>
          </View>
        ) : (
          items.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => openEdit(item)}
              onLongPress={() => confirmDeleteSubscription(item, load)}
              style={[styles.item, !item.isActive && styles.itemInactive]}
            >
              <CategoryIcon name={item.category} type="expense" />
              <View style={styles.itemMain}>
                <Text style={[styles.name, !item.isActive && styles.muted]}>{item.name}{item.isActive ? '' : ' (해지됨)'}</Text>
                <Text style={styles.day}>매월 {item.billingDay}일 · {item.category}</Text>
              </View>
              <View style={styles.itemSide}>
                <Money value={item.amount} style={[styles.amount, !item.isActive && styles.muted]} />
                <Pressable onPress={() => toggleActive(item)} hitSlop={8}>
                  <Text style={styles.action}>{item.isActive ? '해지' : '재개'}</Text>
                </Pressable>
              </View>
            </Pressable>
          ))
        )}
        {items.length > 0 && <Text style={styles.hint}>항목을 누르면 수정하거나 삭제할 수 있고, 길게 누르면 바로 삭제가 가능합니다. ‘해지’는 합계에서만 제외하고 기록은 남깁니다.</Text>}
        {/* 플로팅 버튼에 마지막 항목이 가려지지 않도록 비워 둔다 */}
        <View style={{ height: FAB_SPACE }} />
      </Screen>

      <Fab label="구독 추가" onPress={openAdd} />

      <SubscriptionFormModal visible={formOpen} editing={editing} onClose={() => setFormOpen(false)} onChanged={load} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  empty: { padding: 20, borderRadius: radius.card, backgroundColor: colors.surfaceMuted, gap: 6 },
  emptyTitle: { fontWeight: '600', color: colors.text },
  emptyText: { color: colors.textMuted },
  item: { padding: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, flexDirection: 'row', alignItems: 'center', gap: 12 },
  itemInactive: { backgroundColor: colors.surfaceMuted },
  itemMain: { flex: 1 },
  itemSide: { alignItems: 'flex-end', gap: 6 },
  name: { fontSize: 16, fontWeight: '600', color: colors.text },
  muted: { color: colors.textSubtle },
  day: { color: colors.textMuted, marginTop: 4 },
  amount: { fontSize: 16, fontWeight: '600', color: colors.text },
  action: { color: colors.primary, fontSize: 12 },
  hint: { color: colors.textSubtle, fontSize: 12 },
});
