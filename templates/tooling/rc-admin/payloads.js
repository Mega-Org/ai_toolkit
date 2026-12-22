// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Magdy Ebrahim
import { readPubspecVersion } from './pubspec-version.js';
import { assertTargetVersion } from './version-validate.js';

/**
 * @typedef {{ is_enabled: boolean, target_version: string }} ContentPolicyPayload
 * @typedef {{ is_enabled: boolean, review_version: string }} LegacyContentPolicyPayload
 * @typedef {{ is_enabled: boolean, min_version: string, force_update: boolean }} UpdatePayload
 */

/**
 * Accepts `review_version` as a fallback so older clients can still push.
 *
 * @param {unknown} payload
 * @returns {ContentPolicyPayload}
 */
export function validateContentPolicyPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Content policy payload must be an object');
  }
  const { is_enabled, target_version, review_version } =
    /** @type {Record<string, unknown>} */ (payload);
  if (typeof is_enabled !== 'boolean') {
    throw new Error('is_enabled must be a boolean');
  }
  const version = target_version ?? review_version;
  if (typeof version !== 'string' || !version.trim()) {
    throw new Error('target_version must be a non-empty string');
  }
  return { is_enabled, target_version: assertTargetVersion(version) };
}

/**
 * Shape read by builds that predate the rename (legacy RC keys).
 *
 * @param {ContentPolicyPayload} payload
 * @returns {LegacyContentPolicyPayload}
 */
export function toLegacyPayload(payload) {
  return {
    is_enabled: payload.is_enabled,
    review_version: payload.target_version,
  };
}

/**
 * @param {unknown} payload
 * @returns {UpdatePayload}
 */
export function validateUpdatePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Update payload must be an object');
  }
  const { is_enabled, min_version, force_update } =
    /** @type {Record<string, unknown>} */ (payload);
  if (typeof is_enabled !== 'boolean') {
    throw new Error('is_enabled must be a boolean');
  }
  if (typeof min_version !== 'string' || !min_version.trim()) {
    throw new Error('min_version must be a non-empty string');
  }
  if (typeof force_update !== 'boolean') {
    throw new Error('force_update must be a boolean');
  }
  return {
    is_enabled,
    min_version: min_version.trim(),
    force_update,
  };
}

/**
 * @param {string} [version]
 * @returns {ContentPolicyPayload}
 */
export function buildPolicyOnPreset(version) {
  return {
    is_enabled: true,
    target_version: assertTargetVersion(version ?? readPubspecVersion()),
  };
}

/** @returns {ContentPolicyPayload} */
export function buildPolicyOffPreset() {
  return {
    is_enabled: false,
    target_version: '0.0.0',
  };
}

/**
 * @param {string} [version]
 * @param {boolean} [forceUpdate]
 * @returns {UpdatePayload}
 */
export function buildUpdateOnPreset(version, forceUpdate = false) {
  return {
    is_enabled: true,
    min_version: version ?? readPubspecVersion(),
    force_update: forceUpdate ?? false,
  };
}

/** @returns {UpdatePayload} */
export function buildUpdateOffPreset() {
  return {
    is_enabled: false,
    min_version: '0.0.0',
    force_update: false,
  };
}
