/**
 * Turns arbitrary user text into a URL-safe slug.
 * Returns an empty string when the input has no usable characters, so callers
 * must supply their own fallback.
 */
export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/**
 * Appends -2, -3, ... until the slug is not in `taken`.
 * Callers pass the set of slugs already used within the relevant scope
 * (globally for workspaces, per-workspace for projects).
 */
export function uniqueSlug(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) {
    return base;
  }

  let suffix = 2;
  while (taken.has(`${base}-${suffix}`)) {
    suffix += 1;
  }

  return `${base}-${suffix}`;
}
