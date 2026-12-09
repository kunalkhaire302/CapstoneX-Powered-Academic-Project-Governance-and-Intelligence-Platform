if (process.env.CAPSTONEX_SANDBOX !== '1') require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { requestTrace, metrics } = require('./middleware/telemetry');
const cookieParser = require('cookie-parser');
const compression = require('compression');
const { sequelize } = require('./models');
const logger = require('./utils/logger');
const errorHandler = require('./middleware/errorHandler');
const rateLimiter = require('./middleware/rateLimiter');

// Route imports
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const groupRoutes = require('./routes/groupRoutes');
const topicRoutes = require('./routes/topicRoutes');
const logbookRoutes = require('./routes/logbookRoutes');
const evaluationRoutes = require('./routes/evaluationRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const auditLogRoutes = require('./routes/auditLogRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const exportRoutes = require('./routes/exportRoutes');
const aiRoutes = require('./routes/aiRoutes');
const recommendationRoutes = require('./routes/recommendationRoutes');
const agentTeamRoutes = require('./routes/agentTeamRoutes');

const app = express();
if(process.env.CAPSTONEX_SANDBOX==='1'){
  app.use((req,res,next)=>process.env.DEMO_PROXY_KEY && req.get('x-demo-proxy')===process.env.DEMO_PROXY_KEY ? next() : res.sendStatus(403));
}
const PORT = process.env.PORT || 5000;
// Set the exact trusted proxy hop count in hosted environments.
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS || 0));

// ──────────────────────────────────────────
// Environment Strictness
// ──────────────────────────────────────────
const requiredSecrets = ['JWT_SECRET', 'JWT_REFRESH_SECRET'];
const missingSecrets = requiredSecrets.filter(s => !process.env[s] || process.env[s] === 'fallback_secret');
const hasDatabaseConfig = Boolean(
  process.env.DATABASE_URL ||
  (process.env.DB_HOST && process.env.DB_NAME && process.env.DB_USER && process.env.DB_PASS)
);
if (!hasDatabaseConfig) missingSecrets.push('DATABASE_URL or DB_HOST/DB_NAME/DB_USER/DB_PASS');
if (missingSecrets.length > 0) {
  logger.error(`FATAL ERROR: Missing or insecure secrets: ${missingSecrets.join(', ')}`);
  process.exit(1);
}

// ──────────────────────────────────────────
// Security, Parsing, and Performance Middleware
// ──────────────────────────────────────────
app.use(requestTrace);
app.get('/metrics',metrics);
app.use('/api', (req, res, next) => { res.set({ 'X-Request-Id': req.id, 'Cache-Control': 'private, no-store' }); next(); });
app.use(helmet());
app.use(compression());
const allowedOrigins = new Set([
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://capstonex.me',
  'https://www.capstonex.me',
  process.env.FRONTEND_URL,
].filter(Boolean));

const isCapstoneXVercelDeployment = (origin) => /^https:\/\/capstone-x-ai-powered-academic-project-governance(?:-[a-z0-9]+)?\.vercel\.app$/.test(origin);

app.use(cors({
  origin(origin, callback) {
    // Requests without an Origin header are server-to-server health checks.
    if (!origin || allowedOrigins.has(origin) || isCapstoneXVercelDeployment(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origin is not allowed by CORS.'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
// ──────────────────────────────────────────
// Rate Limiting
// ──────────────────────────────────────────
app.use('/api/auth', rateLimiter.authLimiter);
app.use('/api', rateLimiter.generalLimiter);

// ──────────────────────────────────────────
// Health Check
// ──────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy', service: 'capstonex-backend', timestamp: new Date().toISOString() });
});

app.get('/api/ready', async (_req, res) => {
  try {
    await sequelize.authenticate();
    res.json({ status: 'ready', service: 'capstonex-backend', revision: process.env.RENDER_GIT_COMMIT || null });
  } catch {
    res.status(503).json({ status: 'unavailable', service: 'capstonex-backend' });
  }
});

// ──────────────────────────────────────────
// API Routes
// ──────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/assessment', require('./routes/assessmentRoutes'));
app.use('/api/academic', require('./routes/academicRoutes'));
app.use('/api/meetings', require('./routes/meetingRoutes'));
app.use('/api/topics', topicRoutes);
app.use('/api/logbooks', logbookRoutes);
app.use('/api/evaluations', evaluationRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/audit-logs', auditLogRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/export', exportRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/agent-team', agentTeamRoutes);
app.use('/api', recommendationRoutes);

// ──────────────────────────────────────────
// 404 Handler
// ──────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found', path: req.originalUrl });
});

// ──────────────────────────────────────────
// Global Error Handler
// ──────────────────────────────────────────
app.use(errorHandler);

// ──────────────────────────────────────────
// Start Server
// ──────────────────────────────────────────
const startServer = async () => {
  try {
    await sequelize.authenticate();
    logger.info('✅ PostgreSQL connected successfully');
    // Explicit opt-in only. Production and normal development use migrations.
    if (process.env.NODE_ENV === 'production' && process.env.DB_SYNC === 'true') {
      throw new Error('DB_SYNC must never be enabled in production. Run reviewed migrations instead.');
    }
    if (process.env.DB_SYNC === 'true') {
      await sequelize.sync();
      logger.warn('⚠️  DB_SYNC is enabled; use migrations for persistent environments');
    }
    const { resumePendingRuns } = require('./services/agentTeamService');
    if (process.env.AGENT_WORKER_MODE !== 'external') {
      await resumePendingRuns();
      require('./services/topicAnalysis').startTopicWorker();
    }
  } catch (error) {
    logger.error(`PostgreSQL connection failed: ${error.message}`);
    if (process.env.NODE_ENV === 'production') throw error;
    logger.warn('Running in degraded mode because NODE_ENV is not production');
  }

  if (process.env.NODE_ENV !== 'test') {
    app.listen(PORT, () => {
      logger.info(`🚀 CapstoneX Backend running on port ${PORT}`);
    });
  }
};

if (process.env.NODE_ENV !== 'test' && process.env.CAPSTONEX_SANDBOX !== '1') {
  startServer();
}

module.exports = app;
