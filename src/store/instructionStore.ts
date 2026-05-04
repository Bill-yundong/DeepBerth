import { createSignal, batch } from 'solid-js';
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
  instructions: Map<string, Instruction>;
  instructionsByStatus: Map<InstructionStatus, Set<string>>;
  instructionsByPriority: Map<PriorityLevel, Set<string>>;
  instructionsByType: Map<InstructionType, Set<string>>;
  instructionsByAssignee: Map<string, Set<string>>;
  subInstructions: Map<string, SubInstruction>;
  subInstructionsByParent: Map<string, Set<string>>;
}

const [instructionState, setInstructionState] = createStore<InstructionStore>({
  instructions: new Map(),
  instructionsByStatus: new Map([
    ['PENDING', new Set()],
    ['ASSIGNED', new Set()],
    ['IN_PROGRESS', new Set()],
    ['COMPLETED', new Set()],
    ['CANCELLED', new Set()],
    ['ERROR', new Set()],
  ]),
  instructionsByPriority: new Map([
    ['LOW', new Set()],
    ['NORMAL', new Set()],
    ['HIGH', new Set()],
    ['URGENT', new Set()],
  ]),
  instructionsByType: new Map([
    ['LOAD', new Set()],
    ['UNLOAD', new Set()],
    ['TRANSFER', new Set()],
    ['STORAGE', new Set()],
    ['RETRIEVAL', new Set()],
  ]),
  instructionsByAssignee: new Map(),
  subInstructions: new Map(),
  subInstructionsByParent: new Map(),
});

const [pendingCount, setPendingCount] = createSignal(0);
const [activeCount, setActiveCount] = createSignal(0);
const [completedCount, setCompletedCount] = createSignal(0);
const [errorCount, setErrorCount] = createSignal(0);

function updateDerivedCounts() {
  setPendingCount(instructionState.instructionsByStatus.get('PENDING')?.size || 0);
  setActiveCount(
    (instructionState.instructionsByStatus.get('ASSIGNED')?.size || 0) +
    (instructionState.instructionsByStatus.get('IN_PROGRESS')?.size || 0)
  );
  setCompletedCount(instructionState.instructionsByStatus.get('COMPLETED')?.size || 0);
  setErrorCount(instructionState.instructionsByStatus.get('ERROR')?.size || 0);
}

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
        state.instructions.set(instruction.id, instruction);

        const statusSet = state.instructionsByStatus.get(instruction.status);
        if (statusSet) {
          statusSet.add(instruction.id);
        }

        const prioritySet = state.instructionsByPriority.get(instruction.priority);
        if (prioritySet) {
          prioritySet.add(instruction.id);
        }

        const typeSet = state.instructionsByType.get(instruction.type);
        if (typeSet) {
          typeSet.add(instruction.id);
        }

        if (instruction.parentInstructionId) {
          const parent = state.instructions.get(instruction.parentInstructionId);
          if (parent) {
            parent.childInstructions = parent.childInstructions || [];
            parent.childInstructions.push(instruction.id);
          }
        }
      })
    );

    updateDerivedCounts();
  });

  return instruction;
}

export function updateInstruction(update: InstructionUpdate): void {
  const instruction = instructionState.instructions.get(update.instructionId);
  if (!instruction) return;

  batch(() => {
    setInstructionState(
      produce((state) => {
        if (update.status && update.status !== instruction.status) {
          const oldStatusSet = state.instructionsByStatus.get(instruction.status);
          if (oldStatusSet) {
            oldStatusSet.delete(instruction.id);
          }

          const newStatusSet = state.instructionsByStatus.get(update.status);
          if (newStatusSet) {
            newStatusSet.add(instruction.id);
          }
        }

        if (update.assignedEquipment) {
          if (instruction.assignedEquipment) {
            const oldAssigneeSet = state.instructionsByAssignee.get(instruction.assignedEquipment);
            if (oldAssigneeSet) {
              oldAssigneeSet.delete(instruction.id);
            }
          }

          let newAssigneeSet = state.instructionsByAssignee.get(update.assignedEquipment);
          if (!newAssigneeSet) {
            newAssigneeSet = new Set();
            state.instructionsByAssignee.set(update.assignedEquipment, newAssigneeSet);
          }
          newAssigneeSet.add(instruction.id);
        }

        const ins = state.instructions.get(instruction.id);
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

    updateDerivedCounts();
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
  return instructionState.instructions.get(id);
}

export function getInstructionsByStatus(status: InstructionStatus): Instruction[] {
  const ids = instructionState.instructionsByStatus.get(status);
  if (!ids) return [];

  return Array.from(ids)
    .map((id) => instructionState.instructions.get(id))
    .filter((ins): ins is Instruction => ins !== undefined);
}

export function getInstructionsByAssignee(equipmentId: string): Instruction[] {
  const ids = instructionState.instructionsByAssignee.get(equipmentId);
  if (!ids) return [];

  return Array.from(ids)
    .map((id) => instructionState.instructions.get(id))
    .filter((ins): ins is Instruction => ins !== undefined);
}

export function useInstructionStore() {
  return {
    instructionState,
    pendingCount,
    activeCount,
    completedCount,
    errorCount,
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
