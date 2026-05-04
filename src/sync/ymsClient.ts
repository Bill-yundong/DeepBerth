import type { SyncMessage, SystemId } from '../types';
import type { SystemClient } from './syncEngine';

const SYSTEM_ID: SystemId = 'YMS';

interface YMSClientConfig {
  endpoint?: string;
  apiKey?: string;
  useMock?: boolean;
}

class YMSClient implements SystemClient {
  private config: YMSClientConfig;
  private connected: boolean = false;
  private messageHandlers: Set<(message: SyncMessage) => void> = new Set();
  private mockMessages: SyncMessage[] = [];
  private mockIntervalId?: number;

  constructor(config: YMSClientConfig = {}) {
    this.config = {
      useMock: true,
      ...config,
    };
  }

  async connect(): Promise<void> {
    if (this.connected) return;

    if (this.config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 700));
      this.connected = true;
      this.startMockMessageGenerator();
    } else {
      throw new Error('Real YMS connection not implemented');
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
      throw new Error('YMS client not connected');
    }

    if (this.config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, Math.random() * 80));
      console.log(`[YMS] Sent message: ${message.type}`, message);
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

      if (Math.random() > 0.8) {
        const blockId = `A${Math.floor(Math.random() * 10) + 1}`;
        const mockMessage: SyncMessage = {
          id: `YMS-${Date.now().toString(36)}`,
          type: 'YARD_STATE_UPDATE',
          sourceSystem: SYSTEM_ID,
          timestamp: Date.now(),
          payload: {
            yardBlockId: blockId,
            data: {
              blockId,
              occupiedSlots: Math.floor(Math.random() * 100),
              totalSlots: 100,
              utilizationRate: Math.random() * 100,
            },
          },
          version: 1,
          targetSystems: ['TOS', 'AGV'],
        };

        this.mockMessages.push(mockMessage);
        
        for (const handler of this.messageHandlers) {
          handler(mockMessage);
        }
      }
    }, 15000);
  }
}

let ymsClientInstance: YMSClient | null = null;

export function createYMSClient(config?: YMSClientConfig): YMSClient {
  if (!ymsClientInstance) {
    ymsClientInstance = new YMSClient(config);
  }
  return ymsClientInstance;
}

export function getYMSClient(): YMSClient {
  if (!ymsClientInstance) {
    ymsClientInstance = new YMSClient();
  }
  return ymsClientInstance;
}

export function useYMSClient() {
  return {
    createYMSClient,
    getYMSClient,
  };
}

export type { YMSClientConfig, YMSClient };
