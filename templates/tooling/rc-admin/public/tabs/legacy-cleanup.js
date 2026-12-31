// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Magdy Ebrahim
/**
 * Backup download + two-step legacy purge (preview → typed confirmation).
 *
 * @param {{
 *   api: (path: string, body?: Record<string, unknown>) => Promise<Record<string, unknown>>,
 *   setButtonsBusy: (busy: boolean) => void,
 *   releaseBusy: () => void,
 *   setStatus: (kind: string, message: string) => void,
 *   onPurged: () => Promise<void>,
 * }} deps
 */
export function initLegacyCleanup(deps) {
  const { api, setButtonsBusy, releaseBusy, setStatus, onPurged } = deps;

  const previewEl = document.getElementById('purge-preview');
  const diffEl = document.getElementById('purge-diff');
  const tokenHintEl = document.getElementById('purge-token-hint');
  const tokenInput = document.getElementById('purge-token');
  const confirmBtn = document.getElementById('purge-confirm-btn');

  /** @type {string | null} */
  let expectedToken = null;

  function syncConfirmLock() {
    if (!(confirmBtn instanceof HTMLButtonElement)) return;
    const typed = tokenInput instanceof HTMLInputElement ? tokenInput.value.trim() : '';
    const unlocked = expectedToken != null && typed === expectedToken;
    confirmBtn.dataset.locked = String(!unlocked);
    confirmBtn.disabled = !unlocked;
  }

  function resetPreview() {
    expectedToken = null;
    if (previewEl) previewEl.hidden = true;
    if (tokenInput instanceof HTMLInputElement) tokenInput.value = '';
    syncConfirmLock();
  }

  async function downloadBackup() {
    try {
      setButtonsBusy(true);
      setStatus('loading', 'Downloading Remote Config backup…');
      const res = await fetch('/api/backup');
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `Backup failed (${res.status})`);
      }
      const disposition = res.headers.get('Content-Disposition') ?? '';
      const filename =
        /filename="([^"]+)"/.exec(disposition)?.[1] ?? 'remote-config-backup.json';
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
      setStatus('ok', `Backup saved as ${filename}`);
    } catch (err) {
      setStatus('error', err instanceof Error ? err.message : String(err));
    } finally {
      releaseBusy();
      syncConfirmLock();
    }
  }

  async function previewPurge() {
    resetPreview();
    try {
      setButtonsBusy(true);
      setStatus('loading', 'Computing purge preview…');
      const plan = await api('/api/purge-legacy', { dryRun: true });
      if (plan.empty) {
        setStatus('ok', 'Nothing to purge — no legacy keys or groups left');
        return;
      }
      if (diffEl) {
        diffEl.textContent = JSON.stringify(
          { keys: plan.values, groups: plan.groups },
          null,
          2,
        );
      }
      const missing = /** @type {string[]} */ (plan.missingPrimary ?? []);
      if (missing.length > 0) {
        if (previewEl) previewEl.hidden = false;
        if (tokenHintEl) tokenHintEl.textContent = '—';
        setStatus(
          'error',
          `Publish the new keys first — not set: ${missing.join(', ')}`,
        );
        return;
      }
      expectedToken = String(plan.confirmToken);
      if (tokenHintEl) tokenHintEl.textContent = expectedToken;
      if (previewEl) previewEl.hidden = false;
      setStatus('idle', 'Review the diff, then type the token to enable Delete');
    } catch (err) {
      setStatus('error', err instanceof Error ? err.message : String(err));
    } finally {
      releaseBusy();
      syncConfirmLock();
    }
  }

  async function confirmPurge() {
    if (!expectedToken) return;
    try {
      setButtonsBusy(true);
      setStatus('loading', 'Purging legacy keys…');
      const result = await api('/api/purge-legacy', {
        dryRun: false,
        confirmToken: expectedToken,
      });
      resetPreview();
      setStatus(
        'ok',
        `${result.message ?? 'Purged'}${result.backupFile ? ` (${result.backupFile})` : ''}`,
      );
      await onPurged();
    } catch (err) {
      setStatus('error', err instanceof Error ? err.message : String(err));
    } finally {
      releaseBusy();
      syncConfirmLock();
    }
  }

  tokenInput?.addEventListener('input', syncConfirmLock);
  document.getElementById('legacy-backup')?.addEventListener('click', () => {
    downloadBackup();
  });
  document.getElementById('purge-preview-btn')?.addEventListener('click', () => {
    previewPurge();
  });
  confirmBtn?.addEventListener('click', () => {
    confirmPurge();
  });
}
