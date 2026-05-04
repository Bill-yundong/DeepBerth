import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createEffect, createSignal, batch, untrack } from 'solid-js';
import {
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
  useInstructionStore,
} from '../../src/store/instructionStore';
import type { Instruction, InstructionStatus, PriorityLevel, InstructionType } from '../../src/types';

describe('InstructionStore - 装卸指令状态管理', () => {
  const store = useInstructionStore();
  let instructionId: string;
  let effectExecutions: number[] = [];

  beforeEach(() => {
    effectExecutions = [];
  });

  describe('指令生命周期管理', () => {
    it('应该能够创建新指令', () => {
      const instruction = createInstruction(
        'LOAD',
        'MSKU1234567',
        { type: 'QUAYSIDE', description: '码头1号泊位' },
        { type: 'YARD', blockId: 'A01' },
        { priority: 'HIGH' }
      );

      expect(instruction).toBeDefined();
      expect(instruction.id).toMatch(/^INS-/);
      expect(instruction.containerId).toBe('MSKU1234567');
      expect(instruction.status).toBe('PENDING');
      expect(instruction.priority).toBe('HIGH');
      instructionId = instruction.id;
    });

    it('创建的指令应该可通过 getInstruction 获取', () => {
      const instruction = getInstruction(instructionId);
      expect(instruction).toBeDefined();
      expect(instruction?.id).toBe(instructionId);
    });

    it('创建的指令应该出现在待处理列表中', () => {
      const pendingInstructions = getInstructionsByStatus('PENDING');
      expect(pendingInstructions.length).toBeGreaterThan(0);
      expect(pendingInstructions.some((i) => i.id === instructionId)).toBe(true);
    });

    it('应该能够分配设备给指令', () => {
      const instructionBefore = getInstruction(instructionId);
      expect(instructionBefore?.status).toBe('PENDING');

      assignInstruction(instructionId, 'AGV-001', 'TOS');

      const instructionAfter = getInstruction(instructionId);
      expect(instructionAfter?.status).toBe('ASSIGNED');
      expect(instructionAfter?.assignedEquipment).toBe('AGV-001');
    });

    it('应该能够开始执行指令', () => {
      const instructionBefore = getInstruction(instructionId);
      expect(instructionBefore?.status).toBe('ASSIGNED');

      startInstruction(instructionId, 'AGV');

      const instructionAfter = getInstruction(instructionId);
      expect(instructionAfter?.status).toBe('IN_PROGRESS');
    });

    it('应该能够完成指令', () => {
      const instructionBefore = getInstruction(instructionId);
      expect(instructionBefore?.status).toBe('IN_PROGRESS');

      completeInstruction(instructionId, 'TOS');

      const instructionAfter = getInstruction(instructionId);
      expect(instructionAfter?.status).toBe('COMPLETED');
    });

    it('应该能够取消指令', () => {
      const instruction = createInstruction(
        'UNLOAD',
        'MSKU7654321',
        { type: 'VESSEL', vesselId: 'V-001' },
        { type: 'QUAYSIDE' },
        { priority: 'NORMAL' }
      );

      cancelInstruction(instruction.id, 'YMS', '用户取消操作');
      
      const cancelledInstruction = getInstruction(instruction.id);
      expect(cancelledInstruction?.status).toBe('CANCELLED');
    });

    it('应该能够标记指令失败', () => {
      const instruction = createInstruction(
        'TRANSFER',
        'MSKU9999999',
        { type: 'YARD', blockId: 'A01' },
        { type: 'YARD', blockId: 'B05' },
        { priority: 'LOW' }
      );

      failInstruction(instruction.id, 'AGV', '设备故障');
      
      const failedInstruction = getInstruction(instruction.id);
      expect(failedInstruction?.status).toBe('ERROR');
    });

    it('应该正确统计各状态指令数量', () => {
      const store = useInstructionStore();
      
      expect(store.pendingCount()).toBeGreaterThanOrEqual(0);
      expect(store.activeCount()).toBeGreaterThanOrEqual(0);
      expect(store.completedCount()).toBeGreaterThanOrEqual(1);
      expect(store.errorCount()).toBeGreaterThanOrEqual(0);
    });
  });

  describe('响应式更新测试 (关键修复验证)', () => {
    it('状态变更应该触发响应式更新', async () => {
      const testInstruction = createInstruction(
        'STORAGE',
        'TEST-REACTIVE-001',
        { type: 'QUAYSIDE' },
        { type: 'YARD', blockId: 'C01' },
        { priority: 'URGENT' }
      );

      const updateTracker = createSignal(0);
      const [updateCount, setUpdateCount] = updateTracker;
      
      let capturedStatus: InstructionStatus[] = [];

      createEffect(() => {
        const instructions = getInstructionsByStatus('PENDING');
        capturedStatus.push('PENDING');
        setUpdateCount((c) => c + 1);
      });

      await new Promise((resolve) => setTimeout(resolve, 10));
      const initialCount = untrack(updateCount);
      
      assignInstruction(testInstruction.id, 'QC-01', 'TOS');
      
      await new Promise((resolve) => setTimeout(resolve, 10));
      const afterAssignCount = untrack(updateCount);
      
      expect(afterAssignCount).toBeGreaterThan(initialCount);
    });

    it('指令状态变化应该反映在 getInstructionsByStatus 中', () => {
      const reactiveTestInstruction = createInstruction(
        'RETRIEVAL',
        'REACTIVE-TEST-002',
        { type: 'YARD', blockId: 'D03' },
        { type: 'QUAYSIDE' },
        { priority: 'HIGH' }
      );

      const pendingBefore = getInstructionsByStatus('PENDING');
      expect(pendingBefore.some((i) => i.id === reactiveTestInstruction.id)).toBe(true);

      const assignedBefore = getInstructionsByStatus('ASSIGNED');
      expect(assignedBefore.some((i) => i.id === reactiveTestInstruction.id)).toBe(false);

      assignInstruction(reactiveTestInstruction.id, 'RTG-05', 'YMS');

      const pendingAfter = getInstructionsByStatus('PENDING');
      expect(pendingAfter.some((i) => i.id === reactiveTestInstruction.id)).toBe(false);

      const assignedAfter = getInstructionsByStatus('ASSIGNED');
      expect(assignedAfter.some((i) => i.id === reactiveTestInstruction.id)).toBe(true);
    });

    it('按设备查询指令应该支持正确的响应式更新', () => {
      const equipmentId = 'AGV-TEST-999';
      
      const ins1 = createInstruction(
        'LOAD',
        'AGV-TEST-C1',
        { type: 'YARD', blockId: 'E01' },
        { type: 'QUAYSIDE' },
        { priority: 'NORMAL' }
      );

      assignInstruction(ins1.id, equipmentId, 'TOS');

      const assignedInstructions = getInstructionsByAssignee(equipmentId);
      expect(assignedInstructions.length).toBe(1);
      expect(assignedInstructions[0].id).toBe(ins1.id);
    });

    it('refreshKey 应该正确触发更新', () => {
      const store = useInstructionStore();
      const keyBefore = store.refreshKey();

      const testIns = createInstruction(
        'TRANSFER',
        'REFRESH-KEY-TEST',
        { type: 'YARD', blockId: 'A01' },
        { type: 'YARD', blockId: 'B01' }
      );

      const keyAfter = store.refreshKey();
      expect(keyAfter).toBeGreaterThan(keyBefore);
    });
  });

  describe('批量操作测试', () => {
    it('应该支持创建多个指令并正确维护统计', () => {
      const store = useInstructionStore();
      const initialPending = store.pendingCount();

      const instructions: Instruction[] = [];
      for (let i = 0; i < 5; i++) {
        instructions.push(
          createInstruction(
            ['LOAD', 'UNLOAD', 'TRANSFER'][i % 3] as InstructionType,
            `BATCH-${i}`,
            { type: 'QUAYSIDE' },
            { type: 'YARD', blockId: `F${i + 1}` },
            { priority: ['LOW', 'NORMAL', 'HIGH', 'URGENT'][i % 4] as PriorityLevel }
          )
        );
      }

      expect(store.pendingCount()).toBe(initialPending + 5);
      
      instructions.forEach((ins, index) => {
        if (index < 3) {
          assignInstruction(ins.id, `EQ-${index}`, 'TOS');
        }
      });

      expect(store.pendingCount()).toBe(initialPending + 2);
      expect(store.activeCount()).toBeGreaterThanOrEqual(3);
    });
  });
});
