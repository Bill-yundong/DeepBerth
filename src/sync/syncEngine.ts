import { batch } from 'solid-js';
import type { 
  SyncMessage, 
  SystemId, 
  SyncOptions
} from '../types';
import { 
  useSyncStore, 
  initializeConnection, 
  connectSystem, 
  disconnectSystem, 
  enqueueMessage, 
  processMessage, 
  confirmMessage, 
  markMessageError,
  updateHeartbeat
} from '../store';

interface SystemClient {
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  send: (message: SyncMessage) => Promise<boolean>;
  onMessage: (handler: (message: SyncMessage) => void) => void;
  isConnected: () => boolean;
}

interface SyncEngineConfig {
  heartbeatInterval: number;
  syncOptions: Partial<SyncOptions>;
}

const DEFAULT_CONFIG: SyncEngineConfig = {
  heartbeatInterval: 5000,
  syncOptions: {
    retryInterval: 1000,
    maxRetries: 5,
    timeout: 30000,
    batchSize: 100,
    enableCompression: true,
  },
};

class SyncEngine {
  private clients: Map<SystemId, SystemClient> = new Map();
  private messageHandlers: Set<(message: SyncMessage) => void> = new Set();
  private heartbeatTimers: Map<SystemId, number> = new Map();
  private config: SyncEngineConfig;
  private isRunning: boolean = false;
  private syncStore = useSyncStore();

  constructor(config: Partial<SyncEngineConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  registerClient(systemId: SystemId, client: SystemClient): void {
    this.clients.set(systemId, client);
    
    client.onMessage((message) => {
      this.handleIncomingMessage(message);
    });
  }

  async start(): Promise<void> {
    if (this.isRunning) return;
    
    this.isRunning = true;
    
    for (const [systemId, client] of this.clients) {
      initializeConnection(systemId);
      
      try {
        await client.connect();
        connectSystem(systemId);
        this.startHeartbeat(systemId);
      } catch (error) {
        console.error(`Failed to connect to ${systemId}:`, error);
        disconnectSystem(systemId);
      }
    }
  }

  async stop(): Promise<void> {
    this.isRunning = false;
    
    for (const [systemId, timer] of this.heartbeatTimers) {
      clearInterval(timer);
    }
    this.heartbeatTimers.clear();
    
    for (const [systemId, client] of this.clients) {
      if (client.isConnected()) {
        await client.disconnect();
        disconnectSystem(systemId);
      }
    }
  }

  private startHeartbeat(systemId: SystemId): void {
    const timer = window.setInterval(() => {
      if (!this.isRunning) {
        clearInterval(timer);
        return;
      }
      
      const client = this.clients.get(systemId);
      if (!client || !client.isConnected()) {
        disconnectSystem(systemId);
        return;
      }
      
      const heartbeatMessage: SyncMessage = {
        id: `HB-${Date.now().toString(36)}`,
        type: 'HEARTBEAT',
        sourceSystem: systemId,
        timestamp: Date.now(),
        payload: {},
        version: 1,
      };
      
      const startTime = performance.now();
      client.send(heartbeatMessage).then(() => {
        const latency = performance.now() - startTime;
        updateHeartbeat(systemId, latency);
      }).catch(() => {
        disconnectSystem(systemId);
      });
    }, this.config.heartbeatInterval);
    
    this.heartbeatTimers.set(systemId, timer);
  }

  sendMessage(message: SyncMessage): void {
    enqueueMessage(message);
    this.processQueue();
  }

  private processQueue(): void {
    const { pendingMessageCount, syncStoreState } = this.syncStore;
    
    if (pendingMessageCount() === 0 || !this.isRunning) return;
    
    const { messageQueue } = syncStoreState;
    const batchSize = this.config.syncOptions.batchSize || 100;
    const messagesToProcess = messageQueue.slice(0, batchSize);
    
    for (const message of messagesToProcess) {
      processMessage(message);
      
      const targetSystems = message.targetSystems || (['TOS', 'YMS', 'AGV'] as SystemId[]);
      
      for (const systemId of targetSystems) {
        if (systemId === message.sourceSystem) continue;
        
        const client = this.clients.get(systemId);
        if (!client || !client.isConnected()) continue;
        
        client.send(message)
          .then(() => {
            confirmMessage(message.id, systemId);
          })
          .catch((error) => {
            markMessageError(message.id, 'SEND_FAILED', error instanceof Error ? error.message : 'Unknown error');
          });
      }
    }
  }

  private handleIncomingMessage(message: SyncMessage): void {
    batch(() => {
      for (const handler of this.messageHandlers) {
        handler(message);
      }
    });
  }

  onMessage(handler: (message: SyncMessage) => void): void {
    this.messageHandlers.add(handler);
  }

  offMessage(handler: (message: SyncMessage) => void): void {
    this.messageHandlers.delete(handler);
  }

  isSystemConnected(systemId: SystemId): boolean {
    const { syncStoreState } = this.syncStore;
    return syncStoreState.syncState.isConnected[systemId] || false;
  }

  getConnectedSystems(): SystemId[] {
    const { syncStoreState } = this.syncStore;
    const systems: SystemId[] = [];
    
    if (syncStoreState.syncState.isConnected.TOS) systems.push('TOS');
    if (syncStoreState.syncState.isConnected.YMS) systems.push('YMS');
    if (syncStoreState.syncState.isConnected.AGV) systems.push('AGV');
    
    return systems;
  }
}

let syncEngineInstance: SyncEngine | null = null;

export function createSyncEngine(config?: Partial<SyncEngineConfig>): SyncEngine {
  if (!syncEngineInstance) {
    syncEngineInstance = new SyncEngine(config);
  }
  return syncEngineInstance;
}

export function getSyncEngine(): SyncEngine {
  if (!syncEngineInstance) {
    syncEngineInstance = new SyncEngine();
  }
  return syncEngineInstance;
}

export function useSyncEngine() {
  return {
    createSyncEngine,
    getSyncEngine,
  };
}

export type { SyncEngine, SystemClient };
