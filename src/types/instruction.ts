export type InstructionType = 
  | 'LOAD' 
  | 'UNLOAD' 
  | 'TRANSFER' 
  | 'STORAGE' 
  | 'RETRIEVAL';

export type InstructionStatus = 
  | 'PENDING' 
  | 'ASSIGNED' 
  | 'IN_PROGRESS' 
  | 'COMPLETED' 
  | 'CANCELLED' 
  | 'ERROR';

export type PriorityLevel = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';

export interface Instruction {
  id: string;
  type: InstructionType;
  containerId: string;
  status: InstructionStatus;
  priority: PriorityLevel;
  source: LocationInfo;
  destination: LocationInfo;
  assignedEquipment?: string;
  startTime?: number;
  estimatedCompletionTime?: number;
  actualCompletionTime?: number;
  createdTime: number;
  createdBy: SystemType;
  lastModifiedTime: number;
  lastModifiedBy: SystemType;
  parentInstructionId?: string;
  childInstructions?: string[];
  notes?: string;
}

export interface LocationInfo {
  type: LocationType;
  equipmentId?: string;
  bay?: string;
  row?: string;
  tier?: string;
  blockId?: string;
  vesselId?: string;
  slotNo?: number;
  latitude?: number;
  longitude?: number;
}

export type LocationType = 
  | 'VESSEL' 
  | 'QUAYSIDE' 
  | 'YARD' 
  | 'AGV' 
  | 'TRUCK' 
  | 'RAIL';

export type SystemType = 'TOS' | 'YMS' | 'AGV' | 'MANUAL';

export interface InstructionUpdate {
  instructionId: string;
  status?: InstructionStatus;
  assignedEquipment?: string;
  startTime?: number;
  estimatedCompletionTime?: number;
  actualCompletionTime?: number;
  notes?: string;
  updatedBy: SystemType;
  updatedAt: number;
}

export interface SubInstruction {
  id: string;
  parentInstructionId: string;
  type: InstructionType;
  status: InstructionStatus;
  sequence: number;
  source: LocationInfo;
  destination: LocationInfo;
  assignedEquipment: string;
  dependencyIds?: string[];
}
