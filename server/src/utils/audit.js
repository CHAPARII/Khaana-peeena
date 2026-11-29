import db from '../database/db.js';
export function audit(actor, action, entityType, entityId, details = '') {
  db.prepare('INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?)')
    .run(actor?.id || null, action, entityType, String(entityId || ''), details);
}
