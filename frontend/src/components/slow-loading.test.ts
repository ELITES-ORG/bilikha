// @vitest-environment happy-dom

import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The line shown when a wait stops looking like loading. It is a timer, not a
 * check: nothing here knows why the answer is late, so it must not blame the
 * server.
 */

const opening = vi.hoisted(() => ({ phase: 'done' as 'covering' | 'done' }));

vi.mock('@/components/page-transition/boot', () => ({
  boot: { hold: () => () => undefined, settleSoon: () => undefined, finish: () => undefined },
  bootFadeDelayMs: 0,
  useBootPhase: () => opening.phase,
}));

const { RouteFallback } = await import('./RouteFallback');
const { BootCurtain } = await import('./page-transition/PageTransition');

const SLOW_LINE =
  'Still loading. Your connection may be slow. If nothing changes, refresh the page.';

let root: Root | undefined;

beforeAll(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
    true;
});

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  vi.useRealTimers();
});

function mount(element: ReactNode) {
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() => root?.render(createElement(MemoryRouter, null, element)));
  return container;
}

function wait(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe('a slow first answer', () => {
  it('is explained on the page placeholder, only after its limit', () => {
    opening.phase = 'done';
    const container = mount(createElement(RouteFallback, { generic: true, slowAfterMs: 8000 }));

    wait(7999);
    expect(container.textContent).not.toContain('Still loading');

    wait(1);
    expect(container.textContent).toContain(SLOW_LINE);
  });

  it('is never mentioned on a placeholder without a limit', () => {
    opening.phase = 'done';
    const container = mount(createElement(RouteFallback, { generic: true }));

    wait(60_000);
    expect(container.textContent).not.toContain('Still loading');
  });

  it('is explained on the opening screen, only after eight seconds', () => {
    opening.phase = 'covering';
    const container = mount(createElement(BootCurtain));

    wait(7999);
    expect(container.textContent).not.toContain('Still loading');

    wait(1);
    expect(container.textContent).toContain(SLOW_LINE);
  });
});
