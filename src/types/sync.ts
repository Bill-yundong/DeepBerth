export type SystemId = 'TOS' | 'YMS' | 'AGV';

export interface SyncMessage {
  id: string;
  type: SyncMessageType;
  sourceSystem: SystemId;
  targetSystems?: SystemId[];
  timestamp: number;
  payload: SyncPayload;
  version: number;
  correlationId?: string;
}

export type SyncMessageType = 
  | 'INSTRUCTION_CREATE'
  | 'INSTRUCTION_UPDATE'
  | 'INSTRUCTION_CANCEL'
  | 'EQUIPMENT_STATE_UPDATE'
  | 'YARD_STATE_UPDATE'
  | 'SYNC_REQUEST'
  | 'SYNC_RESPONSE'
  | 'SYNC_CONFIRM'
  | 'HEARTBEAT'
  | 'ERROR';

export interface SyncPayload {
  instructionId?: string;
  equipmentId?: string;
  yardBlockId?: string;
  data?: Record<string, unknown>;
  delta?: Record<string, unknown>;
}

export interface SyncState {
  lastSyncTime: Record<SystemId, number>;
  pendingMessages: SyncMessage[];
  confirmedMessages: string[];
  errorMessages: SyncError[];
  isConnected: Record<SystemId, boolean>;
}

export interface SyncError {
  messageId: string;
  errorCode: string;
  errorMessage: string;
  timestamp: number;
  retryCount: number;
  maxRetries: number;
}

export interface SyncOptions {
  retryInterval: number;
  maxRetries: number;
  timeout: number;
  batchSize: number;
  enableCompression: boolean;
}

export interface SyncStats {
  totalMessages: number;
  successfulMessages: number;
  failedMessages: number;
  averageLatency: number;
  lastSyncTime: number;
  syncRate: number;
}

export interface SystemConnection {
  systemId: SystemId;
  status: 'CONNECTING' | 'CONNECTED' | 'DISCONNECTED' | 'RECONNECTING';
  lastHeartbeat: number;
  latency: number;
}
