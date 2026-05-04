import { describe, it, expect, beforeEach } from 'vitest';
import {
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
  useYardStore,
} from '../../src/store/yardStore';
import type {
  YardBlock,
  YardSlot,
  Container,
  ContainerStatus,
  SearchCriteria,
} from '../../src/types';

describe('YardStore - 堆场管理和集装箱搜索', () => {
  const store = useYardStore();

  describe('堆场区块管理', () => {
    it('应该能够添加堆场区块', () => {
      const block: YardBlock = {
        id: 'TEST-A01',
        name: '测试堆场 A01',
        totalSlots: 100,
        occupiedSlots: 0,
        bayRange: { start: '01', end: '10' },
        rowRange: { start: 'A', end: 'E' },
        tierRange: { start: '01', end: '04' },
      };

      addBlock(block);
      
      const retrievedBlock = getBlock('TEST-A01');
      expect(retrievedBlock).toBeDefined();
      expect(retrievedBlock?.id).toBe('TEST-A01');
      expect(retrievedBlock?.name).toBe('测试堆场 A01');
    });

    it('应该能够获取所有区块', () => {
      const blockB: YardBlock = {
        id: 'TEST-B01',
        name: '测试堆场 B01',
        totalSlots: 80,
        occupiedSlots: 0,
        bayRange: { start: '01', end: '08' },
        rowRange: { start: 'A', end: 'D' },
        tierRange: { start: '01', end: '03' },
      };

      addBlock(blockB);
      
      expect(store.yardState.blocks.size).toBeGreaterThanOrEqual(1);
    });
  });

  describe('箱位管理', () => {
    beforeEach(() => {
      const block: YardBlock = {
        id: 'SLOT-TEST',
        name: '箱位测试堆场',
        totalSlots: 10,
        occupiedSlots: 0,
        bayRange: { start: '01', end: '02' },
        rowRange: { start: 'A', end: 'B' },
        tierRange: { start: '01', end: '02' },
      };
      addBlock(block);
    });

    it('应该能够添加箱位', () => {
      const slot: YardSlot = {
        id: 'SLOT-TEST-01-A-01',
        blockId: 'SLOT-TEST',
        bay: '01',
        row: 'A',
        tier: '01',
        status: 'EMPTY',
        lastUpdated: Date.now(),
      };

      addSlot(slot);
      
      const retrievedSlot = getSlot('SLOT-TEST-01-A-01');
      expect(retrievedSlot).toBeDefined();
      expect(retrievedSlot?.blockId).toBe('SLOT-TEST');
      expect(retrievedSlot?.status).toBe('EMPTY');
    });

    it('应该能够按区块获取箱位列表', () => {
      const slots: YardSlot[] = [
        { id: 'SLOT-TEST-01-A-02', blockId: 'SLOT-TEST', bay: '01', row: 'A', tier: '02', status: 'EMPTY', lastUpdated: Date.now() },
        { id: 'SLOT-TEST-01-B-01', blockId: 'SLOT-TEST', bay: '01', row: 'B', tier: '01', status: 'EMPTY', lastUpdated: Date.now() },
        { id: 'SLOT-TEST-01-B-02', blockId: 'SLOT-TEST', bay: '01', row: 'B', tier: '02', status: 'EMPTY', lastUpdated: Date.now() },
      ];

      slots.forEach((slot) => addSlot(slot));
      
      const blockSlots = getSlotsByBlock('SLOT-TEST');
      expect(blockSlots.length).toBeGreaterThanOrEqual(3);
    });

    it('应该能够更新箱位状态', () => {
      const slot: YardSlot = {
        id: 'SLOT-TEST-02-A-01',
        blockId: 'SLOT-TEST',
        bay: '02',
        row: 'A',
        tier: '01',
        status: 'EMPTY',
        lastUpdated: Date.now(),
      };

      addSlot(slot);
      
      updateSlotStatus('SLOT-TEST-02-A-01', 'OCCUPIED', 'MSKU-TEST-001');
      
      const updatedSlot = getSlot('SLOT-TEST-02-A-01');
      expect(updatedSlot?.status).toBe('OCCUPIED');
      expect(updatedSlot?.containerId).toBe('MSKU-TEST-001');
    });
  });

  describe('集装箱管理', () => {
    it('应该能够添加集装箱', () => {
      const container: Container = {
        id: 'MSKU-TEST-001',
        isoCode: '42G1',
        sizeType: '40',
        status: 'IN_YARD',
        currentLocation: { blockId: 'TEST-A01', bay: '01', row: 'A', tier: '01' },
        attributes: { isReefer: false, isHazardous: false, weight: 20000 },
        arrivalTime: Date.now(),
        createdBy: 'TOS',
      };

      addContainer(container);
      
      const retrievedContainer = getContainer('MSKU-TEST-001');
      expect(retrievedContainer).toBeDefined();
      expect(retrievedContainer?.id).toBe('MSKU-TEST-001');
      expect(retrievedContainer?.status).toBe('IN_YARD');
    });

    it('应该能够更新集装箱状态', () => {
      const container: Container = {
        id: 'MSKU-TEST-002',
        isoCode: '22G1',
        sizeType: '20',
        status: 'IN_YARD',
        currentLocation: { blockId: 'TEST-A01', bay: '01', row: 'A', tier: '02' },
        attributes: { isReefer: false, isHazardous: false, weight: 15000 },
        arrivalTime: Date.now(),
        createdBy: 'TOS',
      };

      addContainer(container);
      
      updateContainerStatus('MSKU-TEST-002', 'ON_TRUCK');
      
      const updatedContainer = getContainer('MSKU-TEST-002');
      expect(updatedContainer?.status).toBe('ON_TRUCK');
    });
  });

  describe('集装箱搜索', () => {
    beforeEach(() => {
      const testContainers: Container[] = [
        {
          id: 'SEARCH-MSKU-001',
          isoCode: '42G1',
          sizeType: '40',
          status: 'IN_YARD',
          currentLocation: { blockId: 'A01', bay: '01', row: 'A', tier: '01' },
          attributes: { isReefer: false, isHazardous: false, weight: 20000 },
          arrivalTime: Date.now() - 86400000,
          createdBy: 'TOS',
        },
        {
          id: 'SEARCH-MSKU-002',
          isoCode: '22R1',
          sizeType: '20',
          status: 'IN_YARD',
          currentLocation: { blockId: 'A01', bay: '02', row: 'B', tier: '02' },
          attributes: { isReefer: true, isHazardous: false, weight: 18000 },
          arrivalTime: Date.now() - 43200000,
          createdBy: 'YMS',
        },
        {
          id: 'SEARCH-MSKU-003',
          isoCode: '22G1',
          sizeType: '20',
          status: 'ON_AGV',
          currentLocation: { blockId: 'B01', bay: '03', row: 'C', tier: '01' },
          attributes: { isReefer: false, isHazardous: true, weight: 22000 },
          arrivalTime: Date.now(),
          createdBy: 'AGV',
        },
        {
          id: 'SEARCH-MSKU-004',
          isoCode: '42G1',
          sizeType: '40',
          status: 'AT_QUAY',
          currentLocation: { quayId: 'Q01' },
          attributes: { isReefer: false, isHazardous: false, weight: 19000 },
          arrivalTime: Date.now() - 172800000,
          createdBy: 'TOS',
        },
      ];

      testContainers.forEach((container) => addContainer(container));
    });

    it('应该能够按箱号搜索', () => {
      const criteria: SearchCriteria = { containerId: 'SEARCH-MSKU-001' };
      const result = searchContainers(criteria);
      
      expect(result.totalCount).toBe(1);
      expect(result.containers[0].id).toBe('SEARCH-MSKU-001');
    });

    it('应该能够按尺寸类型搜索', () => {
      const criteria: SearchCriteria = { sizeType: '40' };
      const result = searchContainers(criteria);
      
      expect(result.totalCount).toBeGreaterThanOrEqual(2);
      result.containers.forEach((c) => expect(c.sizeType).toBe('40'));
    });

    it('应该能够按状态搜索', () => {
      const criteria: SearchCriteria = { status: ['IN_YARD'] };
      const result = searchContainers(criteria);
      
      expect(result.totalCount).toBeGreaterThanOrEqual(2);
      result.containers.forEach((c) => expect(c.status).toBe('IN_YARD'));
    });

    it('应该能够按堆场区块搜索', () => {
      const criteria: SearchCriteria = { blockId: 'A01' };
      const result = searchContainers(criteria);
      
      expect(result.totalCount).toBeGreaterThanOrEqual(2);
      result.containers.forEach((c) => expect(c.currentLocation.blockId).toBe('A01'));
    });

    it('应该能够按冷藏箱属性搜索', () => {
      const criteria: SearchCriteria = { isReefer: true };
      const result = searchContainers(criteria);
      
      expect(result.totalCount).toBe(1);
      expect(result.containers[0].attributes.isReefer).toBe(true);
    });

    it('应该能够按危险品属性搜索', () => {
      const criteria: SearchCriteria = { isHazardous: true };
      const result = searchContainers(criteria);
      
      expect(result.totalCount).toBe(1);
      expect(result.containers[0].attributes.isHazardous).toBe(true);
    });

    it('应该能够组合多个搜索条件', () => {
      const criteria: SearchCriteria = {
        sizeType: '20',
        status: ['IN_YARD'],
        isReefer: true,
      };
      
      const result = searchContainers(criteria);
      
      expect(result.totalCount).toBe(1);
      const container = result.containers[0];
      expect(container.sizeType).toBe('20');
      expect(container.status).toBe('IN_YARD');
      expect(container.attributes.isReefer).toBe(true);
    });

    it('应该能够排序搜索结果', () => {
      const criteria: SearchCriteria = {
        sortBy: 'arrivalTime',
        sortOrder: 'desc',
      };
      
      const result = searchContainers(criteria);
      
      for (let i = 1; i < result.containers.length; i++) {
        expect(result.containers[i - 1].arrivalTime).toBeGreaterThanOrEqual(
          result.containers[i].arrivalTime
        );
      }
    });

    it('应该能够分页搜索结果', () => {
      const criteria: SearchCriteria = {
        limit: 2,
        offset: 2,
        sortBy: 'arrivalTime',
      };
      
      const result = searchContainers(criteria);
      
      expect(result.containers.length).toBeLessThanOrEqual(2);
      expect(result.totalCount).toBeGreaterThanOrEqual(result.containers.length);
    });

    it('应该返回搜索执行时间', () => {
      const criteria: SearchCriteria = { containerId: 'SEARCH-MSKU' };
      const result = searchContainers(criteria);
      
      expect(typeof result.searchTime).toBe('number');
      expect(result.searchTime).toBeGreaterThanOrEqual(0);
    });
  });
});
