type Listener = () => void;

let pending = 0;
const listeners = new Set<Listener>();

const emit = () => listeners.forEach((l) => l());

export const apiActivity = {
  start() {
    pending += 1;
    emit();
  },
  end() {
    if (pending === 0) return;
    pending -= 1;
    emit();
  },
  count: () => pending,
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
