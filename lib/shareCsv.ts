import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { CSV_BOM, transactionsToCsv } from '@/lib/csv';
import { listTransactionsForExport } from '@/lib/repositories';

export type ExportResult = { status: 'shared' | 'empty' | 'unsupported'; count: number };

/** 내역을 CSV 파일로 만들어 공유 시트로 내보낸다. month를 생략하면 전체 내역. */
export async function exportTransactionsCsv(fileName: string, month?: string): Promise<ExportResult> {
  // 웹에서는 로컬 파일 URI 공유를 지원하지 않는다 (모바일 우선).
  if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) return { status: 'unsupported', count: 0 };

  const transactions = await listTransactionsForExport(month);
  if (transactions.length === 0) return { status: 'empty', count: 0 };

  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete(); // create()는 파일이 이미 있으면 예외를 던진다
  file.create();
  await file.write(CSV_BOM + transactionsToCsv(transactions));
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: '내역 내보내기' });
  return { status: 'shared', count: transactions.length };
}
