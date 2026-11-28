import { useState } from 'react';
import { Alert, Modal } from 'react-native';
import { CategoryIcon } from '@/components/CategoryIcon';
import { CategoryPickerModal } from '@/components/CategoryPickerModal';
import { DayPickerModal } from '@/components/DayPickerModal';
import { AmountField, FormSheet, FormTextInput, SelectField } from '@/components/FormParts';
import { EXPENSE_CATEGORIES } from '@/constants/categories';
import { formatAmountInput } from '@/lib/format';
import { addSubscription, deleteSubscription, updateSubscription } from '@/lib/repositories';
import { parseAmount, validateSubscriptionInput } from '@/lib/validation';
import type { Subscription } from '@/types/domain';

const DEFAULT_CATEGORY = '구독';

/** 고를 수 있는 카테고리: 지출 기본 카테고리. 이미 직접 입력돼 있던 카테고리의 구독을 수정할 때는 그것도 함께 보여 값이 사라지지 않게 한다. */
function categoryOptions(editing: Subscription | null): string[] {
  const names = EXPENSE_CATEGORIES.map((c) => c.name);
  if (editing && !names.includes(editing.category)) names.push(editing.category);
  return names;
}

/** 삭제 확인 Alert를 띄우고, 확인하면 구독을 지운 뒤 onDeleted를 부른다. */
export function confirmDeleteSubscription(item: Subscription, onDeleted: () => void) {
  Alert.alert('구독 삭제', `${item.name}을(를) 삭제할까요? 해지만 하려면 ‘해지’를 눌러 주세요.`, [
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
 * 구독 등록·수정 모달. editing이 있으면 수정 모드(값이 채워지고 삭제 버튼이 보인다).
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
  const [dayOpen, setDayOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);

  async function save() {
    const input = { name, amount: parseAmount(amount) ?? 0, billingDay: billingDay ?? 0, category };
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
      title={editing ? '구독 수정' : '구독 등록'}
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
      <FormTextInput value={name} onChangeText={setName} placeholder="이름 (예: 넷플릭스)" autoFocus={!editing} accessibilityLabel="구독 이름" />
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
    </FormSheet>
  );
}
