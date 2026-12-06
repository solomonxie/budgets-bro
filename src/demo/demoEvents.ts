// Screenshot builds only: lets a demo route open a section that is closed by default.
const listeners = new Set<() => void>();

export function onDemoRunwayOpen(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function demoRunwayOpen() {
  listeners.forEach((fn) => fn());
}
