// The relationship key, in its own module so src/data.ts (which src/lib/db.ts
// imports) can use it too. Re-exported from src/lib/db.ts.

/**
 * The one key for a principal–supplier relationship: `supplier_relations.id`,
 * and what every chat query is scoped by (requirement 1).
 *
 * Deterministic, so a conversation is idempotent the same way `onb-<supplierId>`
 * makes a submission idempotent, and chat can start before the relation row
 * exists (chat_messages.relationship_id is not a foreign key). A principal can only ever
 * compute the id of a relationship it is itself part of, so it cannot name — let
 * alone read — another principal's conversation.
 *
 * The prospect→supplier transition is deliberately invisible here: the id is
 * built from the two parties, not from the relationship's status, so a prospect
 * who is accepted keeps the same conversation.
 *
 * Colons, not underscores: both halves are ids that already contain underscores
 * (`principal_urban_habitat`, `supplier_martin_weber`), so an underscore-joined
 * key cannot be taken apart again — which anything server-side needs to do.
 */
export const relationshipId = (principalId: string, supplierId: string) =>
  `rel:${principalId}:${supplierId}`;

/** The two parties back out of a relationship id. */
export const parseRelationshipId = (relationship: string) => {
  const [, principalId, supplierId] = relationship.split(":");
  return { principalId, supplierId };
};
