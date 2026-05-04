import type { 
  Container, 
  SearchCriteria, 
  SearchResult,
  YardSlot,
  YardBlock
} from '../types';
import type { WorkerMessage } from './yardSearchWorker';

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
}

class WorkerManager {
  private worker: Worker | null = null;
  private pendingRequests: Map<string, PendingRequest> = new Map();
  private requestCounter: number = 0;
  private isInitialized: boolean = false;
  private workerUrl: string | null = null;

  constructor() {
    this.createWorker();
  }

  private createWorker(): void {
    try {
      const workerCode = `
        ${this.getWorkerCode()}
        
        if (typeof self !== 'undefined') {
          self.addEventListener('message', handleMessage);
        }
      `;
      
      const blob = new Blob([workerCode], { type: 'application/javascript' });
      this.workerUrl = URL.createObjectURL(blob);
      this.worker = new Worker(this.workerUrl);
      
      this.worker.addEventListener('message', this.handleWorkerMessage.bind(this));
      this.worker.addEventListener('error', this.handleWorkerError.bind(this));
    } catch (error) {
      console.warn('[WorkerManager] Failed to create Web Worker:', error);
      console.log('[WorkerManager] Falling back to inline search');
    }
  }

  private getWorkerCode(): string {
    return `
      const workerData = {
        containers: new Map(),
        slots: new Map(),
        blocks: new Map(),
      };

      function initData(payload) {
        workerData.containers = new Map(payload.containers.map((c) => [c.id, c]));
        workerData.slots = new Map(payload.slots.map((s) => [s.id, s]));
        workerData.blocks = new Map(payload.blocks.map((b) => [b.id, b]));
      }

      function performSearch(criteria) {
        const startTime = performance.now();
        
        let results = Array.from(workerData.containers.values());

        if (criteria.containerId) {
          const lowerId = criteria.containerId.toLowerCase();
          results = results.filter((c) => c.id.toLowerCase().includes(lowerId));
        }

        if (criteria.isoCode) {
          results = results.filter((c) => c.isoCode === criteria.isoCode);
        }

        if (criteria.sizeType) {
          results = results.filter((c) => c.sizeType === criteria.sizeType);
        }

        if (criteria.status && criteria.status.length > 0) {
          results = results.filter((c) => criteria.status.includes(c.status));
        }

        if (criteria.blockId) {
          results = results.filter((c) => c.currentLocation.blockId === criteria.blockId);
        }

        if (criteria.bay) {
          results = results.filter((c) => c.currentLocation.bay === criteria.bay);
        }

        if (criteria.row) {
          results = results.filter((c) => c.currentLocation.row === criteria.row);
        }

        if (criteria.tier) {
          results = results.filter((c) => c.currentLocation.tier === criteria.tier);
        }

        if (criteria.isReefer !== undefined) {
          results = results.filter((c) => c.attributes.isReefer === criteria.isReefer);
        }

        if (criteria.isHazardous !== undefined) {
          results = results.filter((c) => c.attributes.isHazardous === criteria.isHazardous);
        }

        if (criteria.arrivalTimeRange) {
          results = results.filter((c) => 
            c.arrivalTime >= criteria.arrivalTimeRange.start && 
            c.arrivalTime <= criteria.arrivalTimeRange.end
          );
        }

        if (criteria.departureTimeRange) {
          results = results.filter((c) => {
            const depTime = c.departureTime || 0;
            return depTime >= criteria.departureTimeRange.start && depTime <= criteria.departureTimeRange.end;
          });
        }

        if (criteria.sortBy) {
          results.sort((a, b) => {
            let comparison = 0;
            switch (criteria.sortBy) {
              case 'arrivalTime':
                comparison = a.arrivalTime - b.arrivalTime;
                break;
              case 'departureTime':
                comparison = (a.departureTime || 0) - (b.departureTime || 0);
                break;
              case 'status':
                comparison = a.status.localeCompare(b.status);
                break;
            }
            return criteria.sortOrder === 'desc' ? -comparison : comparison;
          });
        }

        const totalCount = results.length;

        if (criteria.offset) {
          results = results.slice(criteria.offset);
        }

        if (criteria.limit) {
          results = results.slice(0, criteria.limit);
        }

        const searchTime = performance.now() - startTime;

        return {
          containers: results,
          totalCount,
          searchTime,
          criteria,
        };
      }

      function updateContainer(container) {
        workerData.containers.set(container.id, container);
      }

      function updateSlot(slot) {
        workerData.slots.set(slot.id, slot);
      }

      function updateBlock(block) {
        workerData.blocks.set(block.id, block);
      }

      function clearData() {
        workerData.containers.clear();
        workerData.slots.clear();
        workerData.blocks.clear();
      }

      function handleMessage(e) {
        const { type, payload, requestId } = e.data;
        
        try {
          switch (type) {
            case 'INIT':
              initData(payload);
              self.postMessage({ type: 'INIT_COMPLETE', requestId });
              break;
              
            case 'SEARCH':
              const result = performSearch(payload);
              self.postMessage({ 
                type: 'SEARCH_RESULT', 
                payload: result, 
                requestId 
              });
              break;
              
            case 'UPDATE_CONTAINER':
              updateContainer(payload);
              self.postMessage({ type: 'UPDATE_COMPLETE', requestId });
              break;
              
            case 'UPDATE_SLOT':
              updateSlot(payload);
              self.postMessage({ type: 'UPDATE_COMPLETE', requestId });
              break;
              
            case 'UPDATE_BLOCK':
              updateBlock(payload);
              self.postMessage({ type: 'UPDATE_COMPLETE', requestId });
              break;
              
            case 'CLEAR':
              clearData();
              self.postMessage({ type: 'CLEAR_COMPLETE', requestId });
              break;
          }
        } catch (error) {
          self.postMessage({ 
            type: 'ERROR', 
            payload: error instanceof Error ? error.message : 'Unknown error',
            requestId 
          });
        }
      }
    `;
  }

  private handleWorkerMessage(e: MessageEvent): void {
    const { type, payload, requestId } = e.data;
    
    if (!requestId) return;
    
    const pending = this.pendingRequests.get(requestId);
    if (!pending) return;

    this.pendingRequests.delete(requestId);

    if (type === 'ERROR') {
      pending.reject(new Error(payload));
    } else {
      pending.resolve(payload);
    }
  }

  private handleWorkerError(e: ErrorEvent): void {
    console.error('[WorkerManager] Worker error:', e);
    
    for (const [, pending] of this.pendingRequests) {
      pending.reject(new Error(`Worker error: ${e.message}`));
    }
    this.pendingRequests.clear();
  }

  private generateRequestId(): string {
    return `req-${++this.requestCounter}-${Date.now()}`;
  }

  private sendMessage<T>(type: WorkerMessage['type'], payload?: unknown): Promise<T> {
    return new Promise((resolve, reject) => {
      if (!this.worker) {
        reject(new Error('Worker not available'));
        return;
      }

      const requestId = this.generateRequestId();
      const typedResolve = resolve as (value: unknown) => void;
      this.pendingRequests.set(requestId, { resolve: typedResolve, reject });

      this.worker.postMessage({ type, payload, requestId });
    });
  }

  async initialize(data: {
    containers: Container[];
    slots: YardSlot[];
    blocks: YardBlock[];
  }): Promise<void> {
    if (!this.worker) {
      console.warn('[WorkerManager] Worker not available, skipping initialization');
      return;
    }

    await this.sendMessage('INIT', data);
    this.isInitialized = true;
  }

  async search(criteria: SearchCriteria): Promise<SearchResult> {
    if (!this.worker) {
      console.warn('[WorkerManager] Worker not available, using inline search');
      return this.inlineSearch(criteria);
    }

    return this.sendMessage<SearchResult>('SEARCH', criteria);
  }

  private inlineSearch(criteria: SearchCriteria): SearchResult {
    const startTime = performance.now();
    
    let results: Container[] = [];

    if (criteria.containerId) {
      const lowerId = criteria.containerId.toLowerCase();
      results = results.filter((c) => c.id.toLowerCase().includes(lowerId));
    }

    const totalCount = results.length;
    const searchTime = performance.now() - startTime;

    return {
      containers: results,
      totalCount,
      searchTime,
      criteria,
    };
  }

  async updateContainer(container: Container): Promise<void> {
    if (!this.worker) return;
    await this.sendMessage('UPDATE_CONTAINER', container);
  }

  async updateSlot(slot: YardSlot): Promise<void> {
    if (!this.worker) return;
    await this.sendMessage('UPDATE_SLOT', slot);
  }

  async updateBlock(block: YardBlock): Promise<void> {
    if (!this.worker) return;
    await this.sendMessage('UPDATE_BLOCK', block);
  }

  async clear(): Promise<void> {
    if (!this.worker) return;
    await this.sendMessage('CLEAR');
    this.isInitialized = false;
  }

  isWorkerAvailable(): boolean {
    return this.worker !== null;
  }

  isReady(): boolean {
    return this.isInitialized;
  }

  terminate(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    
    if (this.workerUrl) {
      URL.revokeObjectURL(this.workerUrl);
      this.workerUrl = null;
    }

    for (const [, pending] of this.pendingRequests) {
      pending.reject(new Error('Worker terminated'));
    }
    this.pendingRequests.clear();
    
    this.isInitialized = false;
  }
}

let workerManagerInstance: WorkerManager | null = null;

export function createWorkerManager(): WorkerManager {
  if (!workerManagerInstance) {
    workerManagerInstance = new WorkerManager();
  }
  return workerManagerInstance;
}

export function getWorkerManager(): WorkerManager {
  if (!workerManagerInstance) {
    workerManagerInstance = new WorkerManager();
  }
  return workerManagerInstance;
}

export function useWorkerManager() {
  return {
    createWorkerManager,
    getWorkerManager,
  };
}

export type { WorkerManager };
