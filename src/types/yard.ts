import type { LocationInfo } from './instruction';

export interface YardBlock {
  id: string;
  name: string;
  orientation: 'NORTH_SOUTH' | 'EAST_WEST';
  totalBays: number;
  totalRows: number;
  totalTiers: number;
  position: { x: number; y: number; width: number; height: number };
  isReefer: boolean;
  isHazardous: boolean;
  isOversized: boolean;
}

export interface YardSlot {
  id: string;
  blockId: string;
  bay: string;
  row: string;
  tier: string;
  status: 'EMPTY' | 'OCCUPIED' | 'RESERVED' | 'BLOCKED';
  containerId?: string;
  lastUpdated: number;
  attributes?: {
    isReefer?: boolean;
    isHazardous?: boolean;
    requiresCooling?: boolean;
    oversize?: 'WIDE' | 'HIGH' | 'LONG';
  };
}

export interface Container {
  id: string;
  isoCode: string;
  sizeType: string;
  status: ContainerStatus;
  currentLocation: LocationInfo;
  history: LocationHistory[];
  attributes: ContainerAttributes;
  arrivalTime: number;
  departureTime?: number;
  bookingNo?: string;
  blNo?: string;
}

export type ContainerStatus = 
  | 'IN_TRANSIT'
  | 'AT_QUAY'
  | 'IN_YARD'
  | 'ON_AGV'
  | 'ON_TRUCK'
  | 'ON_RAIL'
  | 'ON_VESSEL'
  | 'DEPARTED';

export interface LocationHistory {
  location: LocationInfo;
  timestamp: number;
  eventType: 'ARRIVAL' | 'DEPARTURE' | 'MOVE';
  equipmentId?: string;
  instructionId?: string;
}

export interface ContainerAttributes {
  isReefer: boolean;
  isHazardous: boolean;
  temperatureSetpoint?: number;
  unNumber?: string;
  hazardClass?: string;
  isOversize: boolean;
  oversizeType?: 'WIDE' | 'HIGH' | 'LONG';
  weight?: number;
  grossWeight?: number;
}

export interface SearchCriteria {
  containerId?: string;
  isoCode?: string;
  sizeType?: string;
  status?: ContainerStatus[];
  blockId?: string;
  bay?: string;
  row?: string;
  tier?: string;
  isReefer?: boolean;
  isHazardous?: boolean;
  arrivalTimeRange?: { start: number; end: number };
  departureTimeRange?: { start: number; end: number };
  sortBy?: 'arrivalTime' | 'departureTime' | 'status';
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export interface SearchResult {
  containers: Container[];
  totalCount: number;
  searchTime: number;
  criteria: SearchCriteria;
}
