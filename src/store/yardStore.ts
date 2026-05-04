import { batch } from 'solid-js';
import { createStore, produce } from 'solid-js/store';
import type { 
  YardBlock, 
  YardSlot, 
  Container, 
  SearchCriteria, 
  SearchResult,
  ContainerStatus
} from '../types';

interface YardStore {
  blocks: Map<string, YardBlock>;
  slots: Map<string, YardSlot>;
  slotsByBlock: Map<string, Set<string>>;
  containers: Map<string, Container>;
  containersByStatus: Map<ContainerStatus, Set<string>>;
  containersByBlock: Map<string, Set<string>>;
}

const [yardState, setYardState] = createStore<YardStore>({
  blocks: new Map(),
  slots: new Map(),
  slotsByBlock: new Map(),
  containers: new Map(),
  containersByStatus: new Map([
    ['IN_TRANSIT', new Set()],
    ['AT_QUAY', new Set()],
    ['IN_YARD', new Set()],
    ['ON_AGV', new Set()],
    ['ON_TRUCK', new Set()],
    ['ON_RAIL', new Set()],
    ['ON_VESSEL', new Set()],
    ['DEPARTED', new Set()],
  ]),
  containersByBlock: new Map(),
});

function generateSlotId(blockId: string, bay: string, row: string, tier: string): string {
  return `${blockId}-${bay}-${row}-${tier}`;
}

export function addBlock(block: YardBlock): void {
  batch(() => {
    setYardState(
      produce((state) => {
        state.blocks.set(block.id, block);
        state.slotsByBlock.set(block.id, new Set());
        state.containersByBlock.set(block.id, new Set());
      })
    );
  });
}

export function addSlot(slot: YardSlot): void {
  const slotId = generateSlotId(slot.blockId, slot.bay, slot.row, slot.tier);

  batch(() => {
    setYardState(
      produce((state) => {
        state.slots.set(slotId, { ...slot, id: slotId });
        
        let slotsByBlock = state.slotsByBlock.get(slot.blockId);
        if (!slotsByBlock) {
          slotsByBlock = new Set();
          state.slotsByBlock.set(slot.blockId, slotsByBlock);
        }
        slotsByBlock.add(slotId);
      })
    );
  });
}

export function updateSlotStatus(slotId: string, status: YardSlot['status'], containerId?: string): void {
  const slot = yardState.slots.get(slotId);
  if (!slot) return;

  batch(() => {
    setYardState(
      produce((state) => {
        if (containerId) {
          const container = state.containers.get(containerId);
          if (container && slot.blockId) {
            const oldStatusSet = state.containersByStatus.get(container.status);
            if (oldStatusSet) {
              oldStatusSet.delete(containerId);
            }

            if (slot.status === 'OCCUPIED' && slot.containerId) {
              const oldBlockSet = state.containersByBlock.get(slot.blockId);
              if (oldBlockSet) {
                oldBlockSet.delete(slot.containerId);
              }
            }

            let blockSet = state.containersByBlock.get(slot.blockId);
            if (!blockSet) {
              blockSet = new Set();
              state.containersByBlock.set(slot.blockId, blockSet);
            }
            blockSet.add(containerId);

            const inYardSet = state.containersByStatus.get('IN_YARD');
            if (inYardSet) {
              inYardSet.add(containerId);
            }

            const c = state.containers.get(containerId);
            if (c) {
              c.status = 'IN_YARD';
            }
          }
        }

        const s = state.slots.get(slotId);
        if (s) {
          s.status = status;
          s.containerId = containerId;
          s.lastUpdated = Date.now();
        }
      })
    );
  });
}

export function addContainer(container: Container): void {
  batch(() => {
    setYardState(
      produce((state) => {
        state.containers.set(container.id, container);

        const statusSet = state.containersByStatus.get(container.status);
        if (statusSet) {
          statusSet.add(container.id);
        }
      })
    );
  });
}

export function updateContainerStatus(containerId: string, status: ContainerStatus): void {
  const container = yardState.containers.get(containerId);
  if (!container) return;

  batch(() => {
    setYardState(
      produce((state) => {
        const oldStatusSet = state.containersByStatus.get(container.status);
        if (oldStatusSet) {
          oldStatusSet.delete(containerId);
        }

        const newStatusSet = state.containersByStatus.get(status);
        if (newStatusSet) {
          newStatusSet.add(containerId);
        }

        const c = state.containers.get(containerId);
        if (c) {
          c.status = status;
        }
      })
    );
  });
}

export function getBlock(blockId: string): YardBlock | undefined {
  return yardState.blocks.get(blockId);
}

export function getSlot(slotId: string): YardSlot | undefined {
  return yardState.slots.get(slotId);
}

export function getSlotsByBlock(blockId: string): YardSlot[] {
  const slotIds = yardState.slotsByBlock.get(blockId);
  if (!slotIds) return [];

  return Array.from(slotIds)
    .map((id) => yardState.slots.get(id))
    .filter((slot): slot is YardSlot => slot !== undefined);
}

export function getContainer(containerId: string): Container | undefined {
  return yardState.containers.get(containerId);
}

export function searchContainers(criteria: SearchCriteria): SearchResult {
  const startTime = performance.now();
  
  let results: Container[] = Array.from(yardState.containers.values());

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

export function useYardStore() {
  return {
    yardState,
    addBlock,
    addSlot,
    updateSlotStatus,
    addContainer,
    updateContainerStatus,
    getBlock,
    getSlot,
    getSlotsByBlock,
    getContainer,
    searchContainers,
  };
}
