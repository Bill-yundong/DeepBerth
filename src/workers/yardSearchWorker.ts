import type { 
  Container, 
  SearchCriteria, 
  SearchResult,
  YardSlot,
  YardBlock
} from '../types';

interface SearchWorkerData {
  containers: Map<string, Container>;
  slots: Map<string, YardSlot>;
  blocks: Map<string, YardBlock>;
}

const workerData: SearchWorkerData = {
  containers: new Map(),
  slots: new Map(),
  blocks: new Map(),
};

interface WorkerMessage {
  type: 'INIT' | 'SEARCH' | 'UPDATE_CONTAINER' | 'UPDATE_SLOT' | 'UPDATE_BLOCK' | 'CLEAR';
  payload?: unknown;
  requestId?: string;
}

function initData(payload: {
  containers: Container[];
  slots: YardSlot[];
  blocks: YardBlock[];
}): void {
  workerData.containers = new Map(payload.containers.map((c) => [c.id, c]));
  workerData.slots = new Map(payload.slots.map((s) => [s.id, s]));
  workerData.blocks = new Map(payload.blocks.map((b) => [b.id, b]));
}

function performSearch(criteria: SearchCriteria): SearchResult {
  const startTime = performance.now();
  
  let results: Container[] = Array.from(workerData.containers.values());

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
    results = results.filter((c) => criteria.status!.includes(c.status));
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
      c.arrivalTime >= criteria.arrivalTimeRange!.start && 
      c.arrivalTime <= criteria.arrivalTimeRange!.end
    );
  }

  if (criteria.departureTimeRange) {
    results = results.filter((c) => {
      const depTime = c.departureTime || 0;
      return depTime >= criteria.departureTimeRange!.start && depTime <= criteria.departureTimeRange!.end;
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

function updateContainer(container: Container): void {
  workerData.containers.set(container.id, container);
}

function updateSlot(slot: YardSlot): void {
  workerData.slots.set(slot.id, slot);
}

function updateBlock(block: YardBlock): void {
  workerData.blocks.set(block.id, block);
}

function clearData(): void {
  workerData.containers.clear();
  workerData.slots.clear();
  workerData.blocks.clear();
}

function handleMessage(e: MessageEvent<WorkerMessage>): void {
  const { type, payload, requestId } = e.data;
  
  try {
    switch (type) {
      case 'INIT':
        initData(payload as {
          containers: Container[];
          slots: YardSlot[];
          blocks: YardBlock[];
        });
        self.postMessage({ type: 'INIT_COMPLETE', requestId });
        break;
        
      case 'SEARCH':
        const result = performSearch(payload as SearchCriteria);
        self.postMessage({ 
          type: 'SEARCH_RESULT', 
          payload: result, 
          requestId 
        });
        break;
        
      case 'UPDATE_CONTAINER':
        updateContainer(payload as Container);
        self.postMessage({ type: 'UPDATE_COMPLETE', requestId });
        break;
        
      case 'UPDATE_SLOT':
        updateSlot(payload as YardSlot);
        self.postMessage({ type: 'UPDATE_COMPLETE', requestId });
        break;
        
      case 'UPDATE_BLOCK':
        updateBlock(payload as YardBlock);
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

if (typeof self !== 'undefined') {
  self.addEventListener('message', handleMessage);
}

export type { WorkerMessage };
