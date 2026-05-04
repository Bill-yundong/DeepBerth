import { createEffect, onCleanup } from 'solid-js';
import { useEquipmentStore } from './store';
import { useSyncEngine } from './sync';
import Dashboard from './components/Dashboard';

export default function App() {
  const equipmentStore = useEquipmentStore();
  const { getSyncEngine } = useSyncEngine();

  createEffect(() => {
    const syncEngine = getSyncEngine();
    syncEngine.start();
    
    onCleanup(() => {
      syncEngine.stop();
    });
  });

  return (
    <div class="app-container">
      <Dashboard />
    </div>
  );
}
