/**
 * Version configuration for the application
 * Displays version from package.json
 * - Production: v0.1.0
 * - Non-prod: env_v0.1.0 (e.g., develop_v0.1.0, preview_v0.1.0)
 */

// Get version from package.json
const getPackageVersion = (): string => {
  try {
    // In build time, this will be replaced with actual version
    return process.env.NEXT_PUBLIC_APP_VERSION || '0.1.0';
  } catch {
    return '0.1.0';
  }
};

const packageVersion = getPackageVersion();

// Environment detection
export const IS_PRODUCTION = process.env.NEXT_PUBLIC_VERCEL_ENV === 'production' || 
                             process.env.VERCEL_ENV === 'production';

// Get environment name
const getEnvironmentName = (): string => {
  // Check for Vercel environment
  const vercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.VERCEL_ENV;
  
  if (vercelEnv) {
    return vercelEnv;
  }
  
  // Check for git branch or default to 'develop'
  const gitBranch = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_REF || 
                    process.env.VERCEL_GIT_COMMIT_REF ||
                    process.env.NODE_ENV;
  
  if (gitBranch && gitBranch !== 'production') {
    return gitBranch;
  }
  
  return 'develop';
};

// Display version based on environment
export const getDisplayVersion = (): string => {
  const version = `v${packageVersion}`;
  const env = getEnvironmentName();
  
  if (IS_PRODUCTION) {
    return version;
  }
  
  return `${env}_${version}`;
};

// Get version info object
export const getVersionInfo = () => {
  const env = getEnvironmentName();
  
  return {
    version: packageVersion,
    displayVersion: getDisplayVersion(),
    environment: env,
    isProduction: IS_PRODUCTION,
    isBeta: env === 'preview',
  };
};
