import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useMode } from './useMode';

const KEY = 'mhd.mode.v1';

describe('useMode', () => {
  beforeEach(() => localStorage.clear());

  it('defaults to live when nothing is stored', () => {
    const { result } = renderHook(() => useMode());
    expect(result.current[0]).toBe('live');
  });

  it('remembers a switch to bank in localStorage', () => {
    const { result } = renderHook(() => useMode());
    act(() => result.current[1]('bank'));
    expect(result.current[0]).toBe('bank');
    expect(localStorage.getItem(KEY)).toBe('bank');
  });

  it('reads a persisted bank choice on mount', () => {
    localStorage.setItem(KEY, 'bank');
    const { result } = renderHook(() => useMode());
    expect(result.current[0]).toBe('bank');
  });
});
