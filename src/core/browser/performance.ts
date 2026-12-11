export function runWhenIdle(callback: () => void, timeout = 2000): void {
  if (typeof window === 'undefined') return;

  type IdleCallbackWindow = Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };

  const win = window as IdleCallbackWindow;
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(callback, { timeout });
  } else {
    setTimeout(callback, 1);
  }
}

export function preloadImage(src: string): void {
  runWhenIdle(() => {
    const img = new Image();
    img.src = src;
  });
}

export function deferUntilVisible(
  element: HTMLElement,
  callback: () => void,
): () => void {
  if (typeof window === 'undefined') return () => {};

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        callback();
        observer.disconnect();
        break;
      }
    }
  });

  observer.observe(element);
  return () => observer.disconnect();
}
