// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Magdy Ebrahim
/**
 * Remote Config key resolver — keep in sync with:
 * - lib/src/_content_policy/src/constants/constants.dart (or app path)
 * - lib/src/_store_updater/constants/constants.dart (or app path)
 *
 * Configure {{FLAVORS}} and {{RC_KEY_MAP}} after Phase 0 analysis.
 * See ai_docs/integrations/remote-config-store-ops.md
 */

export const FEATURES = ['contentPolicy', 'storeUpdater'];

/** single_app: ['app'] — multi_flavor: e.g. ['user', 'security'] */
export const FLAVORS = ['app'];

export const PLATFORMS = ['android', 'ios', 'both'];

/** @type {Record<string, Record<string, Record<string, string>>>} */
const KEY_MAP = {
  contentPolicy: {
    app: {
      android: 'content_policy_config_android',
      ios: 'content_policy_config_ios',
    },
  },
  storeUpdater: {
    app: {
      android: 'app_update_config_android',
      ios: 'app_update_config_ios',
    },
  },
};

/**
 * Pre-rename keys still read by shipped builds. Empty for a new app.
 * When renaming keys on a live app, list the old names here (same shape as
 * KEY_MAP); every contentPolicy publish then dual-writes them. Empty it again
 * after the purge. See patterns/modules/content-policy.md (migration).
 *
 * Example:
 *   contentPolicy: { app: { android: '<old_key_android>', ios: '<old_key_ios>' } }
 *
 * @type {Record<string, Record<string, Record<string, string>>>}
 */
const LEGACY_KEY_MAP = {};

/**
 * @param {Record<string, Record<string, Record<string, string>>>} map
 * @returns {string[]}
 */
function flattenKeys(map) {
  return Object.values(map).flatMap((byFlavor) =>
    Object.values(byFlavor).flatMap((byPlatform) => Object.values(byPlatform)),
  );
}

/** All managed RC parameter names. */
export const ALL_KEYS = flattenKeys(KEY_MAP);

/** Legacy RC parameter names kept in sync until purged. */
export const LEGACY_KEYS = flattenKeys(LEGACY_KEY_MAP);

/**
 * @param {'contentPolicy' | 'storeUpdater'} feature
 * @param {string} flavor
 * @param {'android' | 'ios' | 'both'} platform
 * @returns {string[]}
 */
export function resolveKeys(feature, flavor, platform) {
  assertEnum(feature, FEATURES, 'feature');
  assertEnum(flavor, FLAVORS, 'flavor');
  assertEnum(platform, PLATFORMS, 'platform');

  const byFlavor = KEY_MAP[feature][flavor];
  if (!byFlavor) {
    throw new Error(`No KEY_MAP entry for feature=${feature} flavor=${flavor}`);
  }
  return pickPlatform(byFlavor, platform);
}

/**
 * @param {'contentPolicy' | 'storeUpdater'} feature
 * @param {string} flavor
 * @param {'android' | 'ios' | 'both'} platform
 * @returns {string[]} empty when the feature has no legacy keys
 */
export function resolveLegacyKeys(feature, flavor, platform) {
  assertEnum(feature, FEATURES, 'feature');
  assertEnum(flavor, FLAVORS, 'flavor');
  assertEnum(platform, PLATFORMS, 'platform');

  const byFlavor = LEGACY_KEY_MAP[feature]?.[flavor];
  if (!byFlavor) return [];
  return pickPlatform(byFlavor, platform);
}

/**
 * @param {Record<string, string>} byPlatform
 * @param {'android' | 'ios' | 'both'} platform
 * @returns {string[]}
 */
function pickPlatform(byPlatform, platform) {
  if (platform === 'both') {
    return [byPlatform.android, byPlatform.ios];
  }
  return [byPlatform[platform]];
}

/**
 * @param {string} value
 * @param {string[]} allowed
 * @param {string} label
 */
function assertEnum(value, allowed, label) {
  if (!allowed.includes(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
}
