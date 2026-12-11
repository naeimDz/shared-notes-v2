'use client';

import { useEffect, useState } from 'react';

export function showSkeletonAfter(
  delayMs = 200,
): { readonly shouldShow: boolean; cancel: () => void } {
  let shouldShow = false;
  let cancelled = false;

  const timeout = setTimeout(() => {
    if (!cancelled) shouldShow = true;
  }, delayMs);

  return {
    get shouldShow() {
      return shouldShow;
    },
    cancel: () => {
      cancelled = true;
      clearTimeout(timeout);
    },
  };
}

/**
 * Delays showing a loading indicator to avoid spinner flicker on fast responses.
 */
export function useDelayedLoading(isLoading: boolean, delayMs = 200): boolean {
  const [delayElapsed, setDelayElapsed] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      return;
    }

    const timer = setTimeout(() => {
      setDelayElapsed(true);
    }, delayMs);

    return () => {
      clearTimeout(timer);
      setDelayElapsed(false);
    };
  }, [isLoading, delayMs]);

  return isLoading && delayElapsed;
}

const scrollPositions = new Map<string, number>();

export function rememberScroll(key: string): void {
  if (typeof window === 'undefined') return;
  scrollPositions.set(key, window.scrollY);
}

export function restoreScroll(key: string, smooth = true): void {
  if (typeof window === 'undefined') return;

  const position = scrollPositions.get(key);
  if (position !== undefined) {
    window.scrollTo({
      top: position,
      behavior: smooth ? 'smooth' : 'auto',
    });
  }
}

export function clearScrollMemory(key?: string): void {
  if (key) {
    scrollPositions.delete(key);
  } else {
    scrollPositions.clear();
  }
}

export interface IntentActionConfig {
  onQuickClick: () => void;
  onHoldClick: () => void;
  holdThresholdMs?: number;
}

export function createIntentHandlers(config: IntentActionConfig) {
  const { onQuickClick, onHoldClick, holdThresholdMs = 500 } = config;
  let pressStart = 0;

  const handleStart = () => {
    pressStart = Date.now();
  };

  const handleEnd = () => {
    if (pressStart === 0) return;
    const pressDuration = Date.now() - pressStart;
    pressStart = 0;

    if (pressDuration >= holdThresholdMs) {
      onHoldClick();
    } else {
      onQuickClick();
    }
  };

  return {
    onMouseDown: handleStart,
    onMouseUp: handleEnd,
    onTouchStart: handleStart,
    onTouchEnd: handleEnd,
  };
}

export function trapFocus(element: HTMLElement): () => void {
  const focusableElements = element.querySelectorAll<HTMLElement>(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
  );

  const firstElement = focusableElements[0];
  const lastElement = focusableElements[focusableElements.length - 1];

  const handleTab = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !firstElement || !lastElement) return;

    if (e.shiftKey && document.activeElement === firstElement) {
      e.preventDefault();
      lastElement.focus();
    } else if (!e.shiftKey && document.activeElement === lastElement) {
      e.preventDefault();
      firstElement.focus();
    }
  };

  element.addEventListener('keydown', handleTab);
  firstElement?.focus();

  return () => element.removeEventListener('keydown', handleTab);
}
