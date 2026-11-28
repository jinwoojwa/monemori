import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { AppButton } from '@/components/AppButton';
import { Text, TextInput } from '@/components/Text';
import { Money } from '@/components/Money';
import { Screen } from '@/components/Screen';
import {
  addSubscription,
  deleteSubscription,
  listSubscriptions,
  setSubscriptionActive,
  updateSubscription,
} from '@/lib/repositories';
import { parseAmount, validateSubscriptionInput } from '@/lib/validation';
import type { Subscription } from '@/types/domain';
import { colors, radius } from '@/constants/theme';

export default function SubscriptionsScreen() {
  const [items, setItems] = useState<Subscription[]>([]);

  // 입력 폼 (editingId가 있으면 수정 모드)
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [billingDay, setBillingDay] = useState('');
  const [category, setCategory] = useState('');

  const load = useCallback(() => {
    listSubscriptions().then(setItems);
  }, []);
  useFocusEffect(load);

  function resetForm() {
    setEditingId(null);
    setName('');
    setAmount('');
    setBillingDay('');
    setCategory('');
  }

  async function save() {
    const day = billingDay.trim() === '' ? 0 : Number(billingDay);
    const input = { name, amount: parseAmount(amount) ?? 0, billingDay: day, category };
    const error = validateSubscriptionInput(input);
    if (error) {
      Alert.alert('입력을 확인해 주세요', error);
      return;
    }
    try {
      if (editingId === null) await addSubscription(input);
      else await updateSubscription(editingId, input);
    } catch (e) {
      Alert.alert('저장하지 못했습니다', e instanceof Error ? e.message : '알 수 없는 오류');
      return;
    }
    resetForm();
    load();
  }

  function startEdit(item: Subscription) {
    setEditingId(item.id);
    setName(item.name);
    setAmount(String(item.amount));
    setBillingDay(String(item.billingDay));
    setCategory(item.category);
  }

  async function toggleActive(item: Subscription) {
    await setSubscriptionActive(item.id, !item.isActive);
    load();
  }

  function confirmDelete(item: Subscription) {
    Alert.alert('구독 삭제', `${item.name}을(를) 삭제할까요? 해지만 하려면 ‘해지’를 눌러 주세요.`, [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          await deleteSubscription(item.id);
          if (editingId === item.id) resetForm();
          load();
        },
      },
    ]);
  }

  return (
    <Screen>
      <Text style={styles.heading}>{editingId === null ? '정기 구독 등록' : '구독 수정'}</Text>
      <View style={styles.form}>
        <TextInput value={name} onChangeText={setName} placeholder="이름 (예: 넷플릭스)" style={styles.input} />
        <TextInput value={amount} onChangeText={setAmount} placeholder="월 금액" keyboardType="numeric" style={styles.input} />
        <TextInput value={billingDay} onChangeText={setBillingDay} placeholder="결제일 (1~31)" keyboardType="numeric" style={styles.input} />
        <TextInput value={category} onChangeText={setCategory} placeholder="카테고리 (비우면 ‘구독’)" style={styles.input} />
        <AppButton title={editingId === null ? '등록' : '수정 완료'} onPress={save} />
        {editingId !== null && <AppButton title="취소" color={colors.textMuted} onPress={resetForm} />}
      </View>

      <Text style={styles.subheading}>구독 목록</Text>
      {items.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>등록된 구독이 없습니다</Text>
          <Text>넷플릭스, 통신비처럼 매달 나가는 비용을 등록해 보세요.</Text>
        </View>
      ) : (
        items.map((item) => (
          <Pressable key={item.id} onPress={() => startEdit(item)} onLongPress={() => confirmDelete(item)} style={[styles.item, !item.isActive && styles.itemInactive]}>
            <View style={styles.itemMain}>
              <Text style={[styles.name, !item.isActive && styles.muted]}>{item.name}{item.isActive ? '' : ' (해지됨)'}</Text>
              <Text style={styles.day}>매월 {item.billingDay}일 · {item.category}</Text>
            </View>
            <View style={styles.itemSide}>
              <Money value={item.amount} style={[styles.amount, !item.isActive && styles.muted]} />
              <View style={styles.actions}>
                <Pressable onPress={() => toggleActive(item)} hitSlop={8}>
                  <Text style={styles.action}>{item.isActive ? '해지' : '재개'}</Text>
                </Pressable>
                <Pressable onPress={() => confirmDelete(item)} hitSlop={8}>
                  <Text style={styles.delete}>삭제</Text>
                </Pressable>
              </View>
            </View>
          </Pressable>
        ))
      )}
      {items.length > 0 && <Text style={styles.hint}>항목을 누르면 수정, ‘해지’는 합계에서만 제외하고 기록은 남깁니다.</Text>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 22, fontWeight: '600' },
  subheading: { fontSize: 18, fontWeight: '600' },
  form: { gap: 10, backgroundColor: colors.surfaceMuted, padding: 14, borderRadius: radius.card },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 12, padding: 12 },
  empty: { padding: 20, borderRadius: radius.card, backgroundColor: colors.surfaceMuted, gap: 6 },
  emptyTitle: { fontWeight: '600' },
  item: { padding: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, flexDirection: 'row', justifyContent: 'space-between' },
  itemInactive: { backgroundColor: colors.surfaceMuted },
  itemMain: { flex: 1, paddingRight: 12 },
  itemSide: { alignItems: 'flex-end', gap: 6 },
  actions: { flexDirection: 'row', gap: 12 },
  name: { fontSize: 16, fontWeight: '600' },
  muted: { color: colors.textSubtle },
  day: { color: colors.textMuted, marginTop: 4 },
  amount: { fontSize: 16, fontWeight: '600' },
  action: { color: colors.primary, fontSize: 12 },
  delete: { color: colors.expense, fontSize: 12 },
  hint: { color: colors.textSubtle, fontSize: 12 },
});
