/**
 * Finding and reading the backup (docs/01-ARCHITECTURE.md §2.1 steps 1–2, D-01, D-38). Node only. The backups
 * folder is read, never written (01 §5.4).
 *
 * The latest backup is the one whose INTERNAL `createdAt` is the most recent (the names of the automatic
 * backups rotate). It is read from the head of each file: the extension writes `format`, `version` and
 * `createdAt` first, so a few kilobytes decompressed are enough; a file written otherwise is decoded whole.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { constants, gunzipSync } from 'node:zlib';
import {
  BACKUP_EXTENSION,
  BACKUP_FORMAT,
  type Backup,
  BackupError,
  decodeBackup,
  READABLE_BACKUP_VERSIONS,
} from '../core/backup/backup.ts';

/** `%USERPROFILE%\Downloads\YT-Historian` ("Téléchargements" in the Explorer); never `YT-Historian-dev`. */
export function defaultBackupFolder(): string {
  return join(homedir(), 'Downloads', 'YT-Historian');
}

export const INGEST_ERROR_CODES = [
  'missing_folder',
  'empty_folder',
  'no_readable_backup',
  'missing_file',
  'unreadable',
  'unsupported_version',
  'invalid',
  /** A file of the Data API's cache cannot be read (P7): nothing is asked again in its place. */
  'api_cache',
] as const;
export type IngestErrorCode = (typeof INGEST_ERROR_CODES)[number];

/** A preparation error, with a message in French for the console. */
export class IngestError extends Error {
  override name = 'IngestError';
  readonly code: IngestErrorCode;

  constructor(code: IngestErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

/** The first fields of a backup. */
export type BackupHead = { format: string; version: number; createdAt: string };

const HEAD_BYTES = 64 * 1024;
const HEAD_RE =
  /^\s*\{\s*"format"\s*:\s*"([^"]*)"\s*,\s*"version"\s*:\s*(\d+)\s*,\s*"createdAt"\s*:\s*"([^"]*)"/;

/** `format`, `version` and `createdAt` of a backup file's bytes; null when it is not a readable backup. */
export function readBackupHead(bytes: Uint8Array): BackupHead | null {
  try {
    const text = gunzipSync(bytes.subarray(0, HEAD_BYTES), { finishFlush: constants.Z_SYNC_FLUSH }).toString(
      'utf8',
    );
    const match = HEAD_RE.exec(text);
    if (match !== null) {
      return { format: match[1] as string, version: Number(match[2]), createdAt: match[3] as string };
    }
  } catch {
    return null;
  }
  // Fields in another order: decode the whole file.
  try {
    const json: unknown = JSON.parse(gunzipSync(bytes).toString('utf8'));
    if (typeof json !== 'object' || json === null) return null;
    const { format, version, createdAt } = json as Record<string, unknown>;
    if (typeof format !== 'string' || typeof version !== 'number' || typeof createdAt !== 'string')
      return null;
    return { format, version, createdAt };
  } catch {
    return null;
  }
}

export type BackupCandidate = {
  /** Full path. */
  path: string;
  name: string;
  head: BackupHead;
  bytes: Uint8Array;
};

export type BackupChoice = {
  chosen: BackupCandidate;
  /** Files of the folder left aside, with the reason (in French). */
  skipped: { name: string; reason: string }[];
};

/** The most recent backup of `folder` by its internal `createdAt`; throws IngestError. */
export function findLatestBackup(folder: string): BackupChoice {
  if (!existsSync(folder) || !statSync(folder).isDirectory()) {
    throw new IngestError(
      'missing_folder',
      `Dossier des sauvegardes introuvable : ${folder}. Activer la sauvegarde automatique de YT-Historian, ou désigner un fichier avec --backup.`,
    );
  }
  const names = readdirSync(folder)
    .filter((name) => name.endsWith(BACKUP_EXTENSION))
    .sort();
  if (names.length === 0) {
    throw new IngestError(
      'empty_folder',
      `Aucune sauvegarde (*${BACKUP_EXTENSION}) dans ${folder}. Lancer une sauvegarde depuis YT-Historian, ou désigner un fichier avec --backup.`,
    );
  }
  const skipped: BackupChoice['skipped'] = [];
  let chosen: BackupCandidate | undefined;
  for (const name of names) {
    const path = join(folder, name);
    const bytes = readFileSync(path);
    const head = readBackupHead(bytes);
    if (head === null || Number.isNaN(Date.parse(head.createdAt))) {
      skipped.push({ name, reason: 'fichier illisible (gzip ou JSON abîmé)' });
      continue;
    }
    if (head.format !== BACKUP_FORMAT) {
      skipped.push({ name, reason: 'pas une sauvegarde de YT-Historian' });
      continue;
    }
    if (chosen === undefined || Date.parse(head.createdAt) > Date.parse(chosen.head.createdAt)) {
      if (chosen !== undefined) skipped.push({ name: chosen.name, reason: 'plus ancienne' });
      chosen = { path, name, head, bytes };
    } else {
      skipped.push({ name, reason: 'plus ancienne' });
    }
  }
  if (chosen === undefined) {
    throw new IngestError(
      'no_readable_backup',
      `Aucune sauvegarde lisible dans ${folder} : ${skipped.map((file) => `${file.name} (${file.reason})`).join(', ')}.`,
    );
  }
  return { chosen, skipped };
}

/** A backup designated by `--backup`; throws IngestError. */
export function readBackupCandidate(path: string): BackupCandidate {
  if (!existsSync(path) || !statSync(path).isFile()) {
    throw new IngestError('missing_file', `Sauvegarde introuvable : ${path}.`);
  }
  const bytes = readFileSync(path);
  const head = readBackupHead(bytes);
  if (head === null) {
    throw new IngestError('unreadable', `${basename(path)} : fichier illisible (gzip ou JSON abîmé).`);
  }
  return { path, name: basename(path), head, bytes };
}

export function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Decodes and validates the whole backup; throws IngestError with a message in French. */
export async function decodeBackupFile(candidate: BackupCandidate): Promise<Backup> {
  try {
    return await decodeBackup(candidate.bytes);
  } catch (error) {
    if (!(error instanceof BackupError)) throw error;
    const name = candidate.name;
    switch (error.code) {
      case 'unsupported_version':
        throw new IngestError(
          'unsupported_version',
          `${name} : format de sauvegarde en version ${candidate.head.version}, inconnu (versions lues : ${READABLE_BACKUP_VERSIONS.join(', ')}). YT-Historian a changé son format : mettre à jour la copie des schémas (docs/04-SOURCES.md §5).`,
        );
      case 'invalid':
        throw new IngestError(
          'invalid',
          `${name} : sauvegarde invalide, aucun dataset écrit. Détail : ${error.message}`,
        );
      case 'not_a_backup':
        throw new IngestError('unreadable', `${name} : pas une sauvegarde de YT-Historian.`);
      default:
        throw new IngestError('unreadable', `${name} : fichier illisible (gzip ou JSON abîmé).`);
    }
  }
}
