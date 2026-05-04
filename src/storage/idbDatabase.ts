import { openDB, IDBPDatabase } from 'idb';
import type { PortStateSnapshot, HistoricalTrend, Alert } from '../types';

const DB_NAME = 'DeepBerthDB';
const DB_VERSION = 1;

let dbInstance: IDBPDatabase | null = null;

export async function initDatabase(): Promise<IDBPDatabase> {
  if (dbInstance) return dbInstance;

  dbInstance = await openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('snapshots')) {
        const snapshotStore = db.createObjectStore('snapshots', { keyPath: 'id' });
        snapshotStore.createIndex('timestamp', 'timestamp', { unique: false });
      }

      if (!db.objectStoreNames.contains('trends')) {
        const trendsStore = db.createObjectStore('trends', { keyPath: 'id', autoIncrement: true });
        trendsStore.createIndex('timestamp', 'timestamp', { unique: false });
      }

      if (!db.objectStoreNames.contains('alerts')) {
        const alertsStore = db.createObjectStore('alerts', { keyPath: 'id' });
        alertsStore.createIndex('timestamp', 'timestamp', { unique: false });
        alertsStore.createIndex('severity', 'severity', { unique: false });
        alertsStore.createIndex('acknowledged', 'acknowledged', { unique: false });
      }

      if (!db.objectStoreNames.contains('containers')) {
        const containersStore = db.createObjectStore('containers', { keyPath: 'id' });
        containersStore.createIndex('status', 'status', { unique: false });
        containersStore.createIndex('currentLocation.blockId', 'currentLocation.blockId', { unique: false });
        containersStore.createIndex('attributes.isReefer', 'attributes.isReefer', { unique: false });
        containersStore.createIndex('attributes.isHazardous', 'attributes.isHazardous', { unique: false });
      }

      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    },
  });

  return dbInstance;
}

export function getDatabase(): IDBPDatabase | null {
  return dbInstance;
}

export async function closeDatabase(): Promise<void> {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

export async function saveSnapshot(snapshot: PortStateSnapshot): Promise<string> {
  const db = await initDatabase();
  return db.put('snapshots', snapshot) as Promise<string>;
}

export async function getSnapshot(id: string): Promise<PortStateSnapshot | undefined> {
  const db = await initDatabase();
  return db.get('snapshots', id);
}

export async function getSnapshotsByTimeRange(
  startTime: number,
  endTime: number
): Promise<PortStateSnapshot[]> {
  const db = await initDatabase();
  const tx = db.transaction('snapshots', 'readonly');
  const store = tx.store;
  const index = store.index('timestamp');

  const range = IDBKeyRange.bound(startTime, endTime);
  const results: PortStateSnapshot[] = [];

  let cursor = await index.openCursor(range);
  while (cursor) {
    results.push(cursor.value);
    cursor = await cursor.continue();
  }

  await tx.done;
  return results;
}

export async function getLatestSnapshot(): Promise<PortStateSnapshot | undefined> {
  const db = await initDatabase();
  const tx = db.transaction('snapshots', 'readonly');
  const store = tx.store;
  const index = store.index('timestamp');

  const cursor = await index.openCursor(null, 'prev');
  const result = cursor ? cursor.value : undefined;

  await tx.done;
  return result;
}

export async function deleteOldSnapshots(olderThan: number): Promise<number> {
  const db = await initDatabase();
  const tx = db.transaction('snapshots', 'readwrite');
  const store = tx.store;
  const index = store.index('timestamp');

  const range = IDBKeyRange.upperBound(olderThan);
  let count = 0;

  let cursor = await index.openCursor(range);
  while (cursor) {
    await cursor.delete();
    count++;
    cursor = await cursor.continue();
  }

  await tx.done;
  return count;
}

export async function saveTrend(trend: HistoricalTrend): Promise<number> {
  const db = await initDatabase();
  return db.put('trends', trend) as Promise<number>;
}

export async function getTrendsByTimeRange(
  startTime: number,
  endTime: number
): Promise<HistoricalTrend[]> {
  const db = await initDatabase();
  const tx = db.transaction('trends', 'readonly');
  const store = tx.store;
  const index = store.index('timestamp');

  const range = IDBKeyRange.bound(startTime, endTime);
  const results: HistoricalTrend[] = [];

  let cursor = await index.openCursor(range);
  while (cursor) {
    results.push(cursor.value);
    cursor = await cursor.continue();
  }

  await tx.done;
  return results;
}

export async function saveAlert(alert: Alert): Promise<string> {
  const db = await initDatabase();
  return db.put('alerts', alert) as Promise<string>;
}

export async function getAlertsBySeverity(severity: string): Promise<Alert[]> {
  const db = await initDatabase();
  const index = db.transaction('alerts', 'readonly').store.index('severity');
  return index.getAll(severity);
}

export async function getUnacknowledgedAlerts(): Promise<Alert[]> {
  const db = await initDatabase();
  const index = db.transaction('alerts', 'readonly').store.index('acknowledged');
  return index.getAll();
}

export async function saveSetting(key: string, value: unknown): Promise<string> {
  const db = await initDatabase();
  return db.put('settings', { key, value }) as Promise<string>;
}

export async function getSetting<T = unknown>(key: string): Promise<T | undefined> {
  const db = await initDatabase();
  const record = await db.get('settings', key);
  return record?.value as T | undefined;
}

export async function clearAllData(): Promise<void> {
  const db = await initDatabase();
  const tx = db.transaction(
    ['snapshots', 'trends', 'alerts', 'containers', 'settings'],
    'readwrite'
  );

  for (const name of tx.objectStoreNames) {
    await tx.objectStore(name).clear();
  }

  await tx.done;
}
