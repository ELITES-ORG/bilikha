// @vitest-environment happy-dom

import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthUser } from './types';

/**
 * The admin guard waits for an answer that came from the server, never the hint
 * kept on the device. One already received in this visit counts: no new request
 * is sent while it is fresh, and waiting for one never ended (#154).
 */

vi.mock('@/lib/api-client', () => ({
  apiClient: { get: vi.fn() },
  toApiError: (error: unknown) => error,
}));

// The opening curtain is over, so a waiting guard draws its placeholder.
vi.mock('@/components/page-transition/boot', () => ({
  boot: { hold: () => () => undefined, settleSoon: () => undefined, finish: () => undefined },
  bootFadeDelayMs: 0,
  useBootPhase: () => 'done',
}));

const { apiClient } = await import('@/lib/api-client');
const { authKeys } = await import('./api');
const { RequireAdmin } = await import('./RequireAdmin');
const { writeLastSession } = await import('./session-cache');

const get = vi.mocked(apiClient.get);

function account(role: AuthUser['role']): AuthUser {
  return { id: 'user-1', username: 'maria', firstName: 'Maria', role } as AuthUser;
}

let root: Root | undefined;
let queryClient: QueryClient;
let answer: (user: AuthUser) => void;

beforeAll(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
    true;
});

beforeEach(() => {
  queryClient = new QueryClient();
  // Unanswered until a test calls `answer`.
  get.mockImplementation(
    () =>
      new Promise((resolve) => {
        answer = (user) => resolve({ data: { data: user } });
      }),
  );
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  queryClient.clear();
  get.mockReset();
  window.localStorage.clear();
  document.body.replaceChildren();
});

function openAdmin() {
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  const guarded = createElement(RequireAdmin, null, createElement('p', null, 'Admin area'));
  act(() =>
    root?.render(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(
          MemoryRouter,
          { initialEntries: ['/admin'] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: '/admin', element: guarded }),
            createElement(Route, { path: '/', element: createElement('p', null, 'Home page') }),
          ),
        ),
      ),
    ),
  );
  return container;
}

const placeholder = (container: HTMLElement) => container.querySelector('.bk-route-fallback');

describe('an answer the server already gave in this visit', () => {
  it('opens the admin area for an admin at once, without another request', () => {
    queryClient.setQueryData(authKeys.me, account('admin'));
    const container = openAdmin();

    expect(container.textContent).toBe('Admin area');
    expect(get).not.toHaveBeenCalled();
  });

  it('sends a signed-out visitor to the home page', () => {
    queryClient.setQueryData(authKeys.me, null);

    expect(openAdmin().textContent).toBe('Home page');
  });

  it('sends a member to the home page', () => {
    queryClient.setQueryData(authKeys.me, account('member'));

    expect(openAdmin().textContent).toBe('Home page');
  });
});

describe('only the hint kept on the device', () => {
  beforeEach(() => writeLastSession(account('admin')));

  it('never opens the admin area while the server has not answered', () => {
    const container = openAdmin();

    expect(get).toHaveBeenCalledTimes(1);
    expect(container.textContent).not.toContain('Admin area');
    expect(placeholder(container)).not.toBeNull();
  });

  it('opens it once the server says the account is an admin', async () => {
    const container = openAdmin();
    await act(async () => answer(account('admin')));

    await vi.waitFor(() => expect(container.textContent).toBe('Admin area'));
  });

  it('sends the visitor to the home page once the server says it is not', async () => {
    const container = openAdmin();
    await act(async () => answer(account('member')));

    await vi.waitFor(() => expect(container.textContent).toBe('Home page'));
  });
});
