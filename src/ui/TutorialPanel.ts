import type { Lesson, Tutorial } from '../run/Tutorial';
import { el, uiRoot } from './dom';

const TEXT: Record<Lesson, readonly [title: string, text: string]> = {
  wall: ['Shoot the great bell', 'Aim with the mouse. You never stop firing. Watch the mint bullets bounce back coral.'],
  dodge: ['Let a coral bullet just miss you', 'Coral bullets hurt you. Move with WASD and slip past one as it comes back.'],
  bank: ['Hit a ghost with a bank shot', 'Mint bullets pass through these ghosts. Fire past one at a wall, and hit it on the way back.'],
  done: ['That is the whole trick', 'Every bank shot scores. Off you go.'],
};

/** What to do right now, along the bottom of the screen while practising. */
export class TutorialPanel {
  private readonly root = el('div', 'lesson', uiRoot());
  private readonly step = el('span', 'muted', this.root);
  private readonly title = el('h2', '', this.root);
  private readonly text = el('p', '', this.root);
  private last = '';

  constructor(onSkip: () => void) {
    const skip = el('button', 'button plain', this.root, 'Skip tutorial');
    // Never focused, so Space and Enter cannot skip by accident.
    skip.tabIndex = -1;
    skip.addEventListener('mousedown', (e) => e.preventDefault());
    skip.addEventListener('click', onSkip);
  }

  update(t: Tutorial): void {
    const key = `${t.lesson}${t.count}`;
    if (key === this.last) return;
    this.last = key;
    const [title, text] = TEXT[t.lesson];
    this.step.textContent = t.finished ? 'Tutorial complete' : `Tutorial ${t.number} of 3`;
    this.title.textContent = t.goal > 1 ? `${title}: ${t.count} of ${t.goal}` : title;
    this.text.textContent = t.count >= t.goal && !t.finished ? 'Got it!' : text;
    this.root.classList.toggle('finished', t.finished);
  }

  destroy(): void {
    this.root.remove();
  }
}
