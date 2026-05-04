import { createEffect, onCleanup, Show } from 'solid-js';
import { 
  useEquipmentStore, 
  useInstructionStore, 
  useMetricsStore,
  useSyncStore 
} from '../../store';
import SystemStatus from '../SystemStatus';
import EquipmentMonitor from '../EquipmentMonitor';
import InstructionPanel from '../InstructionPanel';
import AlertList from '../AlertList';
import './Dashboard.css';

export default function Dashboard() {
  const equipmentStore = useEquipmentStore();
  const instructionStore = useInstructionStore();
  const metricsStore = useMetricsStore();
  const syncStore = useSyncStore();

  createEffect(() => {
    console.log('[Dashboard] Dashboard mounted');
    
    onCleanup(() => {
      console.log('[Dashboard] Dashboard unmounted');
    });
  });

  return (
    <div class="dashboard">
      <header class="dashboard-header">
        <h1 class="dashboard-title">DeepBerth 港机协同调度中心</h1>
        <div class="header-metrics">
          <div class="metric-card">
            <span class="metric-label">活跃设备</span>
            <span class="metric-value">{equipmentStore.activeEquipmentCount()}</span>
          </div>
          <div class="metric-card">
            <span class="metric-label">待处理指令</span>
            <span class="metric-value">{instructionStore.pendingCount()}</span>
          </div>
          <div class="metric-card">
            <span class="metric-label">进行中</span>
            <span class="metric-value">{instructionStore.activeCount()}</span>
          </div>
          <div class="metric-card">
            <span class="metric-label">未确认告警</span>
            <span class="metric-value critical">{metricsStore.unacknowledgedAlertCount()}</span>
          </div>
        </div>
      </header>

      <main class="dashboard-main">
        <section class="dashboard-section">
          <SystemStatus />
        </section>

        <section class="dashboard-section">
          <EquipmentMonitor />
        </section>

        <section class="dashboard-section">
          <InstructionPanel />
        </section>

        <section class="dashboard-section">
          <AlertList />
        </section>
      </main>

      <footer class="dashboard-footer">
        <p>DeepBerth 港机协同系统 v1.0.0 | 最后同步: {new Date().toLocaleString('zh-CN')}</p>
      </footer>
    </div>
  );
}
