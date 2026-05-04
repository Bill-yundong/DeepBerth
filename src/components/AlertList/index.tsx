import { createMemo, For, createSignal, createEffect } from 'solid-js';
import { useMetricsStore } from '../../store';
import type { Alert, AlertType, AlertSeverity } from '../../types';
import './AlertList.css';

const ALERT_TYPE_NAMES: Record<AlertType, string> = {
  EQUIPMENT_ERROR: '设备故障',
  INSTRUCTION_DELAY: '指令延迟',
  YARD_FULL: '堆场已满',
  BATTERY_LOW: '电量不足',
  MAINTENANCE_DUE: '维护到期',
  COMMUNICATION_FAILURE: '通信故障',
};

const SEVERITY_NAMES: Record<AlertSeverity, string> = {
  INFO: '信息',
  WARNING: '警告',
  ERROR: '错误',
  CRITICAL: '严重',
};

const SEVERITY_COLORS: Record<AlertSeverity, { bg: string; text: string; border: string }> = {
  INFO: { bg: 'rgba(88, 166, 255, 0.1)', text: '#58a6ff', border: 'rgba(88, 166, 255, 0.3)' },
  WARNING: { bg: 'rgba(210, 153, 34, 0.1)', text: '#d29922', border: 'rgba(210, 153, 34, 0.3)' },
  ERROR: { bg: 'rgba(248, 81, 73, 0.1)', text: '#f85149', border: 'rgba(248, 81, 73, 0.3)' },
  CRITICAL: { bg: 'rgba(248, 81, 73, 0.2)', text: '#f85149', border: 'rgba(248, 81, 73, 0.5)' },
};

export default function AlertList() {
  const metricsStore = useMetricsStore();
  const [showOnlyUnacknowledged, setShowOnlyUnacknowledged] = createSignal(true);

  const filteredAlerts = createMemo(() => {
    let alerts = metricsStore.getUnacknowledgedAlerts();
    if (!showOnlyUnacknowledged()) {
      alerts = metricsStore.metricsState.alerts;
    }
    
    return [...alerts].sort((a, b) => {
      const severityOrder = { CRITICAL: 0, ERROR: 1, WARNING: 2, INFO: 3 };
      const severityDiff = severityOrder[a.severity] - severityOrder[b.severity];
      if (severityDiff !== 0) return severityDiff;
      return b.timestamp - a.timestamp;
    });
  });

  const alertStats = createMemo(() => {
    const alerts = metricsStore.metricsState.alerts;
    return {
      total: alerts.length,
      unacknowledged: metricsStore.unacknowledgedAlertCount(),
      critical: metricsStore.criticalAlertCount(),
    };
  });

  const addSampleAlert = () => {
    const types: AlertType[] = [
      'EQUIPMENT_ERROR',
      'INSTRUCTION_DELAY',
      'YARD_FULL',
      'BATTERY_LOW',
      'MAINTENANCE_DUE',
      'COMMUNICATION_FAILURE',
    ];
    const severities: AlertSeverity[] = ['INFO', 'WARNING', 'ERROR', 'CRITICAL'];
    const sources = ['QC-01', 'RTG-05', 'AGV-12', 'TOS', 'YMS', 'AGV-SYSTEM'];
    
    const type = types[Math.floor(Math.random() * types.length)];
    const severity = severities[Math.floor(Math.random() * severities.length)];
    const source = sources[Math.floor(Math.random() * sources.length)];
    
    const messages: Record<AlertType, string[]> = {
      EQUIPMENT_ERROR: ['设备通信异常', '设备故障需要检修', '设备状态异常'],
      INSTRUCTION_DELAY: ['指令执行超时', '指令等待时间过长'],
      YARD_FULL: ['堆场容量已达90%', '堆场区块已满'],
      BATTERY_LOW: ['AGV电量不足20%', '设备电量过低'],
      MAINTENANCE_DUE: ['设备维护到期', '定期检查提醒'],
      COMMUNICATION_FAILURE: ['系统通信中断', '网络连接异常'],
    };
    
    const message = messages[type][Math.floor(Math.random() * messages[type].length)];
    
    metricsStore.createAlert(type, severity, message, source);
  };

  const acknowledgeAlert = (alertId: string) => {
    metricsStore.acknowledgeAlert(alertId, 'operator');
  };

  const acknowledgeAllAlerts = () => {
    metricsStore.acknowledgeAllAlerts('operator');
  };

  createEffect(() => {
    if (metricsStore.metricsState.alerts.length === 0) {
      for (let i = 0; i < 3; i++) {
        addSampleAlert();
      }
    }
  });

  const formatTime = (timestamp: number): string => {
    const now = Date.now();
    const diff = now - timestamp;
    
    if (diff < 60000) return `${Math.floor(diff / 1000)}秒前`;
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
    
    return new Date(timestamp).toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div class="alert-list">
      <div class="list-header">
        <h2 class="section-title">系统告警</h2>
        <div class="list-controls">
          <label class="checkbox-label">
            <input 
              type="checkbox"
              checked={showOnlyUnacknowledged()}
              onChange={(e) => setShowOnlyUnacknowledged(e.target.checked)}
            />
            <span>仅显示未确认</span>
          </label>
          <button 
            class="acknowledge-all-btn"
            onClick={acknowledgeAllAlerts}
            disabled={metricsStore.unacknowledgedAlertCount() === 0}
          >
            全部确认
          </button>
          <button class="add-btn" onClick={addSampleAlert}>
            + 添加模拟告警
          </button>
        </div>
      </div>

      <div class="stats-bar">
        <div class="stat-item">
          <span class="stat-label">总告警</span>
          <span class="stat-value total">{alertStats().total}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">未确认</span>
          <span class="stat-value unacknowledged">{alertStats().unacknowledged}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">严重</span>
          <span class="stat-value critical">{alertStats().critical}</span>
        </div>
      </div>

      <div class="alerts-container">
        <For each={filteredAlerts()}>
          {(alert) => {
            const colors = SEVERITY_COLORS[alert.severity];
            return (
              <div 
                class={`alert-card ${alert.severity.toLowerCase()} ${alert.acknowledged ? 'acknowledged' : ''}`}
                style={{
                  background: colors.bg,
                  'border-color': colors.border,
                }}
              >
                <div class="alert-header">
                  <div class="alert-icon" style={{ color: colors.text }}>
                    {alert.severity === 'CRITICAL' || alert.severity === 'ERROR' ? '⚠️' : 
                     alert.severity === 'WARNING' ? '⚡' : 'ℹ️'}
                  </div>
                  <div class="alert-info">
                    <div class="alert-type" style={{ color: colors.text }}>
                      {ALERT_TYPE_NAMES[alert.type]}
                    </div>
                    <div class="alert-severity">
                      <span 
                        class="severity-badge"
                        style={{ background: colors.bg, color: colors.text, 'border-color': colors.border }}
                      >
                        {SEVERITY_NAMES[alert.severity]}
                      </span>
                    </div>
                  </div>
                  <div class="alert-source">
                    <span class="source-label">来源</span>
                    <span class="source-value">{alert.source}</span>
                  </div>
                </div>
                
                <div class="alert-body">
                  <p class="alert-message">{alert.message}</p>
                </div>
                
                <div class="alert-footer">
                  <span class="alert-time">
                    {formatTime(alert.timestamp)}
                  </span>
                  {!alert.acknowledged && (
                    <button 
                      class="acknowledge-btn"
                      onClick={() => acknowledgeAlert(alert.id)}
                    >
                      确认
                    </button>
                  )}
                  {alert.acknowledged && alert.acknowledgedBy && (
                    <span class="acknowledged-info">
                      已由 {alert.acknowledgedBy} 于 {formatTime(alert.acknowledgedTime!)} 确认
                    </span>
                  )}
                </div>
              </div>
            );
          }}
        </For>
        
        {filteredAlerts().length === 0 && (
          <div class="empty-state">
            <div class="empty-icon">✅</div>
            <p>暂无告警</p>
            <button class="add-btn" onClick={addSampleAlert}>
              添加模拟告警
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
