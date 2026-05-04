export interface PortStateSnapshot {
  id: string;
  timestamp: number;
  equipmentStates: EquipmentState[];
  instructionStates: InstructionState[];
  yardStates: YardState[];
  systemMetrics: SystemMetrics;
}

export interface EquipmentState {
  equipmentId: string;
  status: string;
  position: { x: number; y: number; z?: number };
  currentTaskId?: string;
  performanceMetrics: {
    utilizationRate: number;
    cyclesCompleted: number;
    avgCycleTime: number;
  };
}

export interface InstructionState {
  instructionId: string;
  status: string;
  progress: number;
  currentStep: number;
  totalSteps: number;
  elapsedTime: number;
  estimatedRemainingTime: number;
}

export interface YardState {
  blockId: string;
  totalSlots: number;
  occupiedSlots: number;
  utilizationRate: number;
  containerCount: number;
  reeferCount: number;
  hazardousCount: number;
}

export interface SystemMetrics {
  timestamp: number;
  totalThroughput: number;
  avgCycleTime: number;
  equipmentUtilization: number;
  instructionCompletionRate: number;
  queueLength: number;
  delayCount: number;
  errorRate: number;
}

export interface RealTimeMetrics {
  currentThroughput: number;
  activeEquipments: number;
  activeInstructions: number;
  pendingInstructions: number;
  avgWaitTime: number;
  systemLoad: number;
  lastUpdateTime: number;
}

export interface HistoricalTrend {
  timestamp: number;
  throughput: number;
  utilization: number;
  cycleTime: number;
}

export interface Alert {
  id: string;
  type: AlertType;
  severity: AlertSeverity;
  message: string;
  source: string;
  timestamp: number;
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedTime?: number;
}

export type AlertType = 
  | 'EQUIPMENT_ERROR' 
  | 'INSTRUCTION_DELAY' 
  | 'YARD_FULL' 
  | 'BATTERY_LOW' 
  | 'MAINTENANCE_DUE'
  | 'COMMUNICATION_FAILURE';

export type AlertSeverity = 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
