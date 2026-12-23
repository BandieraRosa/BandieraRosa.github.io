import { siteConfig } from "../../config/site";
import type { SubcutisVaultData } from "../../lib/subcutis-protocol";
import { decryptSubcutisEnvelope } from "./crypto";
import { PassphraseGateController } from "./PassphraseGate";
import { VaultReaderController } from "./VaultReader";

type VaultState =
  "LOCKED" | "FETCHING" | "VERIFYING" | "UNLOCKED_INDEX" | "UNLOCKED_READER";

function ensureSubcutisFullFonts(): void {
  if (document.querySelector('link[data-subcutis-fonts="true"]')) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "/assets/fonts/subcutis-lxgw.css";
  link.dataset.subcutisFonts = "true";
  document.head.appendChild(link);
}

export function initSubcutisApp(): void {
  const gateRoot = document.getElementById("subcutis-gate-root");
  const readerRoot = document.getElementById("subcutis-vault-root");
  const veilEl = document.getElementById("subcutis-veil");
  const resumeBtn = document.getElementById(
    "subcutis-veil-resume",
  ) as HTMLButtonElement | null;
  const veilLockBtn = document.getElementById(
    "subcutis-veil-lock",
  ) as HTMLButtonElement | null;

  if (!gateRoot || !readerRoot || !veilEl) return;

  let state: VaultState = "LOCKED";
  let vaultData: SubcutisVaultData | null = null;
  let backgroundLockTimer: number | undefined;

  const clearAutoLockTimer = () => {
    if (backgroundLockTimer !== undefined) {
      window.clearTimeout(backgroundLockTimer);
      backgroundLockTimer = undefined;
    }
  };

  const lockVault = (reasonMessage = "") => {
    clearAutoLockTimer();
    state = "LOCKED";
    vaultData = null;
    veilEl.hidden = true;
    readerCtrl.wipeAndHide();
    gateCtrl.show();
    if (reasonMessage) {
      gateCtrl.setStatus(reasonMessage, "idle");
    } else {
      gateCtrl.setStatus("", "idle");
    }
    gateCtrl.focusInput();
  };

  const gateCtrl = new PassphraseGateController(gateRoot, {
    async onSubmitPassphrase(passphrase: string) {
      state = "FETCHING";
      gateCtrl.setStatus("FETCHING CIPHERTEXT...", "pending");

      let rawEnvelope: unknown;
      try {
        const res = await fetch(siteConfig.vaultCiphertextPath, {
          method: "GET",
          cache: "no-store",
          credentials: "same-origin",
        });
        if (!res.ok) {
          throw new Error(`HTTP_${res.status}`);
        }
        rawEnvelope = await res.json();
      } catch {
        state = "LOCKED";
        gateCtrl.setStatus(
          "UNABLE TO LOAD — 无法读取加密文库，请稍后重试。",
          "error",
        );
        return;
      }

      state = "VERIFYING";
      gateCtrl.setStatus("DERIVING KEY & VERIFYING...", "pending");

      try {
        const decrypted = await decryptSubcutisEnvelope(
          rawEnvelope,
          passphrase,
        );
        vaultData = decrypted;
        state = "UNLOCKED_INDEX";
        ensureSubcutisFullFonts();

        if (window.location.pathname !== siteConfig.vaultPath) {
          window.history.replaceState(null, "", siteConfig.vaultPath);
        }

        gateCtrl.hide();
        readerCtrl.showIndex(vaultData);
      } catch (err) {
        vaultData = null;
        state = "LOCKED";
        if (err instanceof Error && err.message === "INSECURE_CONTEXT") {
          gateCtrl.setStatus(
            "VERIFICATION FAILED — 浏览器需在 HTTPS 安全上下文中运行 Web Crypto 解密。",
            "error",
          );
          return;
        }
        gateCtrl.setStatus(
          "ACCESS DENIED — 口令错误或密文校验未通过。",
          "error",
        );
      }
    },
  });

  const readerCtrl = new VaultReaderController(readerRoot, {
    onLockExit() {
      lockVault("SESSION LOCKED — 内存明文与界面状态已清除。");
    },
    onOpenEntry(id: string) {
      if (!vaultData) {
        lockVault();
        return;
      }
      const entry = vaultData.entries.find((e) => e.id === id);
      if (!entry) return;
      state = "UNLOCKED_READER";
      readerCtrl.showEntry(entry);
    },
    onReturnIndex() {
      if (!vaultData) {
        lockVault();
        return;
      }
      state = "UNLOCKED_INDEX";
      readerCtrl.showIndex(vaultData);
    },
  });

  resumeBtn?.addEventListener("click", () => {
    clearAutoLockTimer();
    if (
      vaultData &&
      (state === "UNLOCKED_INDEX" || state === "UNLOCKED_READER")
    ) {
      veilEl.hidden = true;
    } else {
      lockVault();
    }
  });

  veilLockBtn?.addEventListener("click", () => {
    lockVault("SESSION LOCKED — 内存明文与界面状态已清除。");
  });

  document.addEventListener("visibilitychange", () => {
    const isUnlocked =
      state === "UNLOCKED_INDEX" || state === "UNLOCKED_READER";
    if (!isUnlocked) return;

    if (document.hidden) {
      veilEl.hidden = false;
      clearAutoLockTimer();
      backgroundLockTimer = window.setTimeout(() => {
        lockVault("SESSION EXPIRED — 长时间切入后台，已自动锁定。");
      }, siteConfig.autoLockHiddenMs);
    } else {
      clearAutoLockTimer();
    }
  });

  // 离开页面或 BFCache 恢复时立即清除状态并恢复锁定界面
  window.addEventListener("pagehide", () => {
    lockVault();
  });

  window.addEventListener("pageshow", (ev) => {
    if (ev.persisted) {
      lockVault("SESSION LOCKED — 请重新验证口令。");
    }
  });

  // 初始一律从锁定门禁启动
  lockVault();
}

initSubcutisApp();
