import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider } from '@/components/Toast';

import type { Shift, Task } from '@/types/api';

type Call = { method: string; url: string; body: unknown; headers: Record<string, string> };
type Reply = { status?: number; body?: unknown } | Error;
type Handler = (call: Call) => Reply;

/** Replaces global fetch with a handler; returns the list of calls made. */
export function mockFetch(handler: Handler): Call[] {
  const calls: Call[] = [];
  globalThis.fetch = jest.fn(async (url: string, init?: RequestInit) => {
    const call = {
      method: init?.method ?? 'GET',
      url,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
      headers: (init?.headers ?? {}) as Record<string, string>,
    };
    calls.push(call);
    const reply = handler(call);
    if (reply instanceof Error) throw reply;
    const status = reply.status ?? 200;
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => reply.body,
    } as Response;
  }) as typeof fetch;
  return calls;
}

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

/** Query client + toast + safe area, as in the app. */
export function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <SafeAreaProvider initialMetrics={SAFE_AREA}>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>{children}</ToastProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    );
  }
  return { queryClient, Wrapper };
}

export function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 1,
    title: 'Task',
    notes: null,
    area: 'study',
    priority: 'medium',
    status: 'todo',
    due_at: null,
    estimated_minutes: 30,
    project_id: null,
    created_at: '2026-12-01T10:00:00Z',
    completed_at: null,
    ...overrides,
  };
}

/** Dec 8 2026, 08:00-16:00 in Jerusalem (UTC+2). */
export function makeShift(overrides: Partial<Shift> = {}): Shift {
  return {
    id: 1,
    starts_at: '2026-12-08T06:00:00Z',
    ends_at: '2026-12-08T14:00:00Z',
    note: null,
    created_at: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}
