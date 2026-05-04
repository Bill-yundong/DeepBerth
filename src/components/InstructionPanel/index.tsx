import { createMemo, For, createSignal, createEffect, Show, Switch, Match } from 'solid-js';
import { useInstructionStore, useEquipmentStore } from '../../store';
import type { Instruction, InstructionStatus, PriorityLevel, InstructionType } from '../../types';
import './InstructionPanel.css';

const STATUS_NAMES: Record<InstructionStatus, string> = {
  PENDING: '待处理',
  ASSIGNED: '已分配',
  IN_PROGRESS: '进行中',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
  ERROR: '错误',
};

const PRIORITY_NAMES: Record<PriorityLevel, string> = {
  LOW: '低',
  NORMAL: '正常',
  HIGH: '高',
  URGENT: '紧急',
};

const PRIORITY_COLORS: Record<PriorityLevel, string> = {
  LOW: '#6e7681',
  NORMAL: '#58a6ff',
  HIGH: '#d29922',
  URGENT: '#f85149',
};

const TYPE_NAMES: Record<InstructionType, string> = {
  LOAD: '装船',
  UNLOAD: '卸船',
  TRANSFER: '转运',
  STORAGE: '入库',
  RETRIEVAL: '出库',
};

export default function InstructionPanel() {
  const instructionStore = useInstructionStore();
  const equipmentStore = useEquipmentStore();
  const [selectedStatus, setSelectedStatus] = createSignal<InstructionStatus | 'ALL'>('ALL');

  const filteredInstructions = createMemo(() => {
    const _key = instructionStore.refreshKey();
    const status = selectedStatus();
    if (status === 'ALL') {
      return [
        ...instructionStore.getInstructionsByStatus('PENDING'),
        ...instructionStore.getInstructionsByStatus('ASSIGNED'),
        ...instructionStore.getInstructionsByStatus('IN_PROGRESS'),
      ].sort((a, b) => {
        const priorityOrder = { URGENT: 0, HIGH: 1, NORMAL: 2, LOW: 3 };
        const priorityDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
        if (priorityDiff !== 0) return priorityDiff;
        return a.createdTime - b.createdTime;
      });
    }
    return instructionStore.getInstructionsByStatus(status);
  });

  const instructionStats = createMemo(() => {
    const _key = instructionStore.refreshKey();
    return {
      pending: instructionStore.pendingCount(),
      active: instructionStore.activeCount(),
      completed: instructionStore.completedCount(),
      error: instructionStore.errorCount(),
    };
  });

  const addSampleInstruction = () => {
    const types: InstructionType[] = ['LOAD', 'UNLOAD', 'TRANSFER', 'STORAGE', 'RETRIEVAL'];
    const priorities: PriorityLevel[] = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];
    const locations = ['VESSEL', 'YARD', 'QUAYSIDE', 'AGV'];
    
    const type = types[Math.floor(Math.random() * types.length)];
    const priority = priorities[Math.floor(Math.random() * priorities.length)];
    const sourceType = locations[Math.floor(Math.random() * locations.length)];
    const destType = locations.filter(l => l !== sourceType)[Math.floor(Math.random() * (locations.length - 1))];
    
    instructionStore.createInstruction(
      type,
      `MSKU${Math.floor(Math.random() * 9999999)}`,
      {
        type: sourceType as any,
        blockId: sourceType === 'YARD' ? `A${Math.floor(Math.random() * 10) + 1}` : undefined,
      },
      {
        type: destType as any,
        blockId: destType === 'YARD' ? `A${Math.floor(Math.random() * 10) + 1}` : undefined,
      },
      { priority }
    );
  };

  const assignInstruction = (instructionId: string) => {
    const idleEquipments = equipmentStore.getEquipmentsByStatus('IDLE');
    if (idleEquipments.length === 0) return;
    
    const equipment = idleEquipments[Math.floor(Math.random() * idleEquipments.length)];
    instructionStore.assignInstruction(instructionId, equipment.id, 'TOS');
  };

  const startInstruction = (instructionId: string) => {
    instructionStore.startInstruction(instructionId, 'AGV');
  };

  const completeInstruction = (instructionId: string) => {
    instructionStore.completeInstruction(instructionId, 'TOS');
  };

  createEffect(() => {
    if (instructionStore.pendingCount() === 0 && instructionStore.activeCount() === 0) {
      for (let i = 0; i < 3; i++) {
        addSampleInstruction();
      }
    }
  });

  const formatTime = (timestamp: number): string => {
    return new Date(timestamp).toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div class="instruction-panel">
      <div class="panel-header">
        <h2 class="section-title">装卸指令管理</h2>
        <div class="panel-controls">
          <div class="status-filter">
            <button 
              class={`filter-btn ${selectedStatus() === 'ALL' ? 'active' : ''}`}
              onClick={() => setSelectedStatus('ALL')}
            >
              全部
            </button>
            <For each={(['PENDING', 'ASSIGNED', 'IN_PROGRESS'] as InstructionStatus[])}>
              {(status) => (
                <button 
                  class={`filter-btn ${selectedStatus() === status ? 'active' : ''}`}
                  onClick={() => setSelectedStatus(status)}
                >
                  {STATUS_NAMES[status]}
                </button>
              )}
            </For>
          </div>
          <button class="add-btn" onClick={addSampleInstruction}>
            + 添加模拟指令
          </button>
        </div>
      </div>

      <div class="stats-bar">
        <div class="stat-item">
          <span class="stat-label">待处理</span>
          <span class="stat-value pending">{instructionStats().pending}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">进行中</span>
          <span class="stat-value active">{instructionStats().active}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">已完成</span>
          <span class="stat-value completed">{instructionStats().completed}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">错误</span>
          <span class="stat-value error">{instructionStats().error}</span>
        </div>
      </div>

      <div class="instruction-list">
        <For each={filteredInstructions()}>
          {(instruction) => (
            <div class={`instruction-card ${instruction.status.toLowerCase()}`}>
              <div class="instruction-header">
                <div class="instruction-id">
                  <span 
                    class="priority-badge"
                    style={{ background: PRIORITY_COLORS[instruction.priority] }}
                  >
                    {PRIORITY_NAMES[instruction.priority]}
                  </span>
                  <span class="instruction-type">{TYPE_NAMES[instruction.type]}</span>
                  <span class="container-id">{instruction.containerId}</span>
                </div>
                <div class="instruction-status">
                  <span class={`status-badge ${instruction.status.toLowerCase()}`}>
                    {STATUS_NAMES[instruction.status]}
                  </span>
                </div>
              </div>
              
              <div class="instruction-details">
                <div class="detail-row">
                  <span class="detail-label">来源</span>
                  <span class="detail-value">{instruction.source.type}</span>
                  <Show when={instruction.source.blockId}>
                    <span class="detail-sub">堆场: {instruction.source.blockId}</span>
                  </Show>
                </div>
                <div class="detail-row">
                  <span class="detail-label">目的地</span>
                  <span class="detail-value">{instruction.destination.type}</span>
                  <Show when={instruction.destination.blockId}>
                    <span class="detail-sub">堆场: {instruction.destination.blockId}</span>
                  </Show>
                </div>
                <Show when={instruction.assignedEquipment}>
                  <div class="detail-row">
                    <span class="detail-label">执行设备</span>
                    <span class="detail-value equipment">{instruction.assignedEquipment}</span>
                  </div>
                </Show>
              </div>
              
              <div class="instruction-footer">
                <span class="created-time">
                  创建于: {formatTime(instruction.createdTime)}
                </span>
                <div class="instruction-actions">
                  <Switch>
                    <Match when={instruction.status === 'PENDING'}>
                      <button 
                        class="action-btn assign"
                        onClick={() => assignInstruction(instruction.id)}
                      >
                        分配设备
                      </button>
                    </Match>
                    <Match when={instruction.status === 'ASSIGNED'}>
                      <button 
                        class="action-btn start"
                        onClick={() => startInstruction(instruction.id)}
                      >
                        开始执行
                      </button>
                    </Match>
                    <Match when={instruction.status === 'IN_PROGRESS'}>
                      <button 
                        class="action-btn complete"
                        onClick={() => completeInstruction(instruction.id)}
                      >
                        完成
                      </button>
                    </Match>
                  </Switch>
                </div>
              </div>
            </div>
          )}
        </For>
        
        <Show when={filteredInstructions().length === 0}>
          <div class="empty-state">
            <p>暂无指令数据</p>
            <button class="add-btn" onClick={addSampleInstruction}>
              添加模拟指令
            </button>
          </div>
        </Show>
      </div>
    </div>
  );
}
