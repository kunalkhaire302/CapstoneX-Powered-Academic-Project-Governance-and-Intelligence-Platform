const { AuditLog, User } = require('../models');
const logger = require('./logger');

const SENSITIVE_KEY_PATTERN = /(password|token|secret|apikey|api_key|authorization|credential|cookie|private_key)/i;

function sanitizeAuditMetadata(value, depth = 0) {
  if (depth > 4 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.slice(0, 50).map(item => sanitizeAuditMetadata(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = sanitizeAuditMetadata(val, depth + 1);
      }
    }
    return out;
  }
  if (typeof value === 'string') return value.slice(0, 1000);
  return value;
}

function inferCategoryAndOutcome(action = '', explicitOutcome = null, explicitCategory = null) {
  const lower = String(action).toLowerCase();
  const outcome = explicitOutcome || (
    /(denied|forbidden|unauthorized|blocked)/.test(lower) ? 'denied'
      : /(failed|error|crash|timeout)/.test(lower) ? 'failed'
        : /(approved|rejected|revision_requested|archived|locked)/.test(lower) ? 'decision'
          : 'success'
  );
  const category = explicitCategory || (
    /(auth\.|login|logout|password|session|invite|enroll|token)/.test(lower) ? 'security_auth'
      : /(topic\.|evaluation\.|grade|logbook\.feedback|team_formation\.finalized|risk_intervention)/.test(lower) ? 'business_decision'
        : outcome === 'failed' ? 'operation_error'
          : outcome === 'denied' ? 'security_auth'
            : /^(system|worker|scheduler)\./.test(lower) ? 'system_event'
              : 'admin_action'
  );
  return { category, outcome };
}

/**
 * Create an append-only audit log entry with sensitive-field redaction and institution scoping.
 */
const createAuditLog = async ({
  userId,
  institutionId = null,
  action,
  entityType,
  entityId,
  metadata = {},
  ipAddress,
  requestId = null,
  outcome = null,
  category = null,
  transaction,
}) => {
  try {
    let resolvedInstitutionId = institutionId;
    if (!resolvedInstitutionId && userId) {
      const actor = await User.findByPk(userId, { attributes: ['institution_id'], transaction }).catch(() => null);
      resolvedInstitutionId = actor?.institution_id || null;
    }
    const inferred = inferCategoryAndOutcome(action, outcome, category);

    await AuditLog.create({
      user_id: userId || null,
      institution_id: resolvedInstitutionId,
      action,
      entity_type: entityType,
      entity_id: entityId || null,
      metadata_json: sanitizeAuditMetadata(metadata || {}),
      ip_address: ipAddress || null,
      request_id: requestId || null,
      outcome: inferred.outcome,
      category: inferred.category,
    }, { transaction });
  } catch (error) {
    if (transaction) throw error;
    logger.error('Failed to create audit log:', error.message);
  }
};

module.exports = { createAuditLog, sanitizeAuditMetadata, inferCategoryAndOutcome };
