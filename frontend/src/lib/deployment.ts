/**
 * Which deployment this build is for, decided by the branch Render built.
 *
 * Not a variable someone types: staging and production build the same code, and
 * a value set wrongly by hand would put the staging banner on the live site.
 * The API decides the same way (`backend/src/lib/error-reporting.ts`).
 */

/** Replaced at build time by `vite.config.ts`. Empty anywhere but on Render. */
declare const __GIT_BRANCH__: string;

export type DeploymentEnvironment = 'production' | 'staging' | 'local';

export function deploymentEnvironment(branch: string | undefined): DeploymentEnvironment {
  if (!branch) return 'local';
  return branch === 'production' ? 'production' : 'staging';
}

export const DEPLOYMENT = deploymentEnvironment(
  typeof __GIT_BRANCH__ === 'string' ? __GIT_BRANCH__ : undefined,
);

/** The live site, for the staging banner's link. Set on staging in `render.yaml`. */
export const PRODUCTION_ORIGIN: string | undefined =
  import.meta.env.VITE_PRODUCTION_ORIGIN || undefined;
