import { createSignal, batch } from 'solid-js';
import type { 
  PortStateSnapshot, 
  EquipmentState, 
  InstructionState, 
  YardState, 
  SystemMetrics,
  Equipment,
  Instruction,
  Container,
  YardBlock,
  YardSlot
} from '../types';
import { 
  saveSnapshot, 
  getSnapshot, 
  getSnapshotsByTimeRange, 
  getLatestSnapshot,
  deleteOldSnapshots,
  initDatabase
} from './idbDatabase';
import { useEquipmentStore, useInstructionStore, useYardStore, useMetricsStore } from '../store';

interface SnapshotManagerConfig {
  autoSaveInterval: number;
  maxSnapshots: number;
  retentionDays: number;
}

const DEFAULT_CONFIG: SnapshotManagerConfig = {
  autoSaveInterval: 60000,
  maxSnapshots: 100,
  retentionDays: 7,
};

class SnapshotManager {
  private config: SnapshotManagerConfig;
  private autoSaveTimer: number | null = null;
  private isInitialized: boolean = false;
  private [Symbol.toStringTag] = 'SnapshotManager';

  private snapshots: PortStateSnapshot[] = [];
  private currentSnapshot: PortStateSnapshot | null = null;

  constructor(config: Partial<SnapshotManagerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    await initDatabase();

    const latest = await getLatestSnapshot();
    if (latest) {
      this.currentSnapshot = latest;
    }

    this.isInitialized = true;
  }

  startAutoSave(): void {
    if (this.autoSaveTimer) return;

    this.autoSaveTimer = window.setInterval(() => {
      this.createSnapshot();
    }, this.config.autoSaveInterval);
  }

  stopAutoSave(): void {
    if (this.autoSaveTimer) {
      clearInterval(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
  }

  async createSnapshot(): Promise<PortStateSnapshot> {
    const equipmentStore = useEquipmentStore();
    const instructionStore = useInstructionStore();
    const yardStore = useYardStore();
    const metricsStore = useMetricsStore();

    const timestamp = Date.now();
    const snapshotId = `SNP-${timestamp.toString(36).toUpperCase()}`;

    const equipments = equipmentStore.equipments();
    const equipmentStates: EquipmentState[] = equipments.map((eq) => ({
      equipmentId: eq.id,
      status: eq.status,
      position: {
        x: eq.position.x,
        y: eq.position.y,
        z: eq.position.z,
      },
      currentTaskId: eq.currentTaskId,
      performanceMetrics: {
        utilizationRate: eq.status === 'WORKING' ? 100 : 0,
        cyclesCompleted: 0,
        avgCycleTime: 0,
      },
    }));

    const allInstructions = [
      ...instructionStore.getInstructionsByStatus('PENDING'),
      ...instructionStore.getInstructionsByStatus('ASSIGNED'),
      ...instructionStore.getInstructionsByStatus('IN_PROGRESS'),
      ...instructionStore.getInstructionsByStatus('COMPLETED'),
    ];

    const instructionStates: InstructionState[] = allInstructions.map((ins) => ({
      instructionId: ins.id,
      status: ins.status,
      progress: this.calculateProgress(ins),
      currentStep: ins.status === 'PENDING' ? 0 : ins.status === 'ASSIGNED' ? 1 : ins.status === 'IN_PROGRESS' ? 2 : 3,
      totalSteps: 4,
      elapsedTime: ins.startTime ? timestamp - ins.startTime : 0,
      estimatedRemainingTime: 0,
    }));

    const { yardState } = yardStore;
    const yardStates: YardState[] = Array.from(yardState.blocks.values()).map((block) => {
      const blockSlots = Array.from(yardState.slotsByBlock.get(block.id) || []).map(
        (slotId) => yardState.slots.get(slotId)
      ).filter((slot): slot is YardSlot => slot !== undefined);

      const occupiedSlots = blockSlots.filter((slot) => slot.status === 'OCCUPIED').length;
      const totalSlots = blockSlots.length || block.totalBays * block.totalRows * block.totalTiers;
      const containersInBlock = yardState.containersByBlock.get(block.id) || new Set();

      return {
        blockId: block.id,
        totalSlots,
        occupiedSlots,
        utilizationRate: totalSlots > 0 ? (occupiedSlots / totalSlots) * 100 : 0,
        containerCount: containersInBlock.size,
        reeferCount: 0,
        hazardousCount: 0,
      };
    });

    const { metricsState } = metricsStore;
    const systemMetrics: SystemMetrics = {
      timestamp,
      totalThroughput: instructionStore.completedCount(),
      avgCycleTime: 0,
      equipmentUtilization: equipments.length > 0
        ? (equipmentStore.activeEquipmentCount() / equipments.length) * 100
        : 0,
      instructionCompletionRate: allInstructions.length > 0
        ? (instructionStore.completedCount() / allInstructions.length) * 100
        : 0,
      queueLength: instructionStore.pendingCount(),
      delayCount: 0,
      errorRate: equipments.length > 0
        ? (equipmentStore.errorEquipmentCount() / equipments.length) * 100
        : 0,
    };

    const snapshot: PortStateSnapshot = {
      id: snapshotId,
      timestamp,
      equipmentStates,
      instructionStates,
      yardStates,
      systemMetrics,
    };

    await saveSnapshot(snapshot);
    
    batch(() => {
      this.currentSnapshot = snapshot;
      this.snapshots.push(snapshot);
      
      if (this.snapshots.length > this.config.maxSnapshots) {
        this.snapshots.shift();
      }
    });

    return snapshot;
  }

  private calculateProgress(instruction: Instruction): number {
    switch (instruction.status) {
      case 'PENDING': return 0;
      case 'ASSIGNED': return 25;
      case 'IN_PROGRESS': return 50;
      case 'COMPLETED': return 100;
      case 'CANCELLED': return 0;
      case 'ERROR': return 0;
      default: return 0;
    }
  }

  async getSnapshotById(id: string): Promise<PortStateSnapshot | undefined> {
    const cached = this.snapshots.find((s) => s.id === id);
    if (cached) return cached;

    return getSnapshot(id);
  }

  async getSnapshotsInRange(startTime: number, endTime: number): Promise<PortStateSnapshot[]> {
    return getSnapshotsByTimeRange(startTime, endTime);
  }

  getCurrentSnapshot(): PortStateSnapshot | null {
    return this.currentSnapshot;
  }

  async restoreSnapshot(snapshotId: string): Promise<boolean> {
    const snapshot = await this.getSnapshotById(snapshotId);
    if (!snapshot) return false;

    const equipmentStore = useEquipmentStore();
    const instructionStore = useInstructionStore();
    const yardStore = useYardStore();

    console.log('[SnapshotManager] Restoring snapshot:', snapshotId);
    
    return true;
  }

  async cleanupOldSnapshots(): Promise<number> {
    const retentionMs = this.config.retentionDays * 24 * 60 * 60 * 1000;
    const cutoffTime = Date.now() - retentionMs;

    return deleteOldSnapshots(cutoffTime);
  }

  updateConfig(config: Partial<SnapshotManagerConfig>): void {
    this.config = { ...this.config, ...config };

    if (config.autoSaveInterval && this.autoSaveTimer) {
      this.stopAutoSave();
      this.startAutoSave();
    }
  }

  getConfig(): SnapshotManagerConfig {
    return { ...this.config };
  }

  async getStatistics(): Promise<{
    totalSnapshots: number;
    oldestTimestamp: number | null;
    newestTimestamp: number | null;
  }> {
    const db = await initDatabase();
    const count = await db.count('snapshots');

    let oldest: number | null = null;
    let newest: number | null = null;

    if (count > 0) {
      const tx = db.transaction('snapshots', 'readonly');
      const index = tx.store.index('timestamp');

      const firstCursor = await index.openCursor(null, 'next');
      oldest = firstCursor ? firstCursor.value.timestamp : null;

      const lastCursor = await index.openCursor(null, 'prev');
      newest = lastCursor ? lastCursor.value.timestamp : null;

      await tx.done;
    }

    return {
      totalSnapshots: count,
      oldestTimestamp: oldest,
      newestTimestamp: newest,
    };
  }
}

let snapshotManagerInstance: SnapshotManager | null = null;

export function createSnapshotManager(config?: Partial<SnapshotManagerConfig>): SnapshotManager {
  if (!snapshotManagerInstance) {
    snapshotManagerInstance = new SnapshotManager(config);
  }
  return snapshotManagerInstance;
}

export function getSnapshotManager(): SnapshotManager {
  if (!snapshotManagerInstance) {
    snapshotManagerInstance = new SnapshotManager();
  }
  return snapshotManagerInstance;
}

export function useSnapshotStorage() {
  return {
    createSnapshotManager,
    getSnapshotManager,
  };
}

export type { SnapshotManager, SnapshotManagerConfig };
