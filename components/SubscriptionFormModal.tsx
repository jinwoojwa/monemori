import { useState } from 'react';
import { Alert, Modal, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { Toggle } from '@/components/Toggle';
import { CategoryIcon } from '@/components/CategoryIcon';
import { CategoryPickerModal } from '@/components/CategoryPickerModal';
import { DayPickerModal } from '@/components/DayPickerModal';
import { AmountField, FormSheet, FormTextInput, SelectField } from '@/components/FormParts';
import { EXPENSE_CATEGORIES } from '@/constants/categories';
import { colors } from '@/constants/theme';
import { formatAmountInput } from '@/lib/format';
import { addSubscription, deleteSubscription, updateSubscription } from '@/lib/repositories';
import { parseAmount, validateSubscriptionInput } from '@/lib/validation';
import type { Subscription } from '@/types/domain';

const DEFAULT_CATEGORY = '구독';

/** 고를 수 있는 카테고리: 지출 기본 카테고리. 이미 직접 입력돼 있던 카테고리의 고정지출을 수정할 때는 그것도 함께 보여 값이 사라지지 않게 한다. */
function categoryOptions(editing: Subscription | null): string[] {
  const names = EXPENSE_CATEGORIES.map((c) => c.name);
  if (editing && !names.includes(editing.category)) names.push(editing.category);
  return names;
}

/** 삭제 확인 Alert를 띄우고, 확인하면 고정지출을 지운 뒤 onDeleted를 부른다. */
export function confirmDeleteSubscription(item: Subscription, onDeleted: () => void) {
  Alert.alert('고정지출 삭제', `‘${item.name}’ 항목을 삭제할까요?\n삭제하면 되돌릴 수 없어요. 합계에서만 빼려면 수정 화면에서 ‘해지됨’으로 바꿔 주세요.`, [
    { text: '취소', style: 'cancel' },
    {
      text: '삭제',
      style: 'destructive',
      onPress: async () => {
        await deleteSubscription(item.id);
        onDeleted();
      },
    },
  ]);
}

/**
 * 고정지출(구독·통신비·보험료 등) 등록·수정 모달. editing이 있으면 수정 모드(값이 채워지고 삭제 버튼이 보인다).
 * 저장하거나 삭제하면 onChanged를 부른 뒤 닫는다. 폼은 열려 있을 때만 마운트되므로
 * 열릴 때마다 등록은 빈 폼으로, 수정은 해당 구독 값으로 시작한다.
 */
export function SubscriptionFormModal({
  visible,
  editing,
  onClose,
  onChanged,
}: {
  visible: boolean;
  editing: Subscription | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible && <SubscriptionForm key={editing?.id ?? 'new'} editing={editing} onClose={onClose} onChanged={onChanged} />}
    </Modal>
  );
}

function SubscriptionForm({ editing, onClose, onChanged }: { editing: Subscription | null; onClose: () => void; onChanged: () => void }) {
  const [name, setName] = useState(editing?.name ?? '');
  const [amount, setAmount] = useState(editing ? formatAmountInput(String(editing.amount)) : '');
  const [billingDay, setBillingDay] = useState<number | null>(editing?.billingDay ?? null);
  const [category, setCategory] = useState(editing?.category ?? DEFAULT_CATEGORY);
  // 사용 중/해지됨 상태. 수정 모달에서만 바꿀 수 있고(등록은 항상 사용 중), 저장할 때 다른 값과 함께 반영된다.
  const [isActive, setIsActive] = useState(editing?.isActive ?? true);
  const [dayOpen, setDayOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);

  async function save() {
    const input = { name, amount: parseAmount(amount) ?? 0, billingDay: billingDay ?? 0, category, isActive: editing ? isActive : undefined };
    const error = validateSubscriptionInput(input);
    if (error) {
      Alert.alert('입력을 확인해 주세요', error);
      return;
    }
    try {
      if (editing) await updateSubscription(editing.id, input);
      else await addSubscription(input);
    } catch (e) {
      Alert.alert('저장하지 못했습니다', e instanceof Error ? e.message : '알 수 없는 오류');
      return;
    }
    onChanged();
    onClose();
  }

  return (
    <FormSheet
      testID="subscription-form"
      title={editing ? '고정지출 수정' : '고정지출 등록'}
      onClose={onClose}
      submitLabel={editing ? '수정 완료' : '등록'}
      onSubmit={save}
      onDelete={
        editing
          ? () =>
              confirmDeleteSubscription(editing, () => {
                onChanged();
                onClose();
              })
          : undefined
      }
    >
      <FormTextInput value={name} onChangeText={setName} placeholder="이름 (예: 넷플릭스, 통신비)" autoFocus={!editing} accessibilityLabel="이름" />
      <AmountField value={amount} onChange={setAmount} placeholder="월 금액" />
      {/* 결제일과 카테고리는 한 줄 필드로 보여 주고, 누르면 시트에서 고른다. */}
      <SelectField label={billingDay ? `결제일 선택 열기, 현재 매월 ${billingDay}일` : '결제일 선택 열기'} onPress={() => setDayOpen(true)} testID="billing-day-field" muted={!billingDay}>
        {billingDay ? `매월 ${billingDay}일` : '결제일을 선택하세요'}
      </SelectField>
      <DayPickerModal visible={dayOpen} selected={billingDay} onSelect={setBillingDay} onClose={() => setDayOpen(false)} />
      <SelectField
        label={`카테고리 선택 열기, 현재 ${category}`}
        leading={<CategoryIcon name={category} type="expense" size={24} />}
        onPress={() => setCategoryOpen(true)}
        testID="category-field"
      >
        {category}
      </SelectField>
      <CategoryPickerModal
        visible={categoryOpen}
        type="expense"
        options={categoryOptions(editing)}
        selected={category}
        onSelect={setCategory}
        onClose={() => setCategoryOpen(false)}
      />
      {editing && (
        <View style={styles.statusRow} testID="status-row">
          <View style={styles.statusText}>
            <Text style={styles.statusTitle}>{isActive ? '사용 중' : '해지됨'}</Text>
            <Text style={styles.statusCaption}>해지하면 합계에서 빠지고 기록은 남아요.</Text>
          </View>
          <Toggle value={isActive} onValueChange={setIsActive} accessibilityLabel="사용 중" />
        </View>
      )}
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  statusText: { flex: 1, gap: 2 },
  statusTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  statusCaption: { fontSize: 13, color: colors.textMuted },
});
