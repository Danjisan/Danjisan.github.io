import { beforeEach, describe, expect, it, vi } from "vitest";
import { createBackStack, type BackStackWindow } from "./backStack";

/** Istoric de browser în miniatură: `go` e asincron, ca în realitate. */
function fakeWindow(states: unknown[] = [{ idx: 0 }]) {
  const entries = [...states];
  let index = entries.length - 1;
  let onPop = () => {};
  const history = {
    get state() {
      return entries[index];
    },
    pushState(state: unknown) {
      entries.splice(index + 1, Infinity, state);
      index++;
    },
    go(delta: number) {
      setTimeout(() => {
        index += delta;
        onPop();
      }, 5);
    },
  };
  const win = {
    history,
    addEventListener: (_: string, fn: () => void) => (onPop = fn),
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms) as unknown as number,
    clearTimeout: (id: number) => clearTimeout(id),
  } as unknown as BackStackWindow;
  return { win, history, position: () => index };
}

const settle = () => vi.advanceTimersByTime(100);

describe("backStack", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    return () => vi.useRealTimers();
  });

  it("Back închide popup-ul și păstrează starea routerului", () => {
    const { win, history, position } = fakeWindow();
    const stack = createBackStack(win);
    const layer = { close: vi.fn(() => stack.remove(layer)) };
    stack.open(layer);
    settle();
    expect(position()).toBe(1);
    expect(history.state).toMatchObject({ idx: 0 });
    history.go(-1);
    settle();
    expect(layer.close).toHaveBeenCalledTimes(1);
    expect(position()).toBe(0);
  });

  it("popup peste popup: Back îl închide doar pe cel de sus", () => {
    const { win, history, position } = fakeWindow();
    const stack = createBackStack(win);
    const lesson = { close: vi.fn() };
    const lens = { close: vi.fn() };
    stack.open(lesson);
    settle();
    stack.open(lens);
    settle();
    history.go(-1);
    settle();
    expect(lens.close).toHaveBeenCalledTimes(1);
    expect(lesson.close).not.toHaveBeenCalled();
    expect(position()).toBe(1);
  });

  it("închiderea cu X scoate pasul din istoric", () => {
    const { win, position } = fakeWindow();
    const stack = createBackStack(win);
    const layer = { close: vi.fn() };
    stack.open(layer);
    settle();
    stack.remove(layer);
    settle();
    expect(position()).toBe(0);
    expect(layer.close).not.toHaveBeenCalled();
  });

  it("montarea dublă din StrictMode adaugă un singur pas", () => {
    const { win, position } = fakeWindow();
    const stack = createBackStack(win);
    const layer = { close: vi.fn() };
    stack.open(layer);
    stack.remove(layer);
    stack.open(layer);
    settle();
    expect(position()).toBe(1);
  });

  it("un popup deschis imediat după închiderea altuia rămâne deschis", () => {
    const { win, position } = fakeWindow();
    const stack = createBackStack(win);
    const first = { close: vi.fn() };
    const second = { close: vi.fn() };
    stack.open(first);
    settle();
    stack.remove(first);
    vi.advanceTimersByTime(2); // history.go a pornit, dar nu s-a terminat
    stack.open(second);
    settle();
    expect(second.close).not.toHaveBeenCalled();
    expect(position()).toBe(1);
  });

  it("navigarea din popup nu e anulată, iar Back sare peste pasul rămas", () => {
    const { win, history, position } = fakeWindow();
    const stack = createBackStack(win);
    const layer = { close: vi.fn() };
    stack.open(layer);
    settle();
    history.pushState({ idx: 1 });
    stack.remove(layer);
    settle();
    expect(position()).toBe(2);
    history.go(-1);
    settle();
    expect(position()).toBe(0);
  });

  it("după reload cu popup deschis, pasul rămas se scoate", () => {
    const { win, position } = fakeWindow([{ idx: 0 }, { idx: 0, popupDepth: 1 }]);
    createBackStack(win);
    settle();
    expect(position()).toBe(0);
  });
});
