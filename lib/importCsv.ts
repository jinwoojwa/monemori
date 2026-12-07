import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { parseBackupCsv } from '@/lib/csv';
import { importBackup } from '@/lib/repositories';

export type ImportOutcome =
  | { status: 'unsupported' }
  | { status: 'canceled' }
  | { status: 'invalid'; errors: string[] }
  | { status: 'done'; imported: number; skipped: number; subscriptionsImported: number; subscriptionsSkipped: number };

/** CSV 파일을 골라 내역과 고정지출을 가져온다. 형식 오류가 하나라도 있으면 아무것도 가져오지 않는다. */
export async function pickAndImportBackupCsv(): Promise<ImportOutcome> {
  // 웹은 expo-file-system의 파일 읽기를 지원하지 않는다 (모바일 우선).
  if (Platform.OS === 'web') return { status: 'unsupported' };

  // 플랫폼마다 CSV의 MIME 타입이 달라 모든 파일을 허용하고 내용(첫 줄)으로 검증한다.
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (picked.canceled) return { status: 'canceled' };

  const text = await new File(picked.assets[0].uri).text();
  const { rows, subscriptions, errors } = parseBackupCsv(text);
  if (errors.length > 0) return { status: 'invalid', errors };

  const result = await importBackup(rows, subscriptions);
  return { status: 'done', ...result };
}
