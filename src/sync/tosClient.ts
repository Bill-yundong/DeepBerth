import type { SyncMessage, SystemId } from '../types';
import type { SystemClient } from './syncEngine';

const SYSTEM_ID: SystemId = 'TOS';

interface TOSClientConfig {
  endpoint?: string;
  apiKey?: string;
  useMock?: boolean;
}

class TOSClient implements SystemClient {
  private config: TOSClientConfig;
  private connected: boolean = false;
  private messageHandlers: Set<(message: SyncMessage) => void> = new Set();
  private mockMessages: SyncMessage[] = [];
  private mockIntervalId?: number;

  constructor(config: TOSClientConfig = {}) {
    this.config = {
      useMock: true,
      ...config,
    };
  }

  async connect(): Promise<void> {
    if (this.connected) return;

    if (this.config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      this.connected = true;
      this.startMockMessageGenerator();
    } else {
      throw new Error('Real TOS connection not implemented');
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
      throw new Error('TOS client not connected');
    }

    if (this.config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, Math.random() * 100));
      console.log(`[TOS] Sent message: ${message.type}`, message);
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

      if (Math.random() > 0.7) {
        const mockMessage: SyncMessage = {
          id: `TOS-${Date.now().toString(36)}`,
          type: 'INSTRUCTION_CREATE',
          sourceSystem: SYSTEM_ID,
          timestamp: Date.now(),
          payload: {
            data: {
              containerId: `MSKU${Math.floor(Math.random() * 9999999)}`,
              type: Math.random() > 0.5 ? 'LOAD' : 'UNLOAD',
              priority: Math.random() > 0.8 ? 'URGENT' : 'NORMAL',
            },
          },
          version: 1,
          targetSystems: ['YMS', 'AGV'],
        };

        this.mockMessages.push(mockMessage);
        
        for (const handler of this.messageHandlers) {
          handler(mockMessage);
        }
      }
    }, 10000);
  }
}

let tosClientInstance: TOSClient | null = null;

export function createTOSClient(config?: TOSClientConfig): TOSClient {
  if (!tosClientInstance) {
    tosClientInstance = new TOSClient(config);
  }
  return tosClientInstance;
}

export function getTOSClient(): TOSClient {
  if (!tosClientInstance) {
    tosClientInstance = new TOSClient();
  }
  return tosClientInstance;
}

export function useTOSClient() {
  return {
    createTOSClient,
    getTOSClient,
  };
}

export type { TOSClientConfig, TOSClient };
