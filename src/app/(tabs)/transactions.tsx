import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Button, StyleSheet, Text, TextInput, View } from 'react-native';
import { Money } from '@/components/Money';
import { Screen } from '@/components/Screen';
import { addTransaction, listRecentTransactions } from '@/lib/repositories';
import type { Transaction, TransactionType } from '@/types/domain';

export default function TransactionsScreen() {
  const [items, setItems] = useState<Transaction[]>([]);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('식비');
  const [type, setType] = useState<TransactionType>('expense');
  const load = useCallback(() => { listRecentTransactions().then(setItems); }, []);
  useFocusEffect(load);

  async function save() {
    const parsed = Number(amount.replace(/,/g, ''));
    if (!Number.isSafeInteger(parsed) || parsed <= 0 || !category.trim()) {
      Alert.alert('금액과 카테고리를 확인해 주세요.'); return;
    }
    await addTransaction({ amount: parsed, type, category: category.trim(), occurredAt: new Date().toISOString().slice(0, 10) });
    setAmount(''); load();
  }

  return <Screen>
    <Text style={styles.heading}>수입 · 지출 기록</Text>
    <View style={styles.form}>
      <View style={styles.toggle}><Button title="지출" color={type === 'expense' ? '#BE3030' : '#98A2B3'} onPress={() => setType('expense')} /><Button title="수입" color={type === 'income' ? '#177245' : '#98A2B3'} onPress={() => setType('income')} /></View>
      <TextInput value={amount} onChangeText={setAmount} placeholder="금액" keyboardType="numeric" style={styles.input} />
      <TextInput value={category} onChangeText={setCategory} placeholder="카테고리" style={styles.input} />
      <Button title="저장" onPress={save} />
    </View>
    <Text style={styles.subheading}>최근 내역</Text>
    {items.length === 0 ? <Text style={styles.empty}>아직 기록이 없습니다.</Text> : items.map((item) => <View key={item.id} style={styles.item}><View><Text style={styles.category}>{item.category}</Text><Text style={styles.date}>{item.occurredAt}</Text></View><Money value={item.amount} style={{ color: item.type === 'income' ? '#177245' : '#BE3030', fontWeight: '700' }} /></View>)}
  </Screen>;
}
const styles = StyleSheet.create({ heading: { fontSize: 22, fontWeight: '700' }, form: { gap: 10, backgroundColor: '#F9FAFB', padding: 14, borderRadius: 12 }, toggle: { flexDirection: 'row', justifyContent: 'space-around' }, input: { backgroundColor: 'white', borderWidth: 1, borderColor: '#D0D5DD', borderRadius: 8, padding: 12 }, subheading: { fontSize: 18, fontWeight: '700' }, empty: { color: '#667085' }, item: { paddingVertical: 12, borderBottomWidth: 1, borderColor: '#EAECF0', flexDirection: 'row', justifyContent: 'space-between' }, category: { fontWeight: '600' }, date: { color: '#667085', marginTop: 3 } });
