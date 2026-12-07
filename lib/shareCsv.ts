import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { backupToCsv, CSV_BOM } from '@/lib/csv';
import { listSubscriptionsForExport, listTransactionsForExport } from '@/lib/repositories';

export type ExportResult = { status: 'shared' | 'empty' | 'unsupported'; count: number; subscriptionCount: number };

/**
 * 내역과 고정지출을 한 CSV 파일로 만들어 공유 시트로 내보낸다. month를 생략하면 전체 백업(모든 내역과 해지한 것까지의 고정지출),
 * 주면 그 달 내역과 그 달 합계에 들어가는 고정지출만 담는다.
 */
export async function exportBackupCsv(fileName: string, month?: string): Promise<ExportResult> {
  // 웹에서는 로컬 파일 URI 공유를 지원하지 않는다 (모바일 우선).
  if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) return { status: 'unsupported', count: 0, subscriptionCount: 0 };

  const [transactions, subscriptions] = await Promise.all([listTransactionsForExport(month), listSubscriptionsForExport(month)]);
  if (transactions.length === 0 && subscriptions.length === 0) return { status: 'empty', count: 0, subscriptionCount: 0 };

  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete(); // create()는 파일이 이미 있으면 예외를 던진다
  file.create();
  await file.write(CSV_BOM + backupToCsv(transactions, subscriptions));
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: '백업 내보내기' });
  return { status: 'shared', count: transactions.length, subscriptionCount: subscriptions.length };
}
