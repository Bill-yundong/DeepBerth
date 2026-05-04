import { createSignal, batch } from 'solid-js';
import { createStore, produce } from 'solid-js/store';
import type { 
  SystemMetrics, 
  RealTimeMetrics, 
  HistoricalTrend, 
  Alert,
  AlertType,
  AlertSeverity,
  PortStateSnapshot
} from '../types';

interface MetricsStore {
  realTimeMetrics: RealTimeMetrics;
  historicalTrends: HistoricalTrend[];
  alerts: Alert[];
  unacknowledgedAlerts: Set<string>;
  snapshots: PortStateSnapshot[];
}

const initialRealTimeMetrics: RealTimeMetrics = {
  currentThroughput: 0,
  activeEquipments: 0,
  activeInstructions: 0,
  pendingInstructions: 0,
  avgWaitTime: 0,
  systemLoad: 0,
  lastUpdateTime: Date.now(),
};

const [metricsState, setMetricsState] = createStore<MetricsStore>({
  realTimeMetrics: initialRealTimeMetrics,
  historicalTrends: [],
  alerts: [],
  unacknowledgedAlerts: new Set(),
  snapshots: [],
});

const [unacknowledgedAlertCount, setUnacknowledgedAlertCount] = createSignal(0);
const [criticalAlertCount, setCriticalAlertCount] = createSignal(0);

function updateAlertCounts() {
  const unack = metricsState.unacknowledgedAlerts.size;
  setUnacknowledgedAlertCount(unack);

  const critical = metricsState.alerts.filter(
    (a) => a.severity === 'CRITICAL' && !a.acknowledged
  ).length;
  setCriticalAlertCount(critical);
}

function generateAlertId(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `ALT-${timestamp}-${random}`;
}

export function updateRealTimeMetrics(metrics: Partial<RealTimeMetrics>): void {
  const now = Date.now();
  setMetricsState('realTimeMetrics', produce((m) => {
    Object.assign(m, metrics, { lastUpdateTime: now });
  }));
}

export function addHistoricalTrend(trend: Omit<HistoricalTrend, 'timestamp'>): void {
  const fullTrend: HistoricalTrend = {
    ...trend,
    timestamp: Date.now(),
  };

  setMetricsState('historicalTrends', (trends) => {
    const newTrends = [...trends, fullTrend];
    if (newTrends.length > 1000) {
      return newTrends.slice(-1000);
    }
    return newTrends;
  });
}

export function createAlert(
  type: AlertType,
  severity: AlertSeverity,
  message: string,
  source: string
): Alert {
  const now = Date.now();
  const alert: Alert = {
    id: generateAlertId(),
    type,
    severity,
    message,
    source,
    timestamp: now,
    acknowledged: false,
  };

  batch(() => {
    setMetricsState('alerts', (alerts) => [...alerts, alert]);
    setMetricsState('unacknowledgedAlerts', (set) => {
      const newSet = new Set(set);
      newSet.add(alert.id);
      return newSet;
    });
    updateAlertCounts();
  });

  return alert;
}

export function acknowledgeAlert(alertId: string, acknowledgedBy: string): void {
  const alertIndex = metricsState.alerts.findIndex((a) => a.id === alertId);
  if (alertIndex === -1) return;

  const now = Date.now();
  batch(() => {
    setMetricsState('alerts', alertIndex, produce((a) => {
      if (a) {
        a.acknowledged = true;
        a.acknowledgedBy = acknowledgedBy;
        a.acknowledgedTime = now;
      }
    }));

    setMetricsState('unacknowledgedAlerts', (set) => {
      const newSet = new Set(set);
      newSet.delete(alertId);
      return newSet;
    });

    updateAlertCounts();
  });
}

export function acknowledgeAllAlerts(acknowledgedBy: string): void {
  const now = Date.now();
  batch(() => {
    setMetricsState('alerts', produce((alerts) => {
      alerts.forEach((a) => {
        if (!a.acknowledged) {
          a.acknowledged = true;
          a.acknowledgedBy = acknowledgedBy;
          a.acknowledgedTime = now;
        }
      });
    }));

    setMetricsState('unacknowledgedAlerts', () => new Set());
    updateAlertCounts();
  });
}

export function getAlertsBySeverity(severity: AlertSeverity): Alert[] {
  return metricsState.alerts.filter((a) => a.severity === severity);
}

export function getUnacknowledgedAlerts(): Alert[] {
  return metricsState.alerts.filter((a) => !a.acknowledged);
}

export function addSnapshot(snapshot: PortStateSnapshot): void {
  setMetricsState('snapshots', (snapshots) => {
    const newSnapshots = [...snapshots, snapshot];
    if (newSnapshots.length > 100) {
      return newSnapshots.slice(-100);
    }
    return newSnapshots;
  });
}

export function getLatestSnapshot(): PortStateSnapshot | undefined {
  const snapshots = metricsState.snapshots;
  return snapshots.length > 0 ? snapshots[snapshots.length - 1] : undefined;
}

export function getSnapshotsInRange(startTime: number, endTime: number): PortStateSnapshot[] {
  return metricsState.snapshots.filter(
    (s) => s.timestamp >= startTime && s.timestamp <= endTime
  );
}

export function getTrendsInRange(startTime: number, endTime: number): HistoricalTrend[] {
  return metricsState.historicalTrends.filter(
    (t) => t.timestamp >= startTime && t.timestamp <= endTime
  );
}

export function useMetricsStore() {
  return {
    metricsState,
    unacknowledgedAlertCount,
    criticalAlertCount,
    updateRealTimeMetrics,
    addHistoricalTrend,
    createAlert,
    acknowledgeAlert,
    acknowledgeAllAlerts,
    getAlertsBySeverity,
    getUnacknowledgedAlerts,
    addSnapshot,
    getLatestSnapshot,
    getSnapshotsInRange,
    getTrendsInRange,
  };
}
