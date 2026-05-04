import type { SyncMessage, SystemId } from '../types';
import type { SystemClient } from './syncEngine';

const SYSTEM_ID: SystemId = 'AGV';

interface AGVClientConfig {
  endpoint?: string;
  apiKey?: string;
  useMock?: boolean;
}

class AGVClient implements SystemClient {
  private config: AGVClientConfig;
  private connected: boolean = false;
  private messageHandlers: Set<(message: SyncMessage) => void> = new Set();
  private mockMessages: SyncMessage[] = [];
  private mockIntervalId?: number;

  constructor(config: AGVClientConfig = {}) {
    this.config = {
      useMock: true,
      ...config,
    };
  }

  async connect(): Promise<void> {
    if (this.connected) return;

    if (this.config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      this.connected = true;
      this.startMockMessageGenerator();
    } else {
      throw new Error('Real AGV connection not implemented');
    }
  }

  async disconnect(): Promise<void> {
    if (!this.connected) return;

    if (this.mockIntervalId) {
      clearInterval(this.mockIntervalId);
      this.mockIntervalId = undefined;
    }

    this.connected = false;
  }

  async send(message: SyncMessage): Promise<boolean> {
    if (!this.connected) {
      throw new Error('AGV client not connected');
    }

    if (this.config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, Math.random() * 50));
      console.log(`[AGV] Sent message: ${message.type}`, message);
      return true;
    }

    return false;
  }

  onMessage(handler: (message: SyncMessage) => void): void {
    this.messageHandlers.add(handler);
  }

  isConnected(): boolean {
    return this.connected;
  }

  private startMockMessageGenerator(): void {
    this.mockIntervalId = window.setInterval(() => {
      if (!this.connected) return;

      if (Math.random() > 0.6) {
        const agvId = `AGV-${String(Math.floor(Math.random() * 30) + 1).padStart(2, '0')}`;
        const mockMessage: SyncMessage = {
          id: `AGV-${Date.now().toString(36)}`,
          type: 'EQUIPMENT_STATE_UPDATE',
          sourceSystem: SYSTEM_ID,
          timestamp: Date.now(),
          payload: {
            equipmentId: agvId,
            data: {
              equipmentId: agvId,
              status: Math.random() > 0.2 ? 'WORKING' : 'IDLE',
              position: {
                x: Math.random() * 1000,
                y: Math.random() * 500,
              },
              batteryLevel: 50 + Math.random() * 50,
              speed: Math.random() * 10,
            },
          },
          version: 1,
          targetSystems: ['TOS', 'YMS'],
        };

        this.mockMessages.push(mockMessage);
        
        for (const handler of this.messageHandlers) {
          handler(mockMessage);
        }
      }
    }, 5000);
  }
}

let agvClientInstance: AGVClient | null = null;

export function createAGVClient(config?: AGVClientConfig): AGVClient {
  if (!agvClientInstance) {
    agvClientInstance = new AGVClient(config);
  }
  return agvClientInstance;
}

export function getAGVClient(): AGVClient {
  if (!agvClientInstance) {
    agvClientInstance = new AGVClient();
  }
  return agvClientInstance;
}

export function useAGVClient() {
  return {
    createAGVClient,
    getAGVClient,
  };
}

export type { AGVClientConfig, AGVClient };
