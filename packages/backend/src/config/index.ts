import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  database: {
    url: process.env.DATABASE_URL || 'postgresql://repoweaver:repoweaver@localhost:5432/repoweaver',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    name: process.env.DB_NAME || 'repoweaver',
    user: process.env.DB_USER || 'repoweaver',
    password: process.env.DB_PASSWORD || 'repoweaver',
  },
  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  git: {
    cloneDir: process.env.GIT_CLONE_DIR || '/tmp/repoweaver/clones',
    lfsEnabled: process.env.GIT_LFS_ENABLED === 'true',
  },
  storage: {
    provider: process.env.STORAGE_PROVIDER || 'local',
    localDir: process.env.STORAGE_LOCAL_DIR || '/tmp/repoweaver/storage',
    s3: {
      bucket: process.env.S3_BUCKET || '',
      region: process.env.S3_REGION || '',
      accessKey: process.env.S3_ACCESS_KEY || '',
      secretKey: process.env.S3_SECRET_KEY || '',
    },
  },
  logging: {
    level: process.env.LOG_LEVEL || 'debug',
  },
};
