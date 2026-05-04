export type EquipmentType = 'QC' | 'RTG' | 'AGV' | 'ASC';

export interface Equipment {
  id: string;
  type: EquipmentType;
  name: string;
  status: EquipmentStatus;
  position: Position;
  currentTaskId?: string;
  lastUpdateTime: number;
}

export type EquipmentStatus = 
  | 'IDLE' 
  | 'WORKING' 
  | 'MAINTENANCE' 
  | 'ERROR' 
  | 'OFFLINE';

export interface Position {
  x: number;
  y: number;
  z?: number;
  bay?: string;
  row?: string;
  tier?: string;
}

export interface QCEquipment extends Equipment {
  type: 'QC';
  craneNo: number;
  currentBay?: string;
  spreaderStatus: 'EMPTY' | 'LOADED';
}

export interface RTGEquipment extends Equipment {
  type: 'RTG';
  blockId: string;
  gantryPosition: number;
  trolleyPosition: number;
  hoistPosition: number;
}

export interface AGVEquipment extends Equipment {
  type: 'AGV';
  batteryLevel: number;
  currentPath: PathPoint[];
  speed: number;
}

export interface ASCEquipment extends Equipment {
  type: 'ASC';
  shuttleId: string;
  currentLevel: number;
  direction: 'LEFT' | 'RIGHT' | 'STOP';
}

export interface PathPoint {
  x: number;
  y: number;
  timestamp: number;
  estimatedArrival?: number;
}
