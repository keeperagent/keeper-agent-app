import { raceWithSignal } from "@/electron/simulator/nodeContext";

/**
 * Pause and Continue of one run. Every profile asks the gate before it goes on.
 * Example: 2 profiles, the user presses Pause while both swap
 *   Pause      the gate closes, both swaps still finish
 *   wait()     each profile stops here after its swap
 *   Continue   the gate opens, both go on
 */
export class PauseGate {
  // done when the gate opens again. Null while the gate is open
  private opened: Promise<void> | null = null;
  private resolveOpened: () => void = () => {};

  get isClosed(): boolean {
    return Boolean(this.opened);
  }

  close = () => {
    if (this.opened) {
      return;
    }
    this.opened = new Promise((resolve) => {
      this.resolveOpened = resolve;
    });
  };

  open = () => {
    this.opened = null;
    this.resolveOpened();
  };

  // ends at once when the gate is open, or when @signal is aborted (Stop, "Delete thread").
  // It is a loop, because the user can press Pause again right after Continue
  wait = async (signal: AbortSignal): Promise<void> => {
    while (this.opened && !signal.aborted) {
      await raceWithSignal(this.opened, signal).catch(() => {});
    }
  };
}
