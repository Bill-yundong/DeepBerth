import { createSignal, batch } from 'solid-js';
import { createStore, produce } from 'solid-js/store';
import type { 
  SyncMessage, 
  SyncState, 
  SyncError, 
  SystemId,
  SyncOptions,
  SyncStats,
  SystemConnection
} from '../types';

const DEFAULT_SYNC_OPTIONS: SyncOptions = {
  retryInterval: 1000,
  maxRetries: 5,
  timeout: 30000,
  batchSize: 100,
  enableCompression: true,
};

interface SyncStoreState {
  syncState: SyncState;
  connections: Map<SystemId, SystemConnection>;
  messageQueue: SyncMessage[];
  sentMessages: Map<string, { message: SyncMessage; sentAt: number }>;
  options: SyncOptions;
}

const [syncStoreState, setSyncStoreState] = createStore<SyncStoreState>({
  syncState: {
    lastSyncTime: { TOS: 0, YMS: 0, AGV: 0 },
    pendingMessages: [],
    confirmedMessages: [],
    errorMessages: [],
    isConnected: { TOS: false, YMS: false, AGV: false },
  },
  connections: new Map(),
  messageQueue: [],
  sentMessages: new Map(),
  options: DEFAULT_SYNC_OPTIONS,
});

const [lastSyncTime, setLastSyncTime] = createSignal(0);
const [pendingMessageCount, setPendingMessageCount] = createSignal(0);

function updateDerivedCounts() {
  setPendingMessageCount(syncStoreState.messageQueue.length);
}

export function initializeConnection(systemId: SystemId): void {
  const now = Date.now();
  batch(() => {
    setSyncStoreState(
      produce((state) => {
        state.connections.set(systemId, {
          systemId,
          status: 'CONNECTING',
          lastHeartbeat: now,
          latency: 0,
        });
        state.syncState.isConnected[systemId] = false;
      })
    );
  });
}

export function connectSystem(systemId: SystemId): void {
  const now = Date.now();
  batch(() => {
    setSyncStoreState(
      produce((state) => {
        const conn = state.connections.get(systemId);
        if (conn) {
          conn.status = 'CONNECTED';
          conn.lastHeartbeat = now;
        }
        state.syncState.isConnected[systemId] = true;
        state.syncState.lastSyncTime[systemId] = now;
      })
    );
  });
}

export function disconnectSystem(systemId: SystemId): void {
  batch(() => {
    setSyncStoreState(
      produce((state) => {
        const conn = state.connections.get(systemId);
        if (conn) {
          conn.status = 'DISCONNECTED';
        }
        state.syncState.isConnected[systemId] = false;
      })
    );
  });
}

export function updateHeartbeat(systemId: SystemId, latency: number): void {
  const now = Date.now();
  setSyncStoreState(
    produce((state) => {
      const conn = state.connections.get(systemId);
      if (conn) {
        conn.lastHeartbeat = now;
        conn.latency = latency;
      }
    })
  );
}

export function enqueueMessage(message: SyncMessage): void {
  batch(() => {
    setSyncStoreState(
      produce((state) => {
        state.messageQueue.push(message);
      })
    );
    updateDerivedCounts();
  });
}

export function processMessage(message: SyncMessage): void {
  const now = Date.now();
  batch(() => {
    setSyncStoreState(
      produce((state) => {
        state.messageQueue = state.messageQueue.filter((m) => m.id !== message.id);
        state.sentMessages.set(message.id, { message, sentAt: now });
        state.syncState.pendingMessages.push(message);
      })
    );
    updateDerivedCounts();
  });
}

export function confirmMessage(messageId: string, systemId: SystemId): void {
  const sent = syncStoreState.sentMessages.get(messageId);
  if (!sent) return;

  const now = Date.now();
  batch(() => {
    setSyncStoreState(
      produce((state) => {
        state.syncState.pendingMessages = state.syncState.pendingMessages.filter(
          (m) => m.id !== messageId
        );
        state.syncState.confirmedMessages.push(messageId);
        state.syncState.lastSyncTime[systemId] = now;
      })
    );
    setLastSyncTime(now);
    updateDerivedCounts();
  });
}

export function markMessageError(messageId: string, errorCode: string, errorMessage: string): void {
  const sent = syncStoreState.sentMessages.get(messageId);
  if (!sent) return;

  const now = Date.now();
  const error: SyncError = {
    messageId,
    errorCode,
    errorMessage,
    timestamp: now,
    retryCount: 0,
    maxRetries: syncStoreState.options.maxRetries,
  };

  batch(() => {
    setSyncStoreState(
      produce((state) => {
        state.syncState.pendingMessages = state.syncState.pendingMessages.filter(
          (m) => m.id !== messageId
        );
        state.syncState.errorMessages.push(error);
      })
    );
    updateDerivedCounts();
  });
}

export function retryError(messageId: string): void {
  const errorIndex = syncStoreState.syncState.errorMessages.findIndex((e) => e.messageId === messageId);
  if (errorIndex === -1) return;

  const error = syncStoreState.syncState.errorMessages[errorIndex];
  const sent = syncStoreState.sentMessages.get(messageId);
  if (!sent) return;

  if (error.retryCount >= error.maxRetries) {
    return;
  }

  batch(() => {
    setSyncStoreState(
      produce((state) => {
        const err = state.syncState.errorMessages[errorIndex];
        if (err) {
          err.retryCount++;
        }
        state.messageQueue.push(sent.message);
      })
    );
    updateDerivedCounts();
  });
}

export function setSyncOptions(options: Partial<SyncOptions>): void {
  setSyncStoreState(
    produce((state) => {
      Object.assign(state.options, options);
    })
  );
}

export function getConnection(systemId: SystemId): SystemConnection | undefined {
  return syncStoreState.connections.get(systemId);
}

export function getSyncStats(): SyncStats {
  const total = syncStoreState.sentMessages.size + syncStoreState.syncState.pendingMessages.length;
  const success = syncStoreState.syncState.confirmedMessages.length;
  const failed = syncStoreState.syncState.errorMessages.length;
  
  let totalLatency = 0;
  let connectionCount = 0;
  
  syncStoreState.connections.forEach((conn) => {
    if (conn.status === 'CONNECTED') {
      totalLatency += conn.latency;
      connectionCount++;
    }
  });

  return {
    totalMessages: total,
    successfulMessages: success,
    failedMessages: failed,
    averageLatency: connectionCount > 0 ? totalLatency / connectionCount : 0,
    lastSyncTime: lastSyncTime(),
    syncRate: total > 0 ? (success / total) * 100 : 0,
  };
}

export function useSyncStore() {
  return {
    syncStoreState,
    lastSyncTime,
    pendingMessageCount,
    initializeConnection,
    connectSystem,
    disconnectSystem,
    updateHeartbeat,
    enqueueMessage,
    processMessage,
    confirmMessage,
    markMessageError,
    retryError,
    setSyncOptions,
    getConnection,
    getSyncStats,
  };
}
