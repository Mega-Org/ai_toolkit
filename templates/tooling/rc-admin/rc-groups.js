// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Magdy Ebrahim
/**
 * Firebase Remote Config parameter groups (Console organization only).
 * Keys still resolve by flat name in Dart — groups do not affect runtime.
 *
 * Update key lists when {{RC_KEY_MAP}} changes — see rc-keys.js
 */

import { ALL_KEYS, LEGACY_KEYS } from './rc-keys.js';

/** @type {Record<string, { description: string, keys: string[] }>} */
export const PARAMETER_GROUPS = {
  'Content Policy': {
    description:
      'Restrict sensitive UI for one specific app version (is_enabled + target_version).',
    keys: [
      'content_policy_config_android',
      'content_policy_config_ios',
      // While renaming: also list LEGACY_KEY_MAP keys here until purged.
    ],
  },
  'Store Updater': {
    description: 'Min-version and force-update config per platform (and flavor when multi_flavor).',
    keys: [
      'app_update_config_android',
      'app_update_config_ios',
    ],
  },
};

/**
 * Pre-rename Console groups; removed once empty, or by purge.
 * Empty for a new app — e.g. ['<Old Group Name>'] while renaming a group.
 *
 * @type {string[]}
 */
export const LEGACY_GROUP_NAMES = [];

const MANAGED_KEY_LIST = [...ALL_KEYS, ...LEGACY_KEYS];
const MANAGED_KEYS = new Set(MANAGED_KEY_LIST);

/** @type {Map<string, string>} */
const KEY_TO_GROUP = new Map();
for (const [groupName, { keys }] of Object.entries(PARAMETER_GROUPS)) {
  for (const key of keys) {
    KEY_TO_GROUP.set(key, groupName);
  }
}

/**
 * @param {string} key
 * @returns {string | undefined}
 */
export function getGroupForKey(key) {
  return KEY_TO_GROUP.get(key);
}

/**
 * @param {import('firebase-admin/remote-config').RemoteConfigTemplate} template
 * @param {string} key
 * @returns {import('firebase-admin/remote-config').RemoteConfigParameter | undefined}
 */
export function findParameter(template, key) {
  const top = template.parameters?.[key];
  if (top) return top;

  for (const group of Object.values(template.parameterGroups ?? {})) {
    const inGroup = group?.parameters?.[key];
    if (inGroup) return inGroup;
  }
  return undefined;
}

/**
 * @param {import('firebase-admin/remote-config').RemoteConfigTemplate} template
 * @returns {string[]}
 */
export function listTopLevelManagedKeys(template) {
  return MANAGED_KEY_LIST.filter((key) => Boolean(template.parameters?.[key]));
}

/**
 * @param {import('firebase-admin/remote-config').RemoteConfigTemplate} template
 */
function ensureGroupShells(template) {
  if (!template.parameterGroups) {
    template.parameterGroups = {};
  }
  for (const [groupName, { description }] of Object.entries(PARAMETER_GROUPS)) {
    if (!template.parameterGroups[groupName]) {
      template.parameterGroups[groupName] = { description, parameters: {} };
    } else {
      template.parameterGroups[groupName].description = description;
      if (!template.parameterGroups[groupName].parameters) {
        template.parameterGroups[groupName].parameters = {};
      }
    }
  }
}

/**
 * @param {import('firebase-admin/remote-config').RemoteConfigTemplate} template
 * @returns {string[]}
 */
export function migrateManagedKeysIntoGroups(template) {
  ensureGroupShells(template);
  /** @type {string[]} */
  const migrated = [];

  for (const key of MANAGED_KEY_LIST) {
    const topLevel = template.parameters?.[key];
    if (!topLevel) continue;

    const groupName = getGroupForKey(key);
    if (!groupName) continue;

    template.parameterGroups[groupName].parameters[key] = topLevel;
    delete template.parameters[key];
    migrated.push(key);
  }

  return migrated;
}

/**
 * @param {import('firebase-admin/remote-config').RemoteConfigTemplate} template
 * @param {string} key
 * @param {import('firebase-admin/remote-config').RemoteConfigParameter} definition
 */
export function setGroupedParameter(template, key, definition) {
  const groupName = getGroupForKey(key);
  if (!groupName) {
    throw new Error(`No parameter group for key: ${key}`);
  }

  ensureGroupShells(template);
  template.parameterGroups[groupName].parameters[key] = definition;
  if (template.parameters?.[key]) {
    delete template.parameters[key];
  }
  for (const [otherName, group] of Object.entries(template.parameterGroups)) {
    if (otherName !== groupName && group?.parameters?.[key]) {
      delete group.parameters[key];
    }
  }
}

/**
 * @param {import('firebase-admin/remote-config').RemoteConfigTemplate} template
 * @returns {boolean}
 */
export function needsGroupMigration(template) {
  if (listTopLevelManagedKeys(template).length > 0) return true;
  return Object.entries(template.parameterGroups ?? {}).some(
    ([groupName, group]) =>
      !(groupName in PARAMETER_GROUPS) &&
      Object.keys(group?.parameters ?? {}).some((key) => MANAGED_KEYS.has(key)),
  );
}

/**
 * Moves managed keys out of foreign groups (e.g. the pre-rename "Store Review")
 * into their own group. Never deletes a parameter — a key filed in a foreign
 * group is its only copy in the template.
 *
 * @param {import('firebase-admin/remote-config').RemoteConfigTemplate} template
 * @returns {string[]}
 */
export function relocateManagedKeysFromForeignGroups(template) {
  ensureGroupShells(template);
  /** @type {string[]} */
  const relocated = [];

  for (const [groupName, group] of Object.entries(
    template.parameterGroups ?? {},
  )) {
    if (groupName in PARAMETER_GROUPS) continue;
    if (!group?.parameters) continue;
    for (const key of Object.keys(group.parameters)) {
      if (!MANAGED_KEYS.has(key)) continue;
      const target = getGroupForKey(key);
      if (!target) continue;
      template.parameterGroups[target].parameters[key] ??= group.parameters[key];
      delete group.parameters[key];
      relocated.push(key);
    }
  }
  return relocated;
}

/**
 * Drops legacy group shells that no longer hold any parameter.
 *
 * @param {import('firebase-admin/remote-config').RemoteConfigTemplate} template
 * @returns {string[]} removed group names
 */
export function removeEmptyLegacyGroups(template) {
  /** @type {string[]} */
  const removed = [];
  for (const groupName of LEGACY_GROUP_NAMES) {
    const group = template.parameterGroups?.[groupName];
    if (!group) continue;
    if (Object.keys(group.parameters ?? {}).length > 0) continue;
    delete template.parameterGroups[groupName];
    removed.push(groupName);
  }
  return removed;
}

/**
 * @param {import('firebase-admin/remote-config').RemoteConfigTemplate} template
 * @returns {{ keys: string[], groups: string[] }} legacy keys and group shells present in the template
 */
export function listLegacyArtifacts(template) {
  return {
    keys: LEGACY_KEYS.filter((key) => Boolean(findParameter(template, key))),
    groups: LEGACY_GROUP_NAMES.filter((name) =>
      Boolean(template.parameterGroups?.[name]),
    ),
  };
}

/**
 * Deletes legacy keys and legacy group shells. Only call once no shipped build
 * reads the legacy keys anymore.
 *
 * @param {import('firebase-admin/remote-config').RemoteConfigTemplate} template
 * @returns {{ keys: string[], groups: string[] }} what was removed
 */
export function purgeLegacyArtifacts(template) {
  const found = listLegacyArtifacts(template);
  for (const key of found.keys) {
    delete template.parameters?.[key];
    for (const group of Object.values(template.parameterGroups ?? {})) {
      if (group?.parameters?.[key]) {
        delete group.parameters[key];
      }
    }
  }
  for (const groupName of found.groups) {
    delete template.parameterGroups[groupName];
  }
  return found;
}

/**
 * @param {import('firebase-admin/remote-config').RemoteConfigTemplate} template
 * @returns {string[]}
 */
export function syncParameterGroups(template) {
  const relocated = relocateManagedKeysFromForeignGroups(template);
  const migrated = migrateManagedKeysIntoGroups(template);
  removeEmptyLegacyGroups(template);
  return [...relocated, ...migrated];
}
