export function validateEnvironment(): void {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const errors: string[] = [];

  if (nodeEnv === 'production') {
    const required = [
      'JWT_ACCESS_SECRET',
      'JWT_REFRESH_SECRET',
      'CSRF_SECRET',
      'DB_HOST',
      'DB_USER',
      'DB_NAME',
      'REDIS_HOST',
    ];
    for (const key of required) {
      const val = (process.env[key] || '').trim();
      if (!val || val.startsWith('change-me')) {
        errors.push(`Missing or insecure production environment variable: ${key}`);
      }
    }
  }

  if (errors.length > 0) {
    throw new Error(`Environment validation failed:\n- ${errors.join('\n- ')}`);
  }
}
