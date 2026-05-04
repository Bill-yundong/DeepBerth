import { createSignal, batch, createMemo } from 'solid-js';
import { createStore, produce } from 'solid-js/store';
import type { 
  Instruction, 
  InstructionStatus, 
  PriorityLevel,
  InstructionType,
  InstructionUpdate,
  SubInstruction,
  SystemType
} from '../types';

interface InstructionStore {
  instructions: Record<string, Instruction>;
}

const [instructionState, setInstructionState] = createStore<InstructionStore>({
  instructions: {},
});

const [refreshKey, setRefreshKey] = createSignal(0);

function triggerRefresh() {
  setRefreshKey((k) => k + 1);
}

const pendingCount = createMemo(() => {
  refreshKey();
  return Object.values(instructionState.instructions).filter((i) => i.status === 'PENDING').length;
});

const activeCount = createMemo(() => {
  refreshKey();
  return Object.values(instructionState.instructions).filter(
    (i) => i.status === 'ASSIGNED' || i.status === 'IN_PROGRESS'
  ).length;
});

const completedCount = createMemo(() => {
  refreshKey();
  return Object.values(instructionState.instructions).filter((i) => i.status === 'COMPLETED').length;
});

const errorCount = createMemo(() => {
  refreshKey();
  return Object.values(instructionState.instructions).filter((i) => i.status === 'ERROR').length;
});

function generateInstructionId(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `INS-${timestamp}-${random}`;
}

export function createInstruction(
  type: InstructionType,
  containerId: string,
  source: Instruction['source'],
  destination: Instruction['destination'],
  options: Partial<{
    priority: PriorityLevel;
    createdBy: SystemType;
    parentInstructionId: string;
  }> = {}
): Instruction {
  const now = Date.now();
  const instruction: Instruction = {
    id: generateInstructionId(),
    type,
    containerId,
    status: 'PENDING',
    priority: options.priority || 'NORMAL',
    source,
    destination,
    createdTime: now,
    createdBy: options.createdBy || 'TOS',
    lastModifiedTime: now,
    lastModifiedBy: options.createdBy || 'TOS',
    parentInstructionId: options.parentInstructionId,
  };

  batch(() => {
    setInstructionState(
      produce((state) => {
        state.instructions[instruction.id] = instruction;
      })
    );
    triggerRefresh();
  });

  return instruction;
}

export function updateInstruction(update: InstructionUpdate): void {
  const instruction = instructionState.instructions[update.instructionId];
  if (!instruction) return;

  batch(() => {
    setInstructionState(
      produce((state) => {
        const ins = state.instructions[update.instructionId];
        if (ins) {
          if (update.status !== undefined) ins.status = update.status;
          if (update.assignedEquipment !== undefined) ins.assignedEquipment = update.assignedEquipment;
          if (update.startTime !== undefined) ins.startTime = update.startTime;
          if (update.estimatedCompletionTime !== undefined) ins.estimatedCompletionTime = update.estimatedCompletionTime;
          if (update.actualCompletionTime !== undefined) ins.actualCompletionTime = update.actualCompletionTime;
          if (update.notes !== undefined) ins.notes = update.notes;
          
          ins.lastModifiedTime = update.updatedAt;
          ins.lastModifiedBy = update.updatedBy;
        }
      })
    );
    triggerRefresh();
  });
}

export function assignInstruction(instructionId: string, equipmentId: string, updatedBy: SystemType): void {
  const now = Date.now();
  updateInstruction({
    instructionId,
    status: 'ASSIGNED',
    assignedEquipment: equipmentId,
    startTime: now,
    updatedBy,
    updatedAt: now,
  });
}

export function startInstruction(instructionId: string, updatedBy: SystemType): void {
  const now = Date.now();
  updateInstruction({
    instructionId,
    status: 'IN_PROGRESS',
    updatedBy,
    updatedAt: now,
  });
}

export function completeInstruction(instructionId: string, updatedBy: SystemType): void {
  const now = Date.now();
  updateInstruction({
    instructionId,
    status: 'COMPLETED',
    actualCompletionTime: now,
    updatedBy,
    updatedAt: now,
  });
}

export function cancelInstruction(instructionId: string, updatedBy: SystemType, reason?: string): void {
  const now = Date.now();
  updateInstruction({
    instructionId,
    status: 'CANCELLED',
    notes: reason,
    updatedBy,
    updatedAt: now,
  });
}

export function failInstruction(instructionId: string, updatedBy: SystemType, errorMessage?: string): void {
  const now = Date.now();
  updateInstruction({
    instructionId,
    status: 'ERROR',
    notes: errorMessage,
    updatedBy,
    updatedAt: now,
  });
}

export function getInstruction(id: string): Instruction | undefined {
  refreshKey();
  return instructionState.instructions[id];
}

export function getInstructionsByStatus(status: InstructionStatus): Instruction[] {
  refreshKey();
  return Object.values(instructionState.instructions)
    .filter((i) => i.status === status)
    .sort((a, b) => b.createdTime - a.createdTime);
}

export function getInstructionsByAssignee(equipmentId: string): Instruction[] {
  refreshKey();
  return Object.values(instructionState.instructions).filter(
    (i) => i.assignedEquipment === equipmentId
  );
}

export function useInstructionStore() {
  return {
    instructionState,
    pendingCount,
    activeCount,
    completedCount,
    errorCount,
    refreshKey,
    createInstruction,
    updateInstruction,
    assignInstruction,
    startInstruction,
    completeInstruction,
    cancelInstruction,
    failInstruction,
    getInstruction,
    getInstructionsByStatus,
    getInstructionsByAssignee,
  };
}
