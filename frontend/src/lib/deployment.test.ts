import { describe, expect, it } from 'vitest';
import { deploymentEnvironment } from './deployment';

/** The failure that matters is the staging banner appearing on production. */
describe('deploymentEnvironment', () => {
  it('is production only for the production branch', () => {
    expect(deploymentEnvironment('production')).toBe('production');
  });

  it('files every other branch as staging', () => {
    expect(deploymentEnvironment('main')).toBe('staging');
    expect(deploymentEnvironment('production-fix')).toBe('staging');
  });

  it('files a laptop, where there is no branch, as local', () => {
    expect(deploymentEnvironment(undefined)).toBe('local');
    expect(deploymentEnvironment('')).toBe('local');
  });
});
