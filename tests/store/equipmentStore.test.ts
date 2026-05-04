import { describe, it, expect, beforeEach } from 'vitest';
import {
  addEquipment,
  updateEquipmentStatus,
  updateEquipmentPosition,
  assignTask,
  completeTask,
  getEquipment,
  getEquipmentsByStatus,
  getEquipmentsByType,
  useEquipmentStore,
} from '../../src/store/equipmentStore';
import type {
  Equipment,
  EquipmentStatus,
  EquipmentType,
  Position,
} from '../../src/types';

describe('EquipmentStore - 设备状态管理', () => {
  const store = useEquipmentStore();

  beforeEach(() => {});

  describe('设备类型验证', () => {
    it('应该支持 QC (岸桥) 设备类型', () => {
      const qcEquipment: Equipment = {
        id: 'QC-001',
        type: 'QC',
        name: '岸桥一号',
        status: 'IDLE',
        position: { x: 100, y: 200, z: 0 },
        lastUpdateTime: Date.now(),
      };

      addEquipment(qcEquipment);

      const equipment = getEquipment('QC-001');
      expect(equipment?.type).toBe('QC');
    });

    it('应该支持 RTG (轮胎吊) 设备类型', () => {
      const rtgEquipment: Equipment = {
        id: 'RTG-001',
        type: 'RTG',
        name: '轮胎吊一号',
        status: 'IDLE',
        position: { x: 300, y: 400, z: 0 },
        lastUpdateTime: Date.now(),
      };

      addEquipment(rtgEquipment);

      const equipment = getEquipment('RTG-001');
      expect(equipment?.type).toBe('RTG');
    });

    it('应该支持 AGV (自动导引车) 设备类型', () => {
      const agvEquipment: Equipment = {
        id: 'AGV-001',
        type: 'AGV',
        name: '自动导引车一号',
        status: 'IDLE',
        position: { x: 500, y: 600, z: 0 },
        lastUpdateTime: Date.now(),
      };

      addEquipment(agvEquipment);

      const equipment = getEquipment('AGV-001');
      expect(equipment?.type).toBe('AGV');
    });

    it('应该支持 ASC (自动化堆场起重机) 设备类型', () => {
      const ascEquipment: Equipment = {
        id: 'ASC-001',
        type: 'ASC',
        name: '自动化堆场起重机',
        status: 'IDLE',
        position: { x: 700, y: 800, z: 0 },
        lastUpdateTime: Date.now(),
      };

      addEquipment(ascEquipment);

      const equipment = getEquipment('ASC-001');
      expect(equipment?.type).toBe('ASC');
    });
  });

  describe('设备状态管理', () => {
    beforeEach(() => {
      const testEquipment: Equipment = {
        id: 'TEST-001',
        type: 'AGV',
        name: '测试设备',
        status: 'IDLE',
        position: { x: 0, y: 0, z: 0 },
        lastUpdateTime: Date.now(),
      };
      addEquipment(testEquipment);
    });

    it('应该能够将设备状态从 IDLE 改为 WORKING', () => {
      const equipmentBefore = getEquipment('TEST-001');
      expect(equipmentBefore?.status).toBe('IDLE');

      updateEquipmentStatus('TEST-001', 'WORKING');

      const equipmentAfter = getEquipment('TEST-001');
      expect(equipmentAfter?.status).toBe('WORKING');
    });

    it('应该能够将设备状态从 WORKING 改为 MAINTENANCE', () => {
      updateEquipmentStatus('TEST-001', 'WORKING');
      expect(getEquipment('TEST-001')?.status).toBe('WORKING');

      updateEquipmentStatus('TEST-001', 'MAINTENANCE');
      expect(getEquipment('TEST-001')?.status).toBe('MAINTENANCE');
    });

    it('应该能够将设备状态标记为 ERROR', () => {
      updateEquipmentStatus('TEST-001', 'ERROR');
      expect(getEquipment('TEST-001')?.status).toBe('ERROR');
    });

    it('应该能够将设备状态标记为 OFFLINE', () => {
      updateEquipmentStatus('TEST-001', 'OFFLINE');
      expect(getEquipment('TEST-001')?.status).toBe('OFFLINE');
    });
  });

  describe('设备位置更新', () => {
    it('应该能够更新设备位置', () => {
      const equipment: Equipment = {
        id: 'POS-TEST-001',
        type: 'AGV',
        name: '位置测试设备',
        status: 'WORKING',
        position: { x: 100, y: 100, z: 0 },
        lastUpdateTime: Date.now(),
      };
      addEquipment(equipment);

      const newPosition: Position = { x: 200, y: 300, z: 5 };
      updateEquipmentPosition('POS-TEST-001', newPosition);

      const updatedEquipment = getEquipment('POS-TEST-001');
      expect(updatedEquipment?.position.x).toBe(200);
      expect(updatedEquipment?.position.y).toBe(300);
      expect(updatedEquipment?.position.z).toBe(5);
    });
  });

  describe('任务分配', () => {
    beforeEach(() => {
      const taskEquipment: Equipment = {
        id: 'TASK-TEST-001',
        type: 'QC',
        name: '任务测试设备',
        status: 'IDLE',
        position: { x: 0, y: 0, z: 0 },
        lastUpdateTime: Date.now(),
      };
      addEquipment(taskEquipment);
    });

    it('应该能够分配任务给设备', () => {
      const equipmentBefore = getEquipment('TASK-TEST-001');
      expect(equipmentBefore?.status).toBe('IDLE');
      expect(equipmentBefore?.currentTaskId).toBeUndefined();

      assignTask('TASK-TEST-001', 'TASK-INS-001');

      const equipmentAfter = getEquipment('TASK-TEST-001');
      expect(equipmentAfter?.status).toBe('WORKING');
      expect(equipmentAfter?.currentTaskId).toBe('TASK-INS-001');
    });

    it('应该能够完成设备任务', () => {
      assignTask('TASK-TEST-001', 'TASK-INS-002');
      const equipmentBefore = getEquipment('TASK-TEST-001');
      expect(equipmentBefore?.status).toBe('WORKING');

      completeTask('TASK-TEST-001');

      const equipmentAfter = getEquipment('TASK-TEST-001');
      expect(equipmentAfter?.status).toBe('IDLE');
      expect(equipmentAfter?.currentTaskId).toBeUndefined();
    });
  });

  describe('设备分类查询', () => {
    beforeEach(() => {
      const types: EquipmentType[] = ['QC', 'RTG', 'AGV', 'ASC'];
      const statuses: EquipmentStatus[] = ['IDLE', 'WORKING', 'MAINTENANCE'];

      for (let i = 0; i < 12; i++) {
        const type = types[i % 4] as EquipmentType;
        const status = statuses[Math.floor(i / 4) % 3] as EquipmentStatus;
        addEquipment({
          id: `QUERY-TEST-${i}`,
          type,
          name: `${type}-${i}`,
          status,
          position: { x: i * 100, y: i * 100, z: 0 },
          lastUpdateTime: Date.now(),
        });
      }
    });

    it('应该能够按类型查询设备', () => {
      const qcEquipments = getEquipmentsByType('QC');
      const rtgEquipments = getEquipmentsByType('RTG');
      const agvEquipments = getEquipmentsByType('AGV');
      const ascEquipments = getEquipmentsByType('ASC');

      expect(qcEquipments.length).toBeGreaterThanOrEqual(1);
      expect(rtgEquipments.length).toBeGreaterThanOrEqual(1);
      expect(agvEquipments.length).toBeGreaterThanOrEqual(1);
      expect(ascEquipments.length).toBeGreaterThanOrEqual(1);

      qcEquipments.forEach((eq) => expect(eq.type).toBe('QC'));
      rtgEquipments.forEach((eq) => expect(eq.type).toBe('RTG'));
      agvEquipments.forEach((eq) => expect(eq.type).toBe('AGV'));
      ascEquipments.forEach((eq) => expect(eq.type).toBe('ASC'));
    });

    it('应该能够按状态查询设备', () => {
      const idleEquipments = getEquipmentsByStatus('IDLE');
      const workingEquipments = getEquipmentsByStatus('WORKING');
      const maintenanceEquipments = getEquipmentsByStatus('MAINTENANCE');

      expect(idleEquipments.length).toBeGreaterThanOrEqual(1);
      expect(workingEquipments.length).toBeGreaterThanOrEqual(1);
      expect(maintenanceEquipments.length).toBeGreaterThanOrEqual(1);

      idleEquipments.forEach((eq) => expect(eq.status).toBe('IDLE'));
      workingEquipments.forEach((eq) => expect(eq.status).toBe('WORKING'));
      maintenanceEquipments.forEach((eq) => 
        expect(['MAINTENANCE', 'OFFLINE']).toContain(eq.status)
      );
    });
  });

  describe('响应式统计', () => {
    it('应该正确跟踪活跃设备数量', () => {
      const store = useEquipmentStore();
      const activeBefore = store.activeEquipmentCount();

      const newEquipment: Equipment = {
        id: 'STATS-TEST-001',
        type: 'AGV',
        name: '统计测试设备',
        status: 'IDLE',
        position: { x: 0, y: 0, z: 0 },
        lastUpdateTime: Date.now(),
      };
      addEquipment(newEquipment);

      const idleBefore = store.idleEquipmentCount();
      expect(store.idleEquipmentCount()).toBeGreaterThanOrEqual(1);

      updateEquipmentStatus('STATS-TEST-001', 'WORKING');
      
      expect(store.activeEquipmentCount()).toBeGreaterThan(activeBefore);
    });

    it('应该正确跟踪错误设备数量', () => {
      const store = useEquipmentStore();
      
      const errorEquipment: Equipment = {
        id: 'ERROR-TEST-001',
        type: 'QC',
        name: '错误测试设备',
        status: 'IDLE',
        position: { x: 0, y: 0, z: 0 },
        lastUpdateTime: Date.now(),
      };
      addEquipment(errorEquipment);

      const errorBefore = store.errorEquipmentCount();

      updateEquipmentStatus('ERROR-TEST-001', 'ERROR');
      
      expect(store.errorEquipmentCount()).toBeGreaterThan(errorBefore);
    });
  });
});
