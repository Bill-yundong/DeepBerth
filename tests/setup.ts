import 'fake-indexeddb/auto';
import { vi } from 'vitest';

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

Object.defineProperty(window, 'URL', {
  writable: true,
  value: {
    createObjectURL: vi.fn(() => 'blob://test-worker'),
    revokeObjectURL: vi.fn(),
  },
});

class MockWorker {
  private listeners: ((msg: MessageEvent) => void)[] = [];
  public terminated = false;

  constructor(public scriptUrl: string) {}

  postMessage(data: unknown) {
    setTimeout(() => {
      const { type, requestId } = data as { type: string; requestId: string };
      let response: Record<string, unknown> = { requestId };
      
      switch (type) {
        case 'INIT':
          response.type = 'INIT_COMPLETE';
          break;
        case 'SEARCH':
          response.type = 'SEARCH_RESULT';
          response.payload = {
            containers: [],
            totalCount: 0,
            searchTime: 1,
          };
          break;
        case 'CLEAR':
          response.type = 'CLEAR_COMPLETE';
          break;
        default:
          response.type = 'UPDATE_COMPLETE';
      }
      
      this.listeners.forEach((listener) => {
        listener({ data: response } as MessageEvent);
      });
    }, 0);
  }

  addEventListener(type: string, handler: (msg: MessageEvent) => void) {
    if (type === 'message') {
      this.listeners.push(handler);
    }
  }

  removeEventListener(type: string, handler: (msg: MessageEvent) => void) {
    if (type === 'message') {
      this.listeners = this.listeners.filter((l) => l !== handler);
    }
  }

  terminate() {
    this.terminated = true;
  }
}

Object.defineProperty(window, 'Worker', {
  writable: true,
  value: MockWorker,
});
