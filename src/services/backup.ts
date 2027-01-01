import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import type { BudgetState, UserPreferences } from "../state/types";
import { localDayKey } from "../utils/dates";
import { exportDatabaseToJSON, importDatabaseFromJSON } from "./database";

export type BackupSettings = { budget?: BudgetState; preferences?: UserPreferences };

/** Writes a backup file and opens the share sheet. Returns the file path when sharing is unavailable. */
export const shareBackup = async (settings: BackupSettings): Promise<string | null> => {
  const fileUri = `${FileSystem.documentDirectory}SpendWise_Backup_${localDayKey()}.json`;
  await FileSystem.writeAsStringAsync(fileUri, exportDatabaseToJSON(settings));
  if (!(await Sharing.isAvailableAsync())) return fileUri;
  await Sharing.shareAsync(fileUri);
  return null;
};

/** Lets the user pick a backup and restores it. Returns null if they cancel; throws if the file is unusable. */
export const pickAndRestoreBackup = async (): Promise<BackupSettings | null> => {
  const result = await DocumentPicker.getDocumentAsync({ type: "application/json", copyToCacheDirectory: true });
  if (result.canceled) return null;
  const json = await FileSystem.readAsStringAsync(result.assets[0].uri);
  return importDatabaseFromJSON(json) ?? {};
};
