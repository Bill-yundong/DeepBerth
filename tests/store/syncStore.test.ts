import { describe, it, expect, beforeEach } from 'vitest';
import {
  initializeConnection,
  connectSystem,
  disconnectSystem,
  updateHeartbeat,
  enqueueMessage,
  processMessage,
  confirmMessage,
  markMessageError,
  getConnection,
  getSyncStats,
  useSyncStore,
} from '../../src/store/syncStore';
import type { SystemId, SyncMessage } from '../../src/types';

describe('SyncStore - 多系统同步状态管理', () => {
  const store = useSyncStore();

  describe('系统连接管理', () => {
    it('应该能够初始化 TOS 系统连接', () => {
      initializeConnection('TOS');
      const connection = getConnection('TOS');
      expect(connection).toBeDefined();
      expect(connection?.systemId).toBe('TOS');
      expect(connection?.status).toBe('CONNECTING');
    });

    it('应该能够初始化 YMS 系统连接', () => {
      initializeConnection('YMS');
      const connection = getConnection('YMS');
      expect(connection).toBeDefined();
      expect(connection?.systemId).toBe('YMS');
    });

    it('应该能够初始化 AGV 系统连接', () => {
      initializeConnection('AGV');
      const connection = getConnection('AGV');
      expect(connection).toBeDefined();
      expect(connection?.systemId).toBe('AGV');
    });

    it('应该能够连接系统', () => {
      const systemId: SystemId = 'TOS';
      connectSystem(systemId);
      const connection = getConnection(systemId);
      expect(connection?.status).toBe('CONNECTED');
    });

    it('应该能够断开系统连接', () => {
      const systemId: SystemId = 'YMS';
      connectSystem(systemId);
      
      disconnectSystem(systemId);
      const connection = getConnection(systemId);
      expect(connection?.status).toBe('DISCONNECTED');
    });
  });

  describe('心跳更新', () => {
    it('应该能够更新心跳时间', () => {
      const systemId: SystemId = 'AGV';
      initializeConnection(systemId);
      connectSystem(systemId);

      const beforeHeartbeat = Date.now();
      updateHeartbeat(systemId, 50);
      
      const connection = getConnection(systemId);
      expect(connection?.lastHeartbeat).toBeGreaterThanOrEqual(beforeHeartbeat);
      expect(connection?.latency).toBe(50);
    });
  });

  describe('消息队列管理', () => {
    it('应该能够将消息加入队列', () => {
      const message: SyncMessage = {
        id: 'MSG-001',
        type: 'INSTRUCTION_UPDATE',
        targetSystem: 'TOS',
        sourceSystem: 'YMS',
        timestamp: Date.now(),
        payload: { instructionId: 'INS-001', status: 'ASSIGNED' },
      };

      const initialCount = store.pendingMessageCount();
      enqueueMessage(message);
      
      expect(store.pendingMessageCount()).toBeGreaterThan(initialCount);
    });

    it('应该能够处理消息', () => {
      const message: SyncMessage = {
        id: 'MSG-002',
        type: 'EQUIPMENT_STATUS',
        targetSystem: 'AGV',
        sourceSystem: 'TOS',
        timestamp: Date.now(),
        payload: { equipmentId: 'AGV-001', status: 'WORKING' },
      };

      enqueueMessage(message);
      const beforeCount = store.pendingMessageCount();
      
      processMessage(message);
      
      expect(store.pendingMessageCount()).toBeLessThan(beforeCount);
    });

    it('应该能够确认消息', () => {
      const message: SyncMessage = {
        id: 'MSG-003',
        type: 'CONTAINER_MOVE',
        targetSystem: 'YMS',
        sourceSystem: 'TOS',
        timestamp: Date.now(),
        payload: { containerId: 'MSKU1234567' },
      };

      enqueueMessage(message);
      processMessage(message);
      
      const beforeConfirm = Date.now();
      confirmMessage('MSG-003', 'YMS');
      
      const stats = getSyncStats();
      expect(stats.lastSyncTime).toBeGreaterThanOrEqual(beforeConfirm);
    });

    it('应该能够标记消息错误', () => {
      const message: SyncMessage = {
        id: 'MSG-004',
        type: 'UNKNOWN_TYPE',
        targetSystem: 'TOS',
        sourceSystem: 'YMS',
        timestamp: Date.now(),
        payload: {},
      };

      enqueueMessage(message);
      processMessage(message);
      
      const beforeError = getSyncStats();
      markMessageError('MSG-004', 'INVALID_TYPE', '未知的消息类型');
      
      const afterError = getSyncStats();
      expect(afterError.failedMessages).toBeGreaterThan(beforeError.failedMessages);
    });
  });

  describe('同步统计', () => {
    it('应该能够获取同步统计信息', () => {
      const stats = getSyncStats();
      
      expect(stats.totalMessages).toBeGreaterThanOrEqual(0);
      expect(stats.successfulMessages).toBeGreaterThanOrEqual(0);
      expect(stats.failedMessages).toBeGreaterThanOrEqual(0);
      expect(typeof stats.averageLatency).toBe('number');
      expect(typeof stats.syncRate).toBe('number');
    });

    it('成功消息数量应该正确统计', () => {
      const statsBefore = getSyncStats();
      const successBefore = statsBefore.successfulMessages;

      const message: SyncMessage = {
        id: `MSG-STATS-${Date.now()}`,
        type: 'TEST_STATS',
        targetSystem: 'TOS',
        sourceSystem: 'AGV',
        timestamp: Date.now(),
        payload: {},
      };

      enqueueMessage(message);
      processMessage(message);
      confirmMessage(message.id, 'TOS');

      const statsAfter = getSyncStats();
      expect(statsAfter.successfulMessages).toBeGreaterThan(successBefore);
    });
  });

  describe('同步选项配置', () => {
    it('应该能够获取同步状态', () => {
      const { syncStoreState } = store;
      
      expect(syncStoreState.options.retryInterval).toBeDefined();
      expect(syncStoreState.options.maxRetries).toBeDefined();
      expect(syncStoreState.options.timeout).toBeDefined();
      expect(syncStoreState.options.batchSize).toBeDefined();
    });
  });
});
