/**
 * Where the NestJS API lives, for the /api/* rewrite and for server-side fetches.
 *
 * - Local and production: API_ORIGIN.
 * - Vercel preview: each pull request has its own API preview, so build the branch URL from
 *   API_PREVIEW_ORIGIN_TEMPLATE, e.g. "https://cc-api-git-{branch}-yourteam.vercel.app".
 *   Vercel slugs the branch by lower-casing it and replacing other characters with "-".
 *   (Very long branch names get a hashed URL Vercel does not expose: keep branch names short.)
 */
export function resolveApiOrigin(env: NodeJS.ProcessEnv = process.env): string {
  const template = env.API_PREVIEW_ORIGIN_TEMPLATE;
  const branch = env.VERCEL_GIT_COMMIT_REF;
  if (env.VERCEL_ENV === "preview" && template && branch) {
    const slug = branch.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return template.replace("{branch}", slug).replace(/\/$/, "");
  }
  return (env.API_ORIGIN ?? "http://localhost:4000").replace(/\/$/, "");
}
