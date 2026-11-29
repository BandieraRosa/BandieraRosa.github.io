export interface GateCallbacks {
  onSubmitPassphrase: (passphrase: string) => Promise<void>;
}

export class PassphraseGateController {
  private root: HTMLElement;
  private form: HTMLFormElement;
  private input: HTMLInputElement;
  private submitBtn: HTMLButtonElement;
  private statusEl: HTMLElement;
  private busy = false;

  constructor(root: HTMLElement, callbacks: GateCallbacks) {
    this.root = root;
    const form = root.querySelector<HTMLFormElement>("#suture-form");
    const input = root.querySelector<HTMLInputElement>("#suture-passphrase");
    const submitBtn = root.querySelector<HTMLButtonElement>("#suture-submit");
    const statusEl = root.querySelector<HTMLElement>("#suture-status");

    if (!form || !input || !submitBtn || !statusEl) {
      throw new Error("门禁界面关键节点缺失");
    }

    this.form = form;
    this.input = input;
    this.submitBtn = submitBtn;
    this.statusEl = statusEl;

    this.form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (this.busy) return;
      const value = this.input.value;
      if (value.length === 0) {
        this.setStatus("ACCESS DENIED — 请输入有效口令。", "error");
        this.input.focus();
        return;
      }

      this.setBusy(true);
      try {
        await callbacks.onSubmitPassphrase(value);
      } finally {
        // 无论成功或失败均清空输入引用，不在表单保留口令
        this.input.value = "";
        this.setBusy(false);
      }
    });
  }

  show(): void {
    this.root.hidden = false;
    this.input.value = "";
    this.setBusy(false);
  }

  hide(): void {
    this.input.value = "";
    this.root.hidden = true;
  }

  setStatus(
    message: string,
    tone: "idle" | "pending" | "error" = "idle",
  ): void {
    this.statusEl.textContent = message;
    this.statusEl.dataset.tone = tone;
  }

  focusInput(): void {
    this.input.focus();
  }

  private setBusy(busy: boolean): void {
    this.busy = busy;
    this.input.disabled = busy;
    this.submitBtn.disabled = busy;
    this.submitBtn.textContent = busy ? "VERIFYING..." : "ENTER";
  }
}
