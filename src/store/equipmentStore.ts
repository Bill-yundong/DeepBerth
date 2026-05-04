import { createSignal, batch } from 'solid-js';
import { createStore, produce } from 'solid-js/store';
import type { 
  Equipment, 
  EquipmentStatus, 
  Position, 
  QCEquipment, 
  RTGEquipment, 
  AGVEquipment, 
  ASCEquipment,
  EquipmentType
} from '../types';

interface EquipmentStore {
  equipments: Map<string, Equipment>;
  equipmentByType: Map<EquipmentType, Set<string>>;
  equipmentByStatus: Map<EquipmentStatus, Set<string>>;
}

const [equipmentState, setEquipmentState] = createStore<EquipmentStore>({
  equipments: new Map(),
  equipmentByType: new Map([
    ['QC', new Set()],
    ['RTG', new Set()],
    ['AGV', new Set()],
    ['ASC', new Set()],
  ]),
  equipmentByStatus: new Map([
    ['IDLE', new Set()],
    ['WORKING', new Set()],
    ['MAINTENANCE', new Set()],
    ['ERROR', new Set()],
    ['OFFLINE', new Set()],
  ]),
});

const [activeEquipmentCount, setActiveEquipmentCount] = createSignal(0);
const [idleEquipmentCount, setIdleEquipmentCount] = createSignal(0);
const [errorEquipmentCount, setErrorEquipmentCount] = createSignal(0);

function updateDerivedCounts() {
  const working = equipmentState.equipmentByStatus.get('WORKING')?.size || 0;
  const idle = equipmentState.equipmentByStatus.get('IDLE')?.size || 0;
  const error = equipmentState.equipmentByStatus.get('ERROR')?.size || 0;
  
  setActiveEquipmentCount(working);
  setIdleEquipmentCount(idle);
  setErrorEquipmentCount(error);
}

export function addEquipment(equipment: Equipment): void {
  batch(() => {
    setEquipmentState(
      produce((state) => {
        state.equipments.set(equipment.id, equipment);
        
        const typeSet = state.equipmentByType.get(equipment.type);
        if (typeSet) {
          typeSet.add(equipment.id);
        }
        
        const statusSet = state.equipmentByStatus.get(equipment.status);
        if (statusSet) {
          statusSet.add(equipment.id);
        }
      })
    );
    
    updateDerivedCounts();
  });
}

export function updateEquipmentStatus(id: string, status: EquipmentStatus): void {
  const equipment = equipmentState.equipments.get(id);
  if (!equipment) return;
  
  batch(() => {
    setEquipmentState(
      produce((state) => {
        const oldStatusSet = state.equipmentByStatus.get(equipment.status);
        if (oldStatusSet) {
          oldStatusSet.delete(id);
        }
        
        const newStatusSet = state.equipmentByStatus.get(status);
        if (newStatusSet) {
          newStatusSet.add(id);
        }
        
        const equip = state.equipments.get(id);
        if (equip) {
          equip.status = status;
          equip.lastUpdateTime = Date.now();
        }
      })
    );
    
    updateDerivedCounts();
  });
}

export function updateEquipmentPosition(id: string, position: Position): void {
  setEquipmentState(
    produce((state) => {
      const equip = state.equipments.get(id);
      if (equip) {
        equip.position = position;
        equip.lastUpdateTime = Date.now();
      }
    })
  );
}

export function assignTask(id: string, taskId: string): void {
  updateEquipmentStatus(id, 'WORKING');
  setEquipmentState(
    produce((state) => {
      const equip = state.equipments.get(id);
      if (equip) {
        equip.currentTaskId = taskId;
      }
    })
  );
}

export function completeTask(id: string): void {
  updateEquipmentStatus(id, 'IDLE');
  setEquipmentState(
    produce((state) => {
      const equip = state.equipments.get(id);
      if (equip) {
        equip.currentTaskId = undefined;
      }
    })
  );
}

export function getEquipment(id: string): Equipment | undefined {
  return equipmentState.equipments.get(id);
}

export function getEquipmentsByType(type: EquipmentType): Equipment[] {
  const ids = equipmentState.equipmentByType.get(type);
  if (!ids) return [];
  
  return Array.from(ids)
    .map((id) => equipmentState.equipments.get(id))
    .filter((equip): equip is Equipment => equip !== undefined);
}

export function getEquipmentsByStatus(status: EquipmentStatus): Equipment[] {
  const ids = equipmentState.equipmentByStatus.get(status);
  if (!ids) return [];
  
  return Array.from(ids)
    .map((id) => equipmentState.equipments.get(id))
    .filter((equip): equip is Equipment => equip !== undefined);
}

export function getQC(id: string): QCEquipment | undefined {
  const equip = equipmentState.equipments.get(id);
  return equip?.type === 'QC' ? (equip as QCEquipment) : undefined;
}

export function getRTG(id: string): RTGEquipment | undefined {
  const equip = equipmentState.equipments.get(id);
  return equip?.type === 'RTG' ? (equip as RTGEquipment) : undefined;
}

export function getAGV(id: string): AGVEquipment | undefined {
  const equip = equipmentState.equipments.get(id);
  return equip?.type === 'AGV' ? (equip as AGVEquipment) : undefined;
}

export function getASC(id: string): ASCEquipment | undefined {
  const equip = equipmentState.equipments.get(id);
  return equip?.type === 'ASC' ? (equip as ASCEquipment) : undefined;
}

export function useEquipmentStore() {
  return {
    equipments: () => Array.from(equipmentState.equipments.values()),
    equipmentState,
    activeEquipmentCount,
    idleEquipmentCount,
    errorEquipmentCount,
    addEquipment,
    updateEquipmentStatus,
    updateEquipmentPosition,
    assignTask,
    completeTask,
    getEquipment,
    getEquipmentsByType,
    getEquipmentsByStatus,
    getQC,
    getRTG,
    getAGV,
    getASC,
  };
}
