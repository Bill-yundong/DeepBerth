import { createMemo, For } from 'solid-js';
import { useSyncStore } from '../../store';
import type { SystemId } from '../../types';
import './SystemStatus.css';

const SYSTEM_NAMES: Record<SystemId, string> = {
  TOS: '码头操作系统 (TOS)',
  YMS: '堆场管理系统 (YMS)',
  AGV: '自动导引车 (AGV)',
};

const SYSTEM_ICONS: Record<SystemId, string> = {
  TOS: '🖥️',
  YMS: '📦',
  AGV: '🚛',
};

export default function SystemStatus() {
  const syncStore = useSyncStore();

  const systems = createMemo(() => {
    const { syncStoreState } = syncStore;
    const connections = syncStoreState.connections;
    const isConnected = syncStoreState.syncState.isConnected;
    
    return (['TOS', 'YMS', 'AGV'] as SystemId[]).map((systemId) => {
      const connection = connections.get(systemId);
      return {
        id: systemId,
        name: SYSTEM_NAMES[systemId],
        icon: SYSTEM_ICONS[systemId],
        connected: isConnected[systemId] || false,
        latency: connection?.latency || 0,
        lastSync: syncStoreState.syncState.lastSyncTime[systemId] || 0,
      };
    });
  });

  const stats = createMemo(() => {
    return syncStore.getSyncStats();
  });

  const formatLatency = (ms: number): string => {
    if (ms < 100) return `${ms}ms (优秀)`;
    if (ms < 500) return `${ms}ms (良好)`;
    return `${ms}ms (延迟)`;
  };

  const formatLastSync = (timestamp: number): string => {
    if (timestamp === 0) return '从未同步';
    const diff = Date.now() - timestamp;
    if (diff < 1000) return '刚刚';
    if (diff < 60000) return `${Math.floor(diff / 1000)}秒前`;
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
    return new Date(timestamp).toLocaleString('zh-CN');
  };

  return (
    <div class="system-status">
      <h2 class="section-title">系统连接状态</h2>
      
      <div class="systems-grid">
        <For each={systems()}>
          {(system) => (
            <div 
              class={`system-card ${system.connected ? 'connected' : 'disconnected'}`}
            >
              <div class="system-header">
                <span class="system-icon">{system.icon}</span>
                <div class="system-info">
                  <h3 class="system-name">{system.name}</h3>
                  <div class={`connection-status ${system.connected ? 'connected' : 'disconnected'}`}>
                    <span class="status-dot"></span>
                    <span>{system.connected ? '已连接' : '未连接'}</span>
                  </div>
                </div>
              </div>
              
              <div class="system-metrics">
                <div class="metric-row">
                  <span class="metric-name">网络延迟</span>
                  <span class={`metric-value ${system.latency > 500 ? 'warning' : ''}`}>
                    {formatLatency(system.latency)}
                  </span>
                </div>
                <div class="metric-row">
                  <span class="metric-name">最后同步</span>
                  <span class="metric-value">{formatLastSync(system.lastSync)}</span>
                </div>
              </div>
            </div>
          )}
        </For>
      </div>

      <div class="sync-overview">
        <h3 class="subsection-title">同步概览</h3>
        <div class="overview-grid">
          <div class="overview-item">
            <span class="overview-label">总消息数</span>
            <span class="overview-value">{stats().totalMessages}</span>
          </div>
          <div class="overview-item success">
            <span class="overview-label">成功消息</span>
            <span class="overview-value">{stats().successfulMessages}</span>
          </div>
          <div class="overview-item error">
            <span class="overview-label">失败消息</span>
            <span class="overview-value">{stats().failedMessages}</span>
          </div>
          <div class="overview-item">
            <span class="overview-label">同步率</span>
            <span class="overview-value">{stats().syncRate.toFixed(1)}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
