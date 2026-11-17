import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Money } from '@/components/Money';
import { Screen } from '@/components/Screen';
import { listSubscriptions } from '@/lib/repositories';
import type { Subscription } from '@/types/domain';

export default function SubscriptionsScreen() {
  const [items, setItems] = useState<Subscription[]>([]);
  useFocusEffect(useCallback(() => { listSubscriptions().then(setItems); }, []));
  return <Screen>
    <Text style={styles.heading}>정기 구독</Text>
    <Text style={styles.description}>다음 단계에서 추가·수정·해지 화면을 연결합니다. 현재는 저장된 구독을 표시합니다.</Text>
    {items.length === 0 ? <View style={styles.empty}><Text style={styles.emptyTitle}>등록된 구독이 없습니다</Text><Text>넷플릭스, 통신비처럼 매달 나가는 비용을 등록해 보세요.</Text></View> : items.map((item) => <View key={item.id} style={styles.item}><View><Text style={styles.name}>{item.name}</Text><Text style={styles.day}>매월 {item.billingDay}일 · {item.category}</Text></View><Money value={item.amount} style={styles.amount} /></View>)}
  </Screen>;
}
const styles = StyleSheet.create({ heading: { fontSize: 22, fontWeight: '700' }, description: { color: '#667085', lineHeight: 20 }, empty: { padding: 20, borderRadius: 12, backgroundColor: '#F2F4F7', gap: 6 }, emptyTitle: { fontWeight: '700' }, item: { padding: 16, borderWidth: 1, borderColor: '#EAECF0', borderRadius: 12, flexDirection: 'row', justifyContent: 'space-between' }, name: { fontSize: 16, fontWeight: '700' }, day: { color: '#667085', marginTop: 4 }, amount: { fontSize: 16, fontWeight: '700' } });
