import { createMemo, For, Switch, Match, createSignal, createEffect } from 'solid-js';
import { useEquipmentStore } from '../../store';
import type { Equipment, EquipmentType, EquipmentStatus, QCEquipment, RTGEquipment, AGVEquipment, ASCEquipment } from '../../types';
import './EquipmentMonitor.css';

const EQUIPMENT_TYPE_NAMES: Record<EquipmentType, string> = {
  QC: '岸桥 (QC)',
  RTG: '轮胎吊 (RTG)',
  AGV: '自动导引车 (AGV)',
  ASC: '自动化堆场起重机 (ASC)',
};

const STATUS_COLORS: Record<EquipmentStatus, string> = {
  IDLE: '#3fb950',
  WORKING: '#58a6ff',
  MAINTENANCE: '#d29922',
  ERROR: '#f85149',
  OFFLINE: '#484f58',
};

const STATUS_NAMES: Record<EquipmentStatus, string> = {
  IDLE: '空闲',
  WORKING: '工作中',
  MAINTENANCE: '维护中',
  ERROR: '故障',
  OFFLINE: '离线',
};

export default function EquipmentMonitor() {
  const equipmentStore = useEquipmentStore();
  const [selectedType, setSelectedType] = createSignal<EquipmentType | 'ALL'>('ALL');

  const filteredEquipment = createMemo(() => {
    const allEquipments = equipmentStore.equipments();
    
    if (selectedType() === 'ALL') {
      return allEquipments;
    }
    
    return allEquipments.filter((eq) => eq.type === selectedType());
  });

  const equipmentStats = createMemo(() => {
    return {
      total: equipmentStore.equipments().length,
      active: equipmentStore.activeEquipmentCount(),
      idle: equipmentStore.idleEquipmentCount(),
      error: equipmentStore.errorEquipmentCount(),
    };
  });

  const addSampleEquipment = () => {
    const types: EquipmentType[] = ['QC', 'RTG', 'AGV', 'ASC'];
    const type = types[Math.floor(Math.random() * types.length)];
    const now = Date.now();
    
    const baseEquipment: Partial<Equipment> = {
      id: `${type}-${String(Math.floor(Math.random() * 100) + 1).padStart(3, '0')}`,
      type,
      name: `${type} 设备 ${String(Math.floor(Math.random() * 10) + 1)}`,
      status: ['IDLE', 'WORKING', 'IDLE'][Math.floor(Math.random() * 3)] as EquipmentStatus,
      position: {
        x: Math.random() * 1000,
        y: Math.random() * 500,
      },
      lastUpdateTime: now,
    };

    if (type === 'QC') {
      equipmentStore.addEquipment({
        ...baseEquipment,
        type: 'QC',
        craneNo: Math.floor(Math.random() * 10) + 1,
        spreaderStatus: 'EMPTY',
      } as QCEquipment);
    } else if (type === 'RTG') {
      equipmentStore.addEquipment({
        ...baseEquipment,
        type: 'RTG',
        blockId: `A${Math.floor(Math.random() * 10) + 1}`,
        gantryPosition: Math.random() * 100,
        trolleyPosition: Math.random() * 50,
        hoistPosition: Math.random() * 20,
      } as RTGEquipment);
    } else if (type === 'AGV') {
      equipmentStore.addEquipment({
        ...baseEquipment,
        type: 'AGV',
        batteryLevel: 50 + Math.random() * 50,
        currentPath: [],
        speed: Math.random() * 10,
      } as AGVEquipment);
    } else {
      equipmentStore.addEquipment({
        ...baseEquipment,
        type: 'ASC',
        shuttleId: `SH-${String(Math.floor(Math.random() * 20) + 1).padStart(2, '0')}`,
        currentLevel: Math.floor(Math.random() * 5) + 1,
        direction: 'STOP',
      } as ASCEquipment);
    }
  };

  createEffect(() => {
    if (equipmentStore.equipments().length === 0) {
      for (let i = 0; i < 5; i++) {
        addSampleEquipment();
      }
    }
  });

  return (
    <div class="equipment-monitor">
      <div class="monitor-header">
        <h2 class="section-title">设备监控</h2>
        <div class="monitor-controls">
          <div class="type-filter">
            <button 
              class={`filter-btn ${selectedType() === 'ALL' ? 'active' : ''}`}
              onClick={() => setSelectedType('ALL')}
            >
              全部
            </button>
            <For each={(['QC', 'RTG', 'AGV', 'ASC'] as EquipmentType[])}>
              {(type) => (
                <button 
                  class={`filter-btn ${selectedType() === type ? 'active' : ''}`}
                  onClick={() => setSelectedType(type)}
                >
                  {type}
                </button>
              )}
            </For>
          </div>
          <button class="add-btn" onClick={addSampleEquipment}>
            + 添加模拟设备
          </button>
        </div>
      </div>

      <div class="stats-bar">
        <div class="stat-item">
          <span class="stat-label">总设备</span>
          <span class="stat-value total">{equipmentStats().total}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">工作中</span>
          <span class="stat-value working">{equipmentStats().active}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">空闲</span>
          <span class="stat-value idle">{equipmentStats().idle}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">故障</span>
          <span class="stat-value error">{equipmentStats().error}</span>
        </div>
      </div>

      <div class="equipment-list">
        <For each={filteredEquipment()}>
          {(equipment) => (
            <div class="equipment-card">
              <div class="equipment-card-header">
                <div class="equipment-id">
                  <span class="type-badge" style={{ background: STATUS_COLORS[equipment.status] }}>
                    {equipment.type}
                  </span>
                  <span class="equipment-name">{equipment.name}</span>
                </div>
                <div class="equipment-status" style={{ color: STATUS_COLORS[equipment.status] }}>
                  <span class="status-indicator" style={{ background: STATUS_COLORS[equipment.status] }}></span>
                  {STATUS_NAMES[equipment.status]}
                </div>
              </div>
              
              <div class="equipment-details">
                <div class="detail-row">
                  <span class="detail-label">位置</span>
                  <span class="detail-value">
                    ({equipment.position.x.toFixed(1)}, {equipment.position.y.toFixed(1)})
                  </span>
                </div>
                
                <Switch>
                  <Match when={equipment.type === 'AGV'}>
                    <div class="detail-row">
                      <span class="detail-label">电量</span>
                      <span class="detail-value">
                        {(equipment as AGVEquipment).batteryLevel.toFixed(1)}%
                      </span>
                    </div>
                    <div class="detail-row">
                      <span class="detail-label">速度</span>
                      <span class="detail-value">
                        {(equipment as AGVEquipment).speed.toFixed(1)} m/s
                      </span>
                    </div>
                  </Match>
                  
                  <Match when={equipment.type === 'QC'}>
                    <div class="detail-row">
                      <span class="detail-label">吊具状态</span>
                      <span class="detail-value">
                        {(equipment as QCEquipment).spreaderStatus === 'EMPTY' ? '空载' : '载重'}
                      </span>
                    </div>
                  </Match>
                  
                  <Match when={equipment.type === 'RTG'}>
                    <div class="detail-row">
                      <span class="detail-label">堆场</span>
                      <span class="detail-value">
                        {(equipment as RTGEquipment).blockId}
                      </span>
                    </div>
                  </Match>
                </Switch>
                
                {equipment.currentTaskId && (
                  <div class="detail-row task">
                    <span class="detail-label">当前任务</span>
                    <span class="detail-value task-id">{equipment.currentTaskId}</span>
                  </div>
                )}
              </div>
              
              <div class="equipment-footer">
                <span class="update-time">
                  更新于: {new Date(equipment.lastUpdateTime).toLocaleTimeString('zh-CN')}
                </span>
              </div>
            </div>
          )}
        </For>
        
        {filteredEquipment().length === 0 && (
          <div class="empty-state">
            <p>暂无设备数据</p>
            <button class="add-btn" onClick={addSampleEquipment}>
              添加模拟设备
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
