/**
 * Shows a change at once and saves it after. Saves run one at a time and the newest value wins, so quick presses
 * end with what is shown being what is saved. A failed save goes back to the last saved value. See useSaved.
 */
export function saver<T>(start: T, show: (value: T) => void, failed: (error: unknown) => void) {
  let saved = start;
  let wanted = start;
  let busy = false;
  return {
    /** A value that came from outside, such as a fresh load. Ignored while saving. */
    take(value: T): void {
      if (busy) return;
      saved = wanted = value;
      show(value);
    },
    async set(value: T, save: (value: T) => Promise<unknown>): Promise<void> {
      wanted = value;
      show(value);
      if (busy) return;
      busy = true;
      while (!Object.is(wanted, saved)) {
        const sent = wanted;
        try {
          await save(sent);
          saved = sent;
        } catch (error) {
          // Something newer was asked for meanwhile: try that instead.
          if (!Object.is(wanted, sent)) continue;
          wanted = saved;
          show(saved);
          failed(error);
        }
      }
      busy = false;
    },
  };
}
