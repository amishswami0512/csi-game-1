import { el, uiRoot } from './dom';

/** A full-window overlay holding one panel. Shared by every menu. */
export class Screen {
  protected readonly root = el('div', 'overlay', uiRoot());
  protected readonly panel = el('div', 'panel', this.root);
  private focused = false;

  /** onBack runs when Escape is pressed. Without it, Escape does nothing here. */
  constructor(title: string, readonly onBack: (() => void) | null = null) {
    if (title) el('h1', '', this.panel, title);
    // Clicking the backdrop must not take focus away, so Enter and Space always work.
    this.root.addEventListener('mousedown', (e) => {
      if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
    });
  }

  /** The first button added gets focus. */
  protected button(label: string, onClick: () => void, plain = false): void {
    const button = el('button', plain ? 'button plain' : 'button', this.panel, label);
    button.addEventListener('click', onClick);
    if (!this.focused) button.focus({ preventScroll: true });
    this.focused = true;
  }

  destroy(): void {
    this.root.remove();
  }
}
