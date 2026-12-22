/**
 * Shared legacy-parity duplicate threshold evaluator.
 * Matches PHP dfDuplicateValidateInput() (includes/functions.php:6305-6309):
 *   $limit = max(1, (int)($rule['limit'] ?? 1));
 *   $current = $existing + $inFile;
 *   $blocked = ($current >= $limit);
 *
 * Meaning of accepted_duplicates:
 * - 0 or 1 => effectiveLimit = 1 (1 total occurrence allowed; 2nd is blocked)
 * - 2      => effectiveLimit = 2 (2 total occurrences allowed; 3rd is blocked)
 * - 3      => effectiveLimit = 3 (3 total occurrences allowed; 4th is blocked)
 */
export function evaluateDuplicateLimit(
  existingCount: number,
  inBatchCount: number,
  acceptedDuplicates?: number | null,
): {
  effectiveLimit: number;
  currentCount: number;
  blocked: boolean;
} {
  const raw = Number(acceptedDuplicates ?? 1);
  const effectiveLimit = Number.isFinite(raw) ? Math.max(1, Math.floor(raw)) : 1;
  const currentCount = Math.max(0, existingCount) + Math.max(0, inBatchCount);
  return {
    effectiveLimit,
    currentCount,
    blocked: currentCount >= effectiveLimit,
  };
}
