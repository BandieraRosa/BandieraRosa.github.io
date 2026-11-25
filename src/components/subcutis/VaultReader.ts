import { mountDitherCanvas, type DitherController } from '../artwork/DitherCanvas';
import type { SubcutisEntry, SubcutisVaultData } from '../../lib/subcutis-protocol';

export interface ReaderCallbacks {
  onLockExit: () => void;
  onOpenEntry: (id: string) => void;
  onReturnIndex: () => void;
}

function formatIsoToDot(dateStr: string): string {
  return dateStr.replaceAll('-', '.');
}

export class VaultReaderController {
  private root: HTMLElement;
  private indexView: HTMLElement;
  private readerView: HTMLElement;
  private indexList: HTMLElement;
  private entryTitleEl: HTMLElement;
  private entryDateEl: HTMLElement;
  private entryTempEl: HTMLElement;
  private entryBodyEl: HTMLElement;
  private progressEl: HTMLProgressElement;
  private ditherCanvas: HTMLCanvasElement | null;
  private ditherFallback: HTMLImageElement | null;
  private ditherCtrl: DitherController | null = null;
  private callbacks: ReaderCallbacks;
  private onScrollBound: () => void;

  constructor(root: HTMLElement, callbacks: ReaderCallbacks) {
    this.root = root;
    this.callbacks = callbacks;

    const indexView = root.querySelector<HTMLElement>('#subcutis-index-view');
    const readerView = root.querySelector<HTMLElement>('#subcutis-reader-view');
    const indexList = root.querySelector<HTMLElement>('#subcutis-entry-list');
    const entryTitleEl = root.querySelector<HTMLElement>('#subcutis-entry-title');
    const entryDateEl = root.querySelector<HTMLElement>('#subcutis-entry-date');
    const entryTempEl = root.querySelector<HTMLElement>('#subcutis-entry-temp');
    const entryBodyEl = root.querySelector<HTMLElement>('#subcutis-entry-body');
    const progressEl = root.querySelector<HTMLProgressElement>('#subcutis-reading-progress');
    const lockBtn = root.querySelector<HTMLButtonElement>('#subcutis-lock-exit');
    const returnIndexBtn = root.querySelector<HTMLButtonElement>('#subcutis-return-index');

    if (
      !indexView ||
      !readerView ||
      !indexList ||
      !entryTitleEl ||
      !entryDateEl ||
      !entryTempEl ||
      !entryBodyEl ||
      !progressEl ||
      !lockBtn ||
      !returnIndexBtn
    ) {
      throw new Error('Subcutis 阅读器节点缺失');
    }

    this.indexView = indexView;
    this.readerView = readerView;
    this.indexList = indexList;
    this.entryTitleEl = entryTitleEl;
    this.entryDateEl = entryDateEl;
    this.entryTempEl = entryTempEl;
    this.entryBodyEl = entryBodyEl;
    this.progressEl = progressEl;
    this.ditherCanvas = root.querySelector<HTMLCanvasElement>('#subcutis-dither-canvas');
    this.ditherFallback = root.querySelector<HTMLImageElement>('#subcutis-dither-fallback');

    lockBtn.addEventListener('click', () => this.callbacks.onLockExit());
    returnIndexBtn.addEventListener('click', () => this.callbacks.onReturnIndex());

    this.onScrollBound = () => this.updateProgressAndDither();
    window.addEventListener('scroll', this.onScrollBound, { passive: true });
  }

  showIndex(vault: SubcutisVaultData): void {
    this.root.hidden = false;
    this.readerView.hidden = true;
    this.indexView.hidden = false;
    this.progressEl.value = 0;
    this.clearReaderDom();
    this.ensureDitherMounted();

    this.indexList.innerHTML = '';
    for (const entry of vault.entries) {
      const li = document.createElement('li');
      li.className = 'border-b border-[var(--border-hairline)]';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'w-full text-left py-4 px-1 bg-transparent border-0 text-[var(--text-primary)] cursor-pointer flex flex-wrap items-baseline justify-between gap-3 hover:underline';

      const left = document.createElement('span');
      left.className = 'text-base md:text-lg font-medium';
      left.textContent = entry.title;

      const right = document.createElement('span');
      right.className = 'font-mono-meta text-xs text-[var(--text-muted)]';
      right.textContent = formatIsoToDot(entry.date);

      btn.append(left, right);
      btn.addEventListener('click', () => this.callbacks.onOpenEntry(entry.id));
      li.appendChild(btn);
      this.indexList.appendChild(li);
    }

    const firstAction = this.indexList.querySelector<HTMLButtonElement>('button');
    firstAction?.focus();
  }

  showEntry(entry: SubcutisEntry): void {
    this.root.hidden = false;
    this.indexView.hidden = true;
    this.readerView.hidden = false;
    this.ensureDitherMounted();

    this.entryDateEl.textContent = formatIsoToDot(entry.date);
    this.entryTempEl.textContent = entry.temp ? entry.temp.toUpperCase() : '';
    this.entryTempEl.hidden = !entry.temp;
    this.entryTitleEl.textContent = entry.title;
    this.entryTitleEl.dataset.temp = entry.temp || 'low';
    this.entryTitleEl.classList.remove('subcutis-title-enter');
    void this.entryTitleEl.offsetWidth;
    this.entryTitleEl.classList.add('subcutis-title-enter');

    this.entryBodyEl.innerHTML = entry.html;
    window.scrollTo({ top: 0, behavior: 'auto' });
    this.updateProgressAndDither();

    const returnBtn = this.root.querySelector<HTMLButtonElement>('#subcutis-return-index');
    returnBtn?.focus();
  }

  wipeAndHide(): void {
    this.indexList.innerHTML = '';
    this.clearReaderDom();
    this.progressEl.value = 0;
    this.ditherCtrl?.destroy();
    this.ditherCtrl = null;
    this.root.hidden = true;
  }

  private clearReaderDom(): void {
    this.entryTitleEl.textContent = '';
    this.entryDateEl.textContent = '';
    this.entryTempEl.textContent = '';
    this.entryBodyEl.innerHTML = '';
  }

  private ensureDitherMounted(): void {
    if (!this.ditherCtrl && this.ditherCanvas) {
      this.ditherCtrl = mountDitherCanvas(this.ditherCanvas, this.ditherFallback);
    }
  }

  private updateProgressAndDither(): void {
    if (this.root.hidden || this.readerView.hidden) return;
    const rect = this.entryBodyEl.getBoundingClientRect();
    const total = Math.max(1, this.entryBodyEl.scrollHeight - window.innerHeight * 0.65);
    const passed = Math.max(0, -rect.top + window.innerHeight * 0.25);
    const pct = Math.min(100, Math.max(0, (passed / total) * 100));
    this.progressEl.value = pct;
    this.ditherCtrl?.setThresholdBias((pct / 100 - 0.5) * 0.09);
  }
}
