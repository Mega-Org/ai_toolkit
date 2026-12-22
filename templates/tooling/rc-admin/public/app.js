// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Magdy Ebrahim
import {
  api,
  applyFirebaseBadge,
  formatJson,
  getSelectors,
  getSwitch,
  keysFirebaseState,
  pickFirstConfig,
  resolveKeysPreview,
  resolveLegacyKeysPreview,
  setAppVersion,
  setButtonsBusy,
  setLoaderMessage,
  setPageState,
  setStatus,
  setSwitch,
  updatePresetExamples,
  updatePublishPreview,
} from './shared.js';
import { initLegacyCleanup } from './tabs/legacy-cleanup.js';
import { initStoreUpdaterTab } from './tabs/store-updater.js';
import { validateTargetVersion } from './version-validate.js';

/** @type {'contentPolicy' | 'storeUpdater'} */
let activeTab = 'contentPolicy';

/** @type {Record<string, unknown | null>} */
let cachedConfig = {};

/** @type {Record<string, unknown | null>} */
let cachedLegacyConfig = {};

function releaseBusy() {
  setButtonsBusy(false);
  validateTargetVersionField();
}

/**
 * @param {'contentPolicy' | 'storeUpdater'} tab
 */
function switchTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.tab').forEach((el) => {
    const isActive = el.dataset.tab === tab;
    el.classList.toggle('active', isActive);
    el.setAttribute('aria-selected', String(isActive));
  });
  document.querySelectorAll('.tab-panel').forEach((el) => {
    const isActive = el.id === `panel-${tab}`;
    el.classList.toggle('active', isActive);
    el.hidden = !isActive;
  });
  refreshPreview();
  updatePresetExamples(tab);
}

function readPolicyPayload() {
  const versionEl = document.getElementById('policy-version');
  const raw =
    versionEl instanceof HTMLInputElement
      ? versionEl.value.trim() || '0.0.0'
      : '0.0.0';
  const validated = validateTargetVersion(raw);
  return {
    is_enabled: getSwitch('policy-is-enabled'),
    target_version: validated.valid ? validated.value : raw,
  };
}

/**
 * @returns {boolean}
 */
function validateTargetVersionField() {
  const versionEl = document.getElementById('policy-version');
  const errorEl = document.getElementById('policy-version-error');
  const pushBtn = document.getElementById('policy-push');
  const raw = versionEl instanceof HTMLInputElement ? versionEl.value : '';
  const result = validateTargetVersion(raw);

  if (versionEl instanceof HTMLInputElement) {
    versionEl.classList.toggle('input--invalid', !result.valid);
    versionEl.classList.toggle('input--valid', result.valid);
    versionEl.setAttribute('aria-invalid', String(!result.valid));
  }

  if (errorEl) {
    if (result.valid) {
      errorEl.hidden = true;
      errorEl.textContent = '';
    } else {
      errorEl.hidden = false;
      errorEl.textContent = result.error;
    }
  }

  if (pushBtn instanceof HTMLButtonElement) {
    pushBtn.disabled = !result.valid;
    pushBtn.title = result.valid ? '' : result.error;
  }

  return result.valid;
}

function readUpdatePayload() {
  const versionEl = document.getElementById('update-min-version');
  return {
    is_enabled: getSwitch('update-is-enabled'),
    min_version:
      versionEl instanceof HTMLInputElement
        ? versionEl.value.trim() || '0.0.0'
        : '0.0.0',
    force_update: getSwitch('update-force'),
  };
}

function getActivePayload() {
  return activeTab === 'contentPolicy' ? readPolicyPayload() : readUpdatePayload();
}

function refreshPreview() {
  const { flavor, platform } = getSelectors();
  const keys = resolveKeysPreview(activeTab, flavor, platform);
  const payload = getActivePayload();
  updatePublishPreview(activeTab, keys, payload, cachedConfig);

  const badgeId =
    activeTab === 'contentPolicy' ? 'policy-firebase-badge' : 'update-firebase-badge';
  applyFirebaseBadge(
    document.getElementById(badgeId),
    keysFirebaseState(cachedConfig, keys),
  );

  if (activeTab === 'contentPolicy') {
    refreshLegacyPreview(flavor, platform);
  }
}

/**
 * @param {string} flavor
 * @param {'android' | 'ios' | 'both'} platform
 */
function refreshLegacyPreview(flavor, platform) {
  const legacyKeys = resolveLegacyKeysPreview('contentPolicy', flavor, platform);
  const currentEl = document.getElementById('policy-legacy-current');
  const state = keysFirebaseState(cachedLegacyConfig, legacyKeys);
  applyFirebaseBadge(document.getElementById('policy-legacy-badge'), state);
  if (!currentEl) return;
  if (state === 'unset') {
    currentEl.textContent = 'Not set — legacy keys are gone or were never published.';
    return;
  }
  currentEl.textContent = formatJson(
    Object.fromEntries(
      legacyKeys.map((key) => [key, cachedLegacyConfig[key] ?? null]),
    ),
  );
}

async function loadMeta() {
  setLoaderMessage('Loading project metadata…');
  const meta = await api('/api/meta');
  const projectEl = document.getElementById('project-id');
  const versionEl = document.getElementById('app-version');
  if (projectEl) projectEl.textContent = `Project · ${meta.projectId}`;
  if (versionEl) versionEl.textContent = meta.appVersion;
  setAppVersion(meta.appVersion);
  configureFlavorSelector(meta.flavors ?? []);
  const hasLegacyKeys = (meta.legacyKeys ?? []).length > 0;
  document.querySelectorAll('[data-legacy]').forEach((el) => {
    if (el instanceof HTMLElement) el.hidden = !hasLegacyKeys;
  });
  updatePresetExamples('contentPolicy');
  updatePresetExamples('storeUpdater');
  return meta;
}

/**
 * @param {string[]} flavors
 */
function configureFlavorSelector(flavors) {
  const group = document.getElementById('flavor-selector-group');
  const pillGroup = document.getElementById('flavor-pill-group');
  if (!group || !pillGroup || flavors.length === 0) return;

  if (flavors.length === 1) {
    group.hidden = true;
    pillGroup.innerHTML = '';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'flavor';
    input.value = flavors[0];
    input.checked = true;
    input.hidden = true;
    pillGroup.appendChild(input);
    return;
  }

  group.hidden = false;
  pillGroup.innerHTML = '';
  flavors.forEach((flavor, index) => {
    const label = document.createElement('label');
    label.className = 'pill-option';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'flavor';
    input.value = flavor;
    if (index === 0) input.checked = true;
    const span = document.createElement('span');
    span.textContent = flavor.charAt(0).toUpperCase() + flavor.slice(1);
    label.append(input, span);
    pillGroup.appendChild(label);
  });

  pillGroup.querySelectorAll('input[name="flavor"]').forEach((el) => {
    el.addEventListener('change', () => {
      onSelectorsChanged();
    });
  });
}

async function refreshConfig() {
  setLoaderMessage('Fetching Remote Config values…');
  let data = await api('/api/config');

  if (data.needsGroupMigration) {
    setStatus('loading', 'Organizing keys into Console groups…');
    await api('/api/sync-groups');
    data = await api('/api/config');
  }

  cachedConfig = data.config ?? {};
  cachedLegacyConfig = data.legacyConfig ?? {};
  return cachedConfig;
}

/**
 * Defaults the dual-write switch to on only while legacy keys still exist.
 */
function syncLegacySwitchDefault() {
  const anyLegacySet = Object.values(cachedLegacyConfig).some(
    (value) => value != null,
  );
  setSwitch('policy-sync-legacy', anyLegacySet);
}

function applyPolicyToForm(value) {
  const versionEl = document.getElementById('policy-version');
  if (value && typeof value === 'object') {
    const obj = /** @type {Record<string, unknown>} */ (value);
    setSwitch('policy-is-enabled', Boolean(obj.is_enabled));
    if (versionEl instanceof HTMLInputElement) {
      versionEl.value = String(obj.target_version ?? obj.review_version ?? '0.0.0');
    }
  } else {
    setSwitch('policy-is-enabled', false);
    if (versionEl instanceof HTMLInputElement) {
      versionEl.value = '0.0.0';
    }
  }
}

function applyUpdateToForm(value) {
  const versionEl = document.getElementById('update-min-version');
  if (value && typeof value === 'object') {
    const obj = /** @type {Record<string, unknown>} */ (value);
    setSwitch('update-is-enabled', Boolean(obj.is_enabled));
    if (versionEl instanceof HTMLInputElement) {
      versionEl.value = String(obj.min_version ?? '0.0.0');
    }
    setSwitch('update-force', Boolean(obj.force_update));
  } else {
    setSwitch('update-is-enabled', false);
    if (versionEl instanceof HTMLInputElement) {
      versionEl.value = '0.0.0';
    }
    setSwitch('update-force', false);
  }
}

async function loadPolicyForm() {
  const { flavor, platform } = getSelectors();
  const keys = resolveKeysPreview('contentPolicy', flavor, platform);
  applyPolicyToForm(pickFirstConfig(cachedConfig, keys));
  refreshPreview();
  validateTargetVersionField();
}

async function loadUpdaterForm() {
  const { flavor, platform } = getSelectors();
  const keys = resolveKeysPreview('storeUpdater', flavor, platform);
  applyUpdateToForm(pickFirstConfig(cachedConfig, keys));
  refreshPreview();
}

async function loadActiveTab(silent = false) {
  try {
    setButtonsBusy(true);
    if (!silent) setStatus('loading', 'Reloading from Firebase…');
    await refreshConfig();
    if (activeTab === 'contentPolicy') {
      await loadPolicyForm();
    } else {
      await loadUpdaterForm();
    }
    if (!silent) setStatus('ok', 'Loaded from Firebase');
  } catch (err) {
    setStatus('error', err instanceof Error ? err.message : String(err));
  } finally {
    releaseBusy();
  }
}

async function onSelectorsChanged() {
  await loadActiveTab(true);
}

async function pushPolicy() {
  if (!validateTargetVersionField()) {
    setStatus('error', 'Fix target_version before pushing');
    return;
  }
  const { flavor, platform } = getSelectors();
  try {
    setButtonsBusy(true);
    setStatus('loading', 'Publishing to Firebase…');
    const result = await api('/api/push', {
      feature: 'contentPolicy',
      flavor,
      platform,
      payload: readPolicyPayload(),
      syncLegacy: getSwitch('policy-sync-legacy'),
    });
    setStatus('ok', result.message ?? 'Published');
    await refreshConfig();
    await loadPolicyForm();
  } catch (err) {
    setStatus('error', err instanceof Error ? err.message : String(err));
  } finally {
    releaseBusy();
  }
}

async function presetPolicy(path) {
  const { flavor, platform } = getSelectors();
  try {
    setButtonsBusy(true);
    setStatus('loading', 'Applying preset…');
    const result = await api(path, {
      flavor,
      platform,
      syncLegacy: getSwitch('policy-sync-legacy'),
    });
    if (result.payload) {
      applyPolicyToForm(result.payload);
      refreshPreview();
    }
    setStatus('ok', result.message ?? 'Preset applied');
    await refreshConfig();
    await loadPolicyForm();
  } catch (err) {
    setStatus('error', err instanceof Error ? err.message : String(err));
  } finally {
    releaseBusy();
  }
}

function bindFormPreviewListeners() {
  const updateFields = ['update-is-enabled', 'update-min-version', 'update-force'];

  document.getElementById('policy-version')?.addEventListener('input', () => {
    validateTargetVersionField();
    refreshPreview();
  });
  document.getElementById('policy-version')?.addEventListener('blur', () => {
    validateTargetVersionField();
  });

  for (const id of ['policy-is-enabled', ...updateFields]) {
    const el = document.getElementById(id);
    el?.addEventListener('input', () => refreshPreview());
    el?.addEventListener('change', () => refreshPreview());
  }
}

function bindPolicyTab() {
  document.getElementById('policy-load')?.addEventListener('click', () => {
    loadActiveTab();
  });
  document.getElementById('policy-push')?.addEventListener('click', () => {
    pushPolicy();
  });
  document.getElementById('policy-on')?.addEventListener('click', () => {
    presetPolicy('/api/presets/policy-on');
  });
  document.getElementById('policy-off')?.addEventListener('click', () => {
    presetPolicy('/api/presets/policy-off');
  });
}

async function init() {
  setPageState('loading');

  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = /** @type {'contentPolicy' | 'storeUpdater'} */ (btn.dataset.tab);
      if (tab) {
        switchTab(tab);
        loadActiveTab(true);
      }
    });
  });

  document.querySelectorAll('input[name="flavor"], input[name="platform"]').forEach((el) => {
    el.addEventListener('change', () => {
      onSelectorsChanged();
    });
  });

  bindFormPreviewListeners();
  bindPolicyTab();

  initStoreUpdaterTab({
    getSelectors,
    readUpdatePayload,
    applyUpdateToForm,
    loadUpdaterForm,
    refreshConfig,
    refreshPreview,
    setButtonsBusy,
    setStatus,
    api,
  });

  initLegacyCleanup({
    api,
    setButtonsBusy,
    releaseBusy,
    setStatus,
    onPurged: async () => {
      await refreshConfig();
      syncLegacySwitchDefault();
      await loadPolicyForm();
    },
  });

  try {
    await loadMeta();
    await refreshConfig();
    syncLegacySwitchDefault();
    await loadPolicyForm();
    setPageState('ready');
    setStatus('idle', 'Ready — values loaded from Firebase');
    validateTargetVersionField();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    setPageState('error', message);
  }
}

init();
