/** Soft-delete filter for Prisma `where` clauses. */
export const notDeleted = { deletedAt: null } as const;

/** Soft-delete timestamp payload for Prisma `update` / `updateMany`. */
export function softDeleteData(at: Date = new Date()) {
  return { deletedAt: at };
}
