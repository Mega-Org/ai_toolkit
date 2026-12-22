// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Magdy Ebrahim
import dotenv from 'dotenv';
import { exec } from 'child_process';
import { createHash } from 'crypto';
import express from 'express';
import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import { resolveCredentials } from './credentials.js';
import {
  buildPolicyOffPreset,
  buildPolicyOnPreset,
  buildUpdateOffPreset,
  buildUpdateOnPreset,
  toLegacyPayload,
  validateContentPolicyPayload,
  validateUpdatePayload,
} from './payloads.js';
import { readPubspecVersion } from './pubspec-version.js';
import {
  ALL_KEYS,
  FEATURES,
  FLAVORS,
  LEGACY_KEYS,
  PLATFORMS,
  resolveKeys,
  resolveLegacyKeys,
} from './rc-keys.js';
import {
  PARAMETER_GROUPS,
  findParameter,
  listLegacyArtifacts,
  needsGroupMigration,
  purgeLegacyArtifacts,
  setGroupedParameter,
  syncParameterGroups,
} from './rc-groups.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_PATH = path.join(__dirname, '.env');
const ENV_EXAMPLE_PATH = path.join(__dirname, '.env.example');
const BACKUP_DIR = path.join(__dirname, 'backups');

if (!fs.existsSync(ENV_PATH) && fs.existsSync(ENV_EXAMPLE_PATH)) {
  fs.copyFileSync(ENV_EXAMPLE_PATH, ENV_PATH);
  console.log(`Created ${ENV_PATH} from .env.example`);
}

dotenv.config({ path: ENV_PATH });

const projectId = process.env.FIREBASE_PROJECT_ID;
const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
const port = Number(process.env.PORT ?? 3847);
const adminToken = process.env.ADMIN_TOKEN;

if (!projectId) {
  console.error('FIREBASE_PROJECT_ID is required. Copy .env.example to .env');
  process.exit(1);
}

const { credential, source } = resolveCredentials(credentialsPath);

admin.initializeApp({
  credential,
  projectId,
});

const app = express();
app.use(express.json());

function requireAdminToken(req, res, next) {
  if (adminToken && req.headers['x-admin-token'] !== adminToken) {
    res.status(401).json({ ok: false, error: 'Unauthorized' });
    return;
  }
  next();
}

app.use('/api', requireAdminToken);

/**
 * @param {import('firebase-admin/remote-config').RemoteConfigTemplate} template
 * @param {string} key
 * @returns {unknown | null}
 */
function readParameterValue(template, key) {
  const param = findParameter(template, key);
  const raw = param?.defaultValue?.value;
  if (raw == null || raw === '') {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return { _raw: raw, _parseError: true };
  }
}

/**
 * @param {Record<string, unknown>} payload
 * @returns {import('firebase-admin/remote-config').RemoteConfigParameter}
 */
function jsonDefinition(payload) {
  return {
    defaultValue: { value: JSON.stringify(payload) },
    valueType: 'JSON',
  };
}

/**
 * Publishes primary (and optional legacy) keys in a single template version.
 *
 * @param {string[]} keys
 * @param {Record<string, unknown>} payload
 * @param {{ keys: string[], payload: Record<string, unknown> }} [legacy]
 */
async function publishToKeys(keys, payload, legacy) {
  const template = await admin.remoteConfig().getTemplate();

  const definition = jsonDefinition(payload);
  for (const key of keys) {
    setGroupedParameter(template, key, definition);
  }
  if (legacy && legacy.keys.length > 0) {
    const legacyDefinition = jsonDefinition(legacy.payload);
    for (const key of legacy.keys) {
      setGroupedParameter(template, key, legacyDefinition);
    }
  }

  syncParameterGroups(template);

  await admin.remoteConfig().validateTemplate(template);
  const { etag } = await admin.remoteConfig().publishTemplate(template);
  return etag;
}

app.get('/api/meta', (_req, res) => {
  res.json({
    projectId,
    appVersion: readPubspecVersion(),
    features: FEATURES,
    flavors: FLAVORS,
    platforms: PLATFORMS,
    keys: ALL_KEYS,
    legacyKeys: LEGACY_KEYS,
    parameterGroups: PARAMETER_GROUPS,
    authSource: source,
  });
});

app.get('/api/config', async (_req, res) => {
  try {
    const template = await admin.remoteConfig().getTemplate();
    /** @type {Record<string, unknown | null>} */
    const config = {};
    for (const key of ALL_KEYS) {
      config[key] = readParameterValue(template, key);
    }
    /** @type {Record<string, unknown | null>} */
    const legacyConfig = {};
    for (const key of LEGACY_KEYS) {
      legacyConfig[key] = readParameterValue(template, key);
    }
    res.json({
      ok: true,
      config,
      legacyConfig,
      needsGroupMigration: needsGroupMigration(template),
      parameterGroups: Object.keys(PARAMETER_GROUPS),
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: formatError(err) });
  }
});

app.post('/api/sync-groups', async (_req, res) => {
  try {
    const template = await admin.remoteConfig().getTemplate();
    const migrated = syncParameterGroups(template);
    await admin.remoteConfig().validateTemplate(template);
    const { etag } = await admin.remoteConfig().publishTemplate(template);
    res.json({
      ok: true,
      migrated,
      parameterGroups: PARAMETER_GROUPS,
      etag,
      message:
        migrated.length > 0
          ? `Moved ${migrated.length} key(s) into Console groups`
          : 'Console groups already up to date',
    });
  } catch (err) {
    res.status(400).json({ ok: false, error: formatError(err) });
  }
});

/**
 * Writes the content policy to its primary keys and, unless `syncLegacy` is
 * false, mirrors it to the legacy keys so pre-rename builds stay in sync.
 *
 * @param {string} flavor
 * @param {'android' | 'ios' | 'both'} platform
 * @param {import('./payloads.js').ContentPolicyPayload} payload
 * @param {boolean} syncLegacy
 */
async function publishContentPolicy(flavor, platform, payload, syncLegacy) {
  const keys = resolveKeys('contentPolicy', flavor, platform);
  const legacyKeys = syncLegacy
    ? resolveLegacyKeys('contentPolicy', flavor, platform)
    : [];
  const etag = await publishToKeys(keys, payload, {
    keys: legacyKeys,
    payload: toLegacyPayload(payload),
  });
  return { keys, legacyKeys, etag };
}

app.post('/api/push', async (req, res) => {
  try {
    const { feature, flavor, platform, payload, syncLegacy } = req.body ?? {};

    if (feature === 'contentPolicy') {
      const validated = validateContentPolicyPayload(payload);
      const result = await publishContentPolicy(
        flavor,
        platform,
        validated,
        syncLegacy !== false,
      );
      res.json({
        ok: true,
        ...result,
        payload: validated,
        message: `Published ${result.keys.length} key(s) + ${result.legacyKeys.length} legacy`,
      });
      return;
    }

    if (feature !== 'storeUpdater') {
      throw new Error(`Invalid feature: ${feature}`);
    }
    const keys = resolveKeys(feature, flavor, platform);
    const validated = validateUpdatePayload(payload);
    const etag = await publishToKeys(keys, validated);
    res.json({
      ok: true,
      keys,
      payload: validated,
      etag,
      message: `Published ${keys.length} key(s)`,
    });
  } catch (err) {
    res.status(400).json({ ok: false, error: formatError(err) });
  }
});

app.post('/api/presets/policy-on', async (req, res) => {
  try {
    const { flavor, platform, version, syncLegacy } = req.body ?? {};
    const payload = buildPolicyOnPreset(version);
    const result = await publishContentPolicy(
      flavor,
      platform,
      payload,
      syncLegacy !== false,
    );
    res.json({
      ok: true,
      ...result,
      payload,
      message: `Policy ON — ${result.keys.length} key(s) + ${result.legacyKeys.length} legacy`,
    });
  } catch (err) {
    res.status(400).json({ ok: false, error: formatError(err) });
  }
});

app.post('/api/presets/policy-off', async (req, res) => {
  try {
    const { flavor, platform, syncLegacy } = req.body ?? {};
    const payload = buildPolicyOffPreset();
    const result = await publishContentPolicy(
      flavor,
      platform,
      payload,
      syncLegacy !== false,
    );
    res.json({
      ok: true,
      ...result,
      payload,
      message: `Policy OFF — ${result.keys.length} key(s) + ${result.legacyKeys.length} legacy`,
    });
  } catch (err) {
    res.status(400).json({ ok: false, error: formatError(err) });
  }
});

/**
 * @param {import('firebase-admin/remote-config').RemoteConfigTemplate} template
 * @returns {string} file path of the written backup
 */
function writeBackup(template) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = path.join(BACKUP_DIR, `remote-config-${projectId}-${stamp}.json`);
  fs.writeFileSync(file, JSON.stringify(template, null, 2));
  return file;
}

/**
 * Describes what a legacy purge would delete from `template`. The token binds
 * a confirmation to this exact template version and set of artifacts.
 *
 * @param {import('firebase-admin/remote-config').RemoteConfigTemplate} template
 */
function describeLegacyPurge(template) {
  const { keys, groups } = listLegacyArtifacts(template);
  /** @type {Record<string, unknown | null>} */
  const values = {};
  for (const key of keys) {
    values[key] = readParameterValue(template, key);
  }
  const missingPrimary = FLAVORS.flatMap((flavor) =>
    resolveKeys('contentPolicy', flavor, 'both'),
  ).filter((key) => !findParameter(template, key));
  const confirmToken = `purge-${createHash('sha256')
    .update(JSON.stringify({ etag: template.etag, keys, groups }))
    .digest('hex')
    .slice(0, 8)}`;
  return {
    keys,
    groups,
    values,
    missingPrimary,
    etag: template.etag,
    confirmToken,
    empty: keys.length === 0 && groups.length === 0,
  };
}

app.get('/api/backup', async (_req, res) => {
  try {
    const template = await admin.remoteConfig().getTemplate();
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="remote-config-${projectId}-${stamp}.json"`,
    );
    res.type('application/json').send(JSON.stringify(template, null, 2));
  } catch (err) {
    res.status(500).json({ ok: false, error: formatError(err) });
  }
});

/**
 * Body: `{ dryRun?: boolean, confirmToken?: string }`. Defaults to a dry run;
 * a real purge needs the token returned by the latest dry run.
 */
app.post('/api/purge-legacy', async (req, res) => {
  try {
    const { dryRun = true, confirmToken } = req.body ?? {};
    const template = await admin.remoteConfig().getTemplate();
    const plan = describeLegacyPurge(template);

    if (dryRun !== false) {
      res.json({ ok: true, dryRun: true, ...plan });
      return;
    }
    if (plan.empty) {
      res.json({ ok: true, dryRun: false, ...plan, message: 'Nothing to purge' });
      return;
    }
    if (plan.missingPrimary.length > 0) {
      res.status(409).json({
        ok: false,
        error: `Refusing to purge — primary key(s) not set: ${plan.missingPrimary.join(', ')}`,
      });
      return;
    }
    if (confirmToken !== plan.confirmToken) {
      res.status(409).json({
        ok: false,
        error: 'Confirmation token does not match the current template — preview again',
      });
      return;
    }

    const backupFile = writeBackup(template);
    const removed = purgeLegacyArtifacts(template);
    await admin.remoteConfig().validateTemplate(template);
    const { etag } = await admin.remoteConfig().publishTemplate(template);
    res.json({
      ok: true,
      dryRun: false,
      removed,
      backupFile: path.relative(__dirname, backupFile),
      etag,
      message: `Purged ${removed.keys.length} key(s) and ${removed.groups.length} group(s) — backup saved`,
    });
  } catch (err) {
    res.status(400).json({ ok: false, error: formatError(err) });
  }
});

app.post('/api/presets/update-on', async (req, res) => {
  try {
    const { flavor, platform, version, forceUpdate } = req.body ?? {};
    const keys = resolveKeys('storeUpdater', flavor, platform);
    const payload = buildUpdateOnPreset(version, forceUpdate);
    const etag = await publishToKeys(keys, payload);
    res.json({ ok: true, keys, payload, etag, message: `Update ON — ${keys.length} key(s)` });
  } catch (err) {
    res.status(400).json({ ok: false, error: formatError(err) });
  }
});

app.post('/api/presets/update-off', async (req, res) => {
  try {
    const { flavor, platform } = req.body ?? {};
    const keys = resolveKeys('storeUpdater', flavor, platform);
    const payload = buildUpdateOffPreset();
    const etag = await publishToKeys(keys, payload);
    res.json({ ok: true, keys, payload, etag, message: `Update OFF — ${keys.length} key(s)` });
  } catch (err) {
    res.status(400).json({ ok: false, error: formatError(err) });
  }
});

app.use(express.static(path.join(__dirname, 'public')));

const url = `http://127.0.0.1:${port}`;

const server = app.listen(port, '127.0.0.1', () => {
  console.log(`RC Admin — project: ${projectId}`);
  console.log(`Auth: ${source}`);
  console.log(`Running at ${url}`);
  openBrowser(url);
});

server.on('error', (err) => {
  if (/** @type {NodeJS.ErrnoException} */ (err).code === 'EADDRINUSE') {
    console.log(`Port ${port} already in use — RC Admin is likely already running.`);
    console.log(`Opening ${url} …`);
    openBrowser(url);
    process.exit(0);
    return;
  }
  console.error(err);
  process.exit(1);
});

/**
 * @param {string} target
 */
function openBrowser(target) {
  if (process.env.OPEN_BROWSER === '0') return;
  const cmd =
    process.platform === 'darwin'
      ? `open "${target}"`
      : process.platform === 'win32'
        ? `start "" "${target}"`
        : `xdg-open "${target}"`;
  exec(cmd, (openErr) => {
    if (openErr) {
      console.log(`Could not open browser automatically — visit ${target}`);
    }
  });
}

/**
 * @param {unknown} err
 * @returns {string}
 */
function formatError(err) {
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}
