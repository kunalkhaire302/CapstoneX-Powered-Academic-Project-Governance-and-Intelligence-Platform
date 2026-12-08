const { sequelize, Sequelize } = require('../config/database');
const { DataTypes } = Sequelize;

// ──────────────────────────────────────────
// Model Definitions
// ──────────────────────────────────────────

const Institution = sequelize.define('institutions', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING(255), allowNull: false },
  domain: { type: DataTypes.STRING(255), unique: true },
  settings_json: { type: DataTypes.JSONB, defaultValue: {} },
});

const User = sequelize.define('users', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING(255), allowNull: false },
  email: { type: DataTypes.STRING(255), allowNull: false, unique: true, validate: { isEmail: true } },
  password_hash: { type: DataTypes.STRING(255) },
  role: {
    type: DataTypes.ENUM('student', 'mentor', 'admin'),
    allowNull: false,
    defaultValue: 'student',
  },
  institution_id: { type: DataTypes.UUID, references: { model: 'institutions', key: 'id' } },
  sap_id: { type: DataTypes.STRING(100), unique: true, sparse: true },
  roll_no: { type: DataTypes.STRING(100) },
  branch: { type: DataTypes.STRING(255) },
  avatar_url: { type: DataTypes.STRING(500) },
  bio: { type: DataTypes.TEXT },
  firebase_uid: { type: DataTypes.STRING(255), unique: true },
  department: { type: DataTypes.STRING(255) },
  skills: { type: DataTypes.JSONB, defaultValue: [] },
  interests: { type: DataTypes.JSONB, defaultValue: [] },
  is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
  mentor_capacity: { type: DataTypes.INTEGER },
  sessions_revoked_at: { type: DataTypes.DATE },
  session_version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  last_login_at: { type: DataTypes.DATE },
});

const Group = sequelize.define('groups', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING(255), allowNull: false },
  institution_id: { type: DataTypes.UUID, references: { model: 'institutions', key: 'id' } },
  cohort_id: { type: DataTypes.UUID },
  join_code: { type: DataTypes.STRING(10), unique: true },
  topic_id: { type: DataTypes.UUID },
  mentor_id: { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
  department: { type: DataTypes.STRING(255) },
  batch_year: { type: DataTypes.INTEGER },
  status: {
    type: DataTypes.STRING(50),
    defaultValue: 'forming',
  },
  max_members: { type: DataTypes.INTEGER, defaultValue: 4 },
  min_members: { type: DataTypes.INTEGER, allowNull:false, defaultValue:2 },
});

const GroupMember = sequelize.define('group_members', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  group_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'groups', key: 'id' } },
  student_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'users', key: 'id' } },
  role_in_group: {
    type: DataTypes.ENUM('leader', 'member'),
    defaultValue: 'member',
  },
  status: {
    type: DataTypes.STRING(50),
    defaultValue: 'pending',
  }
});

const Topic = sequelize.define('topics', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  group_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'groups', key: 'id' } },
  title: { type: DataTypes.STRING(500), allowNull: false },
  abstract: { type: DataTypes.TEXT },
  domain_tags: { type: DataTypes.JSONB, defaultValue: [] },
  technology_tags: { type: DataTypes.JSONB, defaultValue: [] },
  file_url: { type: DataTypes.STRING(500) },
  analysis_state: { type: DataTypes.STRING(20) },
  analysis_attempt: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  analysis_due: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  analysis_claim: { type: DataTypes.UUID },
  analysis_evidence: { type: DataTypes.JSONB },
  ai_scores: { type: DataTypes.JSONB, defaultValue: {} },
  ai_suggestions: { type: DataTypes.JSONB, defaultValue: {} },
  status: {
    type: DataTypes.STRING(50),
    defaultValue: 'pending',
  },
  rejection_reason: { type: DataTypes.TEXT },
  submitted_at: { type: DataTypes.DATE },
  approved_at: { type: DataTypes.DATE },
  approved_by: { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
});

const Logbook = sequelize.define('logbooks', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  group_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'groups', key: 'id' } },
  student_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'users', key: 'id' } },
  week_number: { type: DataTypes.INTEGER, allowNull: false },
  title: { type: DataTypes.STRING(500) },
  content: { type: DataTypes.TEXT, allowNull: false },
  file_url: { type: DataTypes.STRING(500) },
  status: {
    type: DataTypes.STRING(50),
    defaultValue: 'on_time',
  },
  submitted_at: { type: DataTypes.DATE },
});

const LogbookFeedback = sequelize.define('logbook_feedback', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  logbook_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'logbooks', key: 'id' } },
  mentor_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'users', key: 'id' } },
  comment: { type: DataTypes.TEXT, allowNull: false },
  status: {
    type: DataTypes.ENUM('approved', 'rejected', 'revision_requested'),
    allowNull: false,
  },
});

const Evaluation = sequelize.define('evaluations', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  group_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'groups', key: 'id' } },
  mentor_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'users', key: 'id' } },
  student_id: { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
  type: {
    type: DataTypes.ENUM('mid_term', 'final', 'viva', 'presentation', 'report'),
    allowNull: false,
  },
  published_at: { type: DataTypes.DATE },
  published_by: { type: DataTypes.UUID },
  rubric_id: { type: DataTypes.UUID },
  rubric_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  total_score: { type: DataTypes.FLOAT },
  max_score: { type: DataTypes.FLOAT, defaultValue: 100 },
  ai_feedback: { type: DataTypes.TEXT },
  submitted_at: { type: DataTypes.DATE },
});

const Notification = sequelize.define('notifications', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  user_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'users', key: 'id' } },
  type: {
    type: DataTypes.ENUM('submission', 'feedback', 'approval', 'alert', 'system'),
    allowNull: false,
  },
  title: { type: DataTypes.STRING(500), allowNull: false },
  body: { type: DataTypes.TEXT },
  read: { type: DataTypes.BOOLEAN, defaultValue: false },
  link: { type: DataTypes.STRING(500) },
  metadata_json: { type: DataTypes.JSONB, defaultValue: {} },
});

const AuditLog = sequelize.define('audit_logs', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  user_id: { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
  institution_id: { type: DataTypes.UUID, references: { model: 'institutions', key: 'id' } },
  action: { type: DataTypes.STRING(100), allowNull: false },
  entity_type: { type: DataTypes.STRING(100) },
  entity_id: { type: DataTypes.UUID },
  outcome: { type: DataTypes.STRING(30), defaultValue: 'success' },
  category: { type: DataTypes.STRING(40), defaultValue: 'admin_action' },
  request_id: { type: DataTypes.STRING(100) },
  metadata_json: { type: DataTypes.JSONB, defaultValue: {} },
  ip_address: { type: DataTypes.STRING(45) },
});

const AiReport = sequelize.define('ai_reports', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  group_id: { type: DataTypes.UUID, references: { model: 'groups', key: 'id' } },
  student_id: { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
  model_name: { type: DataTypes.STRING(100), allowNull: false },
  model_version: { type: DataTypes.STRING(50) },
  report_type: {
    type: DataTypes.ENUM('recommendation', 'risk_prediction', 'feedback', 'team_formation'),
    allowNull: false,
  },
  result_json: { type: DataTypes.JSONB, allowNull: false },
  confidence: { type: DataTypes.FLOAT },
});

const RiskScore = sequelize.define('risk_scores', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  group_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'groups', key: 'id' } },
  score: { type: DataTypes.FLOAT, allowNull: false },
  label: {
    type: DataTypes.ENUM('low', 'medium', 'high'),
    allowNull: false,
  },
  assessment_method: { type: DataTypes.STRING(40), defaultValue: 'deterministic_indicators' },
  score_semantics: { type: DataTypes.STRING(80), defaultValue: 'adverse_outcome_probability' },
  model_version: { type: DataTypes.STRING(60) },
  context_version: { type: DataTypes.STRING(64) },
  summary: { type: DataTypes.TEXT },
  contributing_factors_json: { type: DataTypes.JSONB, defaultValue: [] },
  missing_information_json: { type: DataTypes.JSONB, defaultValue: [] },
  features_json: { type: DataTypes.JSONB, defaultValue: {} },
  predicted_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
});

const Meeting = sequelize.define('meetings', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  group_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'groups', key: 'id' } },
  mentor_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'users', key: 'id' } },
  title: { type: DataTypes.STRING(255), allowNull: false },
  description: { type: DataTypes.TEXT },
  scheduled_at: { type: DataTypes.DATE, allowNull: false },
  duration_minutes: { type: DataTypes.INTEGER, defaultValue: 30 },
  meeting_link: { type: DataTypes.STRING(500) },
  status: {
    type: DataTypes.ENUM('scheduled', 'completed', 'cancelled'),
    defaultValue: 'scheduled',
  },
});

const PasswordResetToken = sequelize.define('password_reset_tokens', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  user_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'users', key: 'id' } },
  token_hash: { type: DataTypes.STRING(255), allowNull: false },
  expires_at: { type: DataTypes.DATE, allowNull: false },
  used: { type: DataTypes.BOOLEAN, defaultValue: false },
});

// ──────────────────────────────────────────
// Problem Statement Recommendation Models
// ──────────────────────────────────────────

const ProblemStatement = sequelize.define('problem_statements', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  group_id: { type: DataTypes.UUID, references: { model: 'groups', key: 'id' } },
  student_id: { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
  title: { type: DataTypes.STRING(500), allowNull: false },
  problem_statement: { type: DataTypes.TEXT, allowNull: false },
  description: { type: DataTypes.TEXT },
  domain: { type: DataTypes.STRING(255) },
  department: { type: DataTypes.STRING(255) },
  skills: { type: DataTypes.JSONB, defaultValue: [] },
  tech_stack: { type: DataTypes.JSONB, defaultValue: [] },
  team_members: { type: DataTypes.JSONB, defaultValue: [] },
  hackathon_theme: { type: DataTypes.STRING(255) },
  expected_users: { type: DataTypes.STRING(500) },
  target_audience: { type: DataTypes.STRING(500) },
  expected_impact: { type: DataTypes.TEXT },
  duration: { type: DataTypes.STRING(100) },
  status: {
    type: DataTypes.ENUM('draft', 'analyzed', 'improved', 'submitted'),
    defaultValue: 'draft',
  },
  embedding_vector_id: { type: DataTypes.STRING(100) },
});

const Recommendation = sequelize.define('recommendations', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  problem_statement_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'problem_statements', key: 'id' } },
  student_id: { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
  scores_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  similar_projects_json: { type: DataTypes.JSONB, defaultValue: [] },
  ai_suggestions_json: { type: DataTypes.JSONB, defaultValue: {} },
  sdg_alignment: { type: DataTypes.JSONB, defaultValue: [] },
  keywords: { type: DataTypes.JSONB, defaultValue: [] },
  domain_analysis_json: { type: DataTypes.JSONB, defaultValue: {} },
  warnings_json: { type: DataTypes.JSONB, defaultValue: [] },
  version: { type: DataTypes.INTEGER, defaultValue: 1 },
  model_version: { type: DataTypes.STRING(50), defaultValue: '2.0-hybrid-embedding' },
});

const PreviousProject = sequelize.define('previous_projects', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  title: { type: DataTypes.STRING(500), allowNull: false },
  description: { type: DataTypes.TEXT },
  domain: { type: DataTypes.STRING(255) },
  tech_stack: { type: DataTypes.JSONB, defaultValue: [] },
  hackathon_name: { type: DataTypes.STRING(255) },
  year: { type: DataTypes.INTEGER },
  outcome: { type: DataTypes.STRING(100) },
  embedding_id: { type: DataTypes.STRING(100) },
});

const RecommendationHistory = sequelize.define('recommendation_history', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  recommendation_id: { type: DataTypes.UUID, references: { model: 'recommendations', key: 'id' } },
  problem_statement_id: { type: DataTypes.UUID, references: { model: 'problem_statements', key: 'id' } },
  student_id: { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
  action: {
    type: DataTypes.ENUM('analyzed', 'improved', 'rescored', 'submitted'),
    allowNull: false,
  },
  scores_snapshot: { type: DataTypes.JSONB, defaultValue: {} },
  payload_snapshot: { type: DataTypes.JSONB, defaultValue: {} },
});

// ──────────────────────────────────────────
// Associations
// ──────────────────────────────────────────

// Institution ↔ Users
Institution.hasMany(User, { foreignKey: 'institution_id', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
User.belongsTo(Institution, { foreignKey: 'institution_id' });

// User ↔ PasswordResetToken
User.hasMany(PasswordResetToken, { foreignKey: 'user_id', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
PasswordResetToken.belongsTo(User, { foreignKey: 'user_id' });

// Group ↔ Users (mentor, coordinator)
User.hasMany(Group, { foreignKey: 'mentor_id', as: 'mentored_groups', onDelete: 'SET NULL', onUpdate: 'CASCADE' });
User.hasMany(Group, { foreignKey: 'coordinator_id', as: 'coordinated_groups', onDelete: 'SET NULL', onUpdate: 'CASCADE' });
Group.belongsTo(User, { foreignKey: 'mentor_id', as: 'mentor' });
Group.belongsTo(User, { foreignKey: 'coordinator_id', as: 'coordinator' });

// Group ↔ GroupMembers ↔ Users (many-to-many through group_members)
Group.hasMany(GroupMember, { foreignKey: 'group_id', as: 'members', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
GroupMember.belongsTo(Group, { foreignKey: 'group_id' });
User.hasMany(GroupMember, { foreignKey: 'student_id', as: 'group_memberships', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
GroupMember.belongsTo(User, { foreignKey: 'student_id', as: 'student' });

// Group ↔ Topic (one-to-many through group_id)
Group.hasMany(Topic, { foreignKey: 'group_id', as: 'topics', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
Topic.belongsTo(Group, { foreignKey: 'group_id' });
User.hasMany(Topic, { foreignKey: 'approved_by', as: 'approved_topics', onDelete: 'SET NULL', onUpdate: 'CASCADE' });

// Logbook associations
Group.hasMany(Logbook, { foreignKey: 'group_id', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
Logbook.belongsTo(Group, { foreignKey: 'group_id' });
User.hasMany(Logbook, { foreignKey: 'student_id', as: 'logbooks', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
Logbook.belongsTo(User, { foreignKey: 'student_id', as: 'student' });

// Logbook ↔ LogbookFeedback
Logbook.hasMany(LogbookFeedback, { foreignKey: 'logbook_id', as: 'feedback', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
LogbookFeedback.belongsTo(Logbook, { foreignKey: 'logbook_id' });
User.hasMany(LogbookFeedback, { foreignKey: 'mentor_id', as: 'given_feedback', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
LogbookFeedback.belongsTo(User, { foreignKey: 'mentor_id', as: 'mentor' });

// Evaluation associations
Group.hasMany(Evaluation, { foreignKey: 'group_id', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
Evaluation.belongsTo(Group, { foreignKey: 'group_id' });
User.hasMany(Evaluation, { foreignKey: 'mentor_id', as: 'given_evaluations', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
Evaluation.belongsTo(User, { foreignKey: 'mentor_id', as: 'evaluator' });
User.hasMany(Evaluation, { foreignKey: 'student_id', as: 'received_evaluations', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
Evaluation.belongsTo(User, { foreignKey: 'student_id', as: 'evaluated_student' });

// Notification associations
User.hasMany(Notification, { foreignKey: 'user_id', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
Notification.belongsTo(User, { foreignKey: 'user_id' });

// AuditLog associations
User.hasMany(AuditLog, { foreignKey: 'user_id', onDelete: 'SET NULL', onUpdate: 'CASCADE' });
AuditLog.belongsTo(User, { foreignKey: 'user_id' });

// AI Report associations
Group.hasMany(AiReport, { foreignKey: 'group_id', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
AiReport.belongsTo(Group, { foreignKey: 'group_id' });
User.hasMany(AiReport, { foreignKey: 'student_id', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
AiReport.belongsTo(User, { foreignKey: 'student_id' });

// Risk Score associations
Group.hasMany(RiskScore, { foreignKey: 'group_id', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
RiskScore.belongsTo(Group, { foreignKey: 'group_id' });

// Meeting associations
Group.hasMany(Meeting, { foreignKey: 'group_id', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
Meeting.belongsTo(Group, { foreignKey: 'group_id' });
User.hasMany(Meeting, { foreignKey: 'mentor_id', as: 'scheduled_meetings', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
Meeting.belongsTo(User, { foreignKey: 'mentor_id', as: 'mentor_scheduler' });

// ProblemStatement associations
Group.hasMany(ProblemStatement, { foreignKey: 'group_id', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
ProblemStatement.belongsTo(Group, { foreignKey: 'group_id' });
User.hasMany(ProblemStatement, { foreignKey: 'student_id', as: 'problem_statements', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
ProblemStatement.belongsTo(User, { foreignKey: 'student_id', as: 'submitter' });

// Recommendation associations
ProblemStatement.hasMany(Recommendation, { foreignKey: 'problem_statement_id', as: 'recommendations', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
Recommendation.belongsTo(ProblemStatement, { foreignKey: 'problem_statement_id' });
User.hasMany(Recommendation, { foreignKey: 'student_id', as: 'student_recommendations', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
Recommendation.belongsTo(User, { foreignKey: 'student_id' });

// RecommendationHistory associations
Recommendation.hasMany(RecommendationHistory, { foreignKey: 'recommendation_id', as: 'history', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
RecommendationHistory.belongsTo(Recommendation, { foreignKey: 'recommendation_id' });
ProblemStatement.hasMany(RecommendationHistory, { foreignKey: 'problem_statement_id', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
RecommendationHistory.belongsTo(ProblemStatement, { foreignKey: 'problem_statement_id' });
User.hasMany(RecommendationHistory, { foreignKey: 'student_id', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
RecommendationHistory.belongsTo(User, { foreignKey: 'student_id' });

const ModelRegistry = sequelize.define('model_registry', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  model_name: { type: DataTypes.STRING(100), allowNull: false },
  version: { type: DataTypes.STRING(50), allowNull: false },
  model_type: { type: DataTypes.STRING(50) },
  metrics: { type: DataTypes.JSONB, defaultValue: {} },
  file_path: { type: DataTypes.STRING(500) },
  is_active: { type: DataTypes.BOOLEAN, defaultValue: false },
  trained_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
});

const ExperimentLog = sequelize.define('experiment_logs', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  experiment_name: { type: DataTypes.STRING(255), allowNull: false },
  model_name: { type: DataTypes.STRING(100) },
  parameters: { type: DataTypes.JSONB, defaultValue: {} },
  metrics: { type: DataTypes.JSONB, defaultValue: {} },
  status: { type: DataTypes.STRING(50), defaultValue: 'running' },
  duration_seconds: { type: DataTypes.FLOAT },
  dataset_size: { type: DataTypes.INTEGER },
  run_date: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
});

// ──────────────────────────────────────────
// AI Platform Extension Models
// ──────────────────────────────────────────

const PlagiarismReport = sequelize.define('plagiarism_reports', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  group_id: { type: DataTypes.UUID, references: { model: 'groups', key: 'id' } },
  student_id: { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
  document_type: {
    type: DataTypes.ENUM('problem_statement', 'proposal', 'report', 'logbook', 'thesis'),
    allowNull: false,
  },
  source_text: { type: DataTypes.TEXT, allowNull: false },
  overall_similarity: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 0 },
  risk_level: {
    type: DataTypes.ENUM('none', 'low', 'medium', 'high', 'critical'),
    defaultValue: 'none',
  },
  matched_projects: { type: DataTypes.JSONB, defaultValue: [] },
  highlighted_sections: { type: DataTypes.JSONB, defaultValue: [] },
  recommendations: { type: DataTypes.JSONB, defaultValue: [] },
  model_version: { type: DataTypes.STRING(50) },
  analyzed_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
});

const ModelTrainingRun = sequelize.define('model_training_runs', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  model_name: { type: DataTypes.STRING(100), allowNull: false },
  version: { type: DataTypes.STRING(50), allowNull: false },
  model_type: { type: DataTypes.STRING(50) },
  hyperparameters: { type: DataTypes.JSONB, defaultValue: {} },
  metrics: { type: DataTypes.JSONB, defaultValue: {} },
  confusion_matrix: { type: DataTypes.JSONB, defaultValue: [] },
  feature_importances: { type: DataTypes.JSONB, defaultValue: {} },
  dataset_size: { type: DataTypes.INTEGER },
  training_duration_seconds: { type: DataTypes.FLOAT },
  file_path: { type: DataTypes.STRING(500) },
  status: {
    type: DataTypes.ENUM('training', 'completed', 'failed', 'promoted', 'rolled_back'),
    defaultValue: 'training',
  },
  is_active: { type: DataTypes.BOOLEAN, defaultValue: false },
  promoted_at: { type: DataTypes.DATE },
  trained_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
});

const FeatureStore = sequelize.define('feature_store', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  entity_type: {
    type: DataTypes.ENUM('group', 'student', 'project'),
    allowNull: false,
  },
  entity_id: { type: DataTypes.UUID, allowNull: false },
  feature_name: { type: DataTypes.STRING(100), allowNull: false },
  feature_value: { type: DataTypes.FLOAT },
  feature_json: { type: DataTypes.JSONB },
  computed_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, {
  indexes: [
    { fields: ['entity_type', 'entity_id'] },
    { fields: ['entity_type', 'entity_id', 'feature_name'], unique: true },
  ],
});

const AINotification = sequelize.define('ai_notifications', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  trigger_type: {
    type: DataTypes.ENUM(
      'high_risk', 'plagiarism_detected', 'recommendation_updated',
      'evaluation_completed', 'feedback_received', 'performance_drop',
      'deadline_approaching', 'model_retrained'
    ),
    allowNull: false,
  },
  entity_type: { type: DataTypes.STRING(50) },
  entity_id: { type: DataTypes.UUID },
  severity: {
    type: DataTypes.ENUM('info', 'warning', 'critical'),
    defaultValue: 'info',
  },
  payload: { type: DataTypes.JSONB, defaultValue: {} },
  recipients: { type: DataTypes.JSONB, defaultValue: [] },
  dispatched: { type: DataTypes.BOOLEAN, defaultValue: false },
  dispatched_at: { type: DataTypes.DATE },
});

const ProjectEmbedding = sequelize.define('project_embeddings', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  project_type: {
    type: DataTypes.ENUM('topic', 'previous_project', 'problem_statement', 'research_paper'),
    allowNull: false,
  },
  project_id: { type: DataTypes.UUID, allowNull: false },
  faiss_index_id: { type: DataTypes.INTEGER },
  embedding_model: { type: DataTypes.STRING(100), defaultValue: 'all-MiniLM-L6-v2' },
  metadata: { type: DataTypes.JSONB, defaultValue: {} },
  indexed_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, {
  indexes: [
    { fields: ['project_type', 'project_id'], unique: true },
  ],
});

const SemesterSnapshot = sequelize.define('semester_snapshots', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  semester: { type: DataTypes.STRING(50), allowNull: false },
  academic_year: { type: DataTypes.STRING(20), allowNull: false },
  snapshot_type: {
    type: DataTypes.ENUM('projects', 'evaluations', 'risk_scores', 'feedback', 'full'),
    allowNull: false,
  },
  data: { type: DataTypes.JSONB, allowNull: false },
  record_count: { type: DataTypes.INTEGER },
  snapshot_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
});

// ──────────────────────────────────────────
// Hierarchical AI Agent Team Models
// ──────────────────────────────────────────

const AgentRun = sequelize.define('agent_runs', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  group_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'groups', key: 'id' } },
  created_by: { type: DataTypes.UUID, allowNull: false, references: { model: 'users', key: 'id' } },
  workflow: { type: DataTypes.STRING(100), allowNull: false, defaultValue: 'proposal_review' },
  workflow_version: { type: DataTypes.STRING(20), allowNull: false, defaultValue: '1.0' },
  objective: { type: DataTypes.TEXT, allowNull: false },
  context_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  constraints_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  selected_agents: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  status: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'queued' },
  confidence: { type: DataTypes.FLOAT },
  final_report_json: { type: DataTypes.JSONB },
  quality_report_json: { type: DataTypes.JSONB },
  token_usage_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  estimated_cost: { type: DataTypes.DECIMAL(12, 6), allowNull: false, defaultValue: 0 },
  requires_human_approval: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  approved_by: { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
  approved_at: { type: DataTypes.DATE },
  started_at: { type: DataTypes.DATE },
  completed_at: { type: DataTypes.DATE },
  canceled_at: { type: DataTypes.DATE },
  error_message: { type: DataTypes.TEXT },
  idempotency_key: { type: DataTypes.STRING(120) },
  claim_token: { type: DataTypes.UUID },
  lease_expires_at: { type: DataTypes.DATE },
  heartbeat_at: { type: DataTypes.DATE },
  context_version: { type: DataTypes.STRING(64) },
  context_snapshot_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  execution_plan_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  current_stage: { type: DataTypes.STRING(80), allowNull: false, defaultValue: 'queued' },
  model_mode: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'unknown' },
}, {
  indexes: [
    { fields: ['group_id', 'created_at'] },
    { fields: ['created_by', 'created_at'] },
    { fields: ['status'] },
    { fields: ['status', 'lease_expires_at'] },
  ],
});

const AgentTask = sequelize.define('agent_tasks', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  run_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'agent_runs', key: 'id' } },
  agent_key: { type: DataTypes.STRING(80), allowNull: false },
  agent_name: { type: DataTypes.STRING(120), allowNull: false },
  objective: { type: DataTypes.TEXT, allowNull: false },
  status: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'queued' },
  sequence: { type: DataTypes.INTEGER, allowNull: false },
  attempt: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  max_attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 2 },
  confidence: { type: DataTypes.FLOAT },
  result_json: { type: DataTypes.JSONB },
  token_usage_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  latency_ms: { type: DataTypes.INTEGER },
  error_message: { type: DataTypes.TEXT },
  started_at: { type: DataTypes.DATE },
  completed_at: { type: DataTypes.DATE },
}, {
  indexes: [
    { fields: ['run_id', 'sequence'] },
    { fields: ['run_id', 'agent_key'], unique: true },
    { fields: ['status'] },
  ],
});

const AgentApproval = sequelize.define('agent_approvals', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  run_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'agent_runs', key: 'id' } },
  reviewer_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'users', key: 'id' } },
  decision: { type: DataTypes.STRING(40), allowNull: false },
  comment: { type: DataTypes.TEXT },
}, {
  indexes: [{ fields: ['run_id', 'created_at'] }],
});

const AgentExecutionEvent = sequelize.define('agent_execution_events', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  run_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'agent_runs', key: 'id' } },
  stage: { type: DataTypes.STRING(80), allowNull: false },
  agent_key: { type: DataTypes.STRING(80) },
  event_type: { type: DataTypes.STRING(60), allowNull: false },
  message: { type: DataTypes.TEXT, allowNull: false },
  metadata_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
}, {
  updatedAt: false,
  indexes: [{ fields: ['run_id', 'created_at'] }],
});

const AIConversation = sequelize.define('ai_conversations', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  group_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'groups', key: 'id' } },
  user_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'users', key: 'id' } },
  institution_id: { type: DataTypes.UUID, references: { model: 'institutions', key: 'id' } },
  title: { type: DataTypes.STRING(255), allowNull: false },
  last_workflow: { type: DataTypes.STRING(100) },
}, {
  indexes: [{ fields: ['group_id', 'user_id', 'updated_at'] }],
});

const AIConversationMessage = sequelize.define('ai_conversation_messages', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  conversation_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'ai_conversations', key: 'id' } },
  role: { type: DataTypes.STRING(20), allowNull: false },
  content: { type: DataTypes.TEXT, allowNull: false },
  structured_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  run_id: { type: DataTypes.UUID, references: { model: 'agent_runs', key: 'id' } },
}, {
  updatedAt: false,
  indexes: [{ fields: ['conversation_id', 'created_at'] }],
});

const AIActionProposal = sequelize.define('ai_action_proposals', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  run_id: { type: DataTypes.UUID, references: { model: 'agent_runs', key: 'id' } },
  group_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'groups', key: 'id' } },
  institution_id: { type: DataTypes.UUID, references: { model: 'institutions', key: 'id' } },
  created_by: { type: DataTypes.UUID, allowNull: false, references: { model: 'users', key: 'id' } },
  assigned_to: { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
  title: { type: DataTypes.STRING(300), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: false },
  reason: { type: DataTypes.TEXT, allowNull: false },
  priority: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'medium' },
  action_type: { type: DataTypes.STRING(80), allowNull: false, defaultValue: 'recommendation' },
  payload_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  evidence_ids: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  responsible_role: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'student' },
  expected_outcome: { type: DataTypes.TEXT },
  suggested_deadline: { type: DataTypes.DATE },
  requires_approval: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  status: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'pending' },
  context_version: { type: DataTypes.STRING(64) },
  dedupe_key: { type: DataTypes.STRING(120) },
  approved_by: { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
  approved_at: { type: DataTypes.DATE },
  dismiss_reason: { type: DataTypes.TEXT },
  executed_result_json: { type: DataTypes.JSONB },
}, {
  indexes: [{ fields: ['group_id', 'status', 'created_at'] }],
});

const ProjectIntelligenceMemory = sequelize.define('project_intelligence_memory', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  group_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'groups', key: 'id' } },
  institution_id: { type: DataTypes.UUID, references: { model: 'institutions', key: 'id' } },
  memory_type: { type: DataTypes.STRING(40), allowNull: false },
  title: { type: DataTypes.STRING(300), allowNull: false },
  content: { type: DataTypes.TEXT, allowNull: false },
  source_run_id: { type: DataTypes.UUID, references: { model: 'agent_runs', key: 'id' } },
  evidence_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  created_by: { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
  updated_by: { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
}, {
  indexes: [{ fields: ['group_id', 'is_active', 'created_at'] }],
});

const AIToolExecution = sequelize.define('ai_tool_executions', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  run_id: { type: DataTypes.UUID, references: { model: 'agent_runs', key: 'id' } },
  group_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'groups', key: 'id' } },
  user_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'users', key: 'id' } },
  tool_name: { type: DataTypes.STRING(100), allowNull: false },
  side_effect: { type: DataTypes.STRING(20), allowNull: false },
  status: { type: DataTypes.STRING(30), allowNull: false },
  input_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  output_summary_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  latency_ms: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
}, {
  updatedAt: false,
  indexes: [
    { fields: ['group_id', 'created_at'] },
    { fields: ['run_id', 'created_at'] },
  ],
});

const AIProactiveAlert = sequelize.define('ai_proactive_alerts', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  group_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'groups', key: 'id' } },
  institution_id: { type: DataTypes.UUID, references: { model: 'institutions', key: 'id' } },
  alert_key: { type: DataTypes.STRING(120), allowNull: false },
  category: { type: DataTypes.STRING(60), allowNull: false },
  severity: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'warning' },
  title: { type: DataTypes.STRING(300), allowNull: false },
  detail: { type: DataTypes.TEXT, allowNull: false },
  recommended_action: { type: DataTypes.TEXT },
  status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'open' },
  cooldown_until: { type: DataTypes.DATE },
  acknowledged_by: { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
  acknowledged_at: { type: DataTypes.DATE },
}, {
  indexes: [
    { fields: ['group_id', 'alert_key'], unique: true },
    { fields: ['group_id', 'status'] },
  ],
});

// ──────────────────────────────────────────
// New Model Associations
// ──────────────────────────────────────────

// PlagiarismReport associations
Group.hasMany(PlagiarismReport, { foreignKey: 'group_id', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
PlagiarismReport.belongsTo(Group, { foreignKey: 'group_id' });
User.hasMany(PlagiarismReport, { foreignKey: 'student_id', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
PlagiarismReport.belongsTo(User, { foreignKey: 'student_id' });

Group.hasMany(AgentRun, { foreignKey: 'group_id', as: 'agent_runs', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
AgentRun.belongsTo(Group, { foreignKey: 'group_id', as: 'group' });
User.hasMany(AgentRun, { foreignKey: 'created_by', as: 'created_agent_runs', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
AgentRun.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });
AgentRun.belongsTo(User, { foreignKey: 'approved_by', as: 'approver' });
AgentRun.hasMany(AgentTask, { foreignKey: 'run_id', as: 'tasks', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
AgentTask.belongsTo(AgentRun, { foreignKey: 'run_id', as: 'run' });
AgentRun.hasMany(AgentApproval, { foreignKey: 'run_id', as: 'approvals', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
AgentApproval.belongsTo(AgentRun, { foreignKey: 'run_id', as: 'run' });
AgentApproval.belongsTo(User, { foreignKey: 'reviewer_id', as: 'reviewer' });
AgentRun.hasMany(AgentExecutionEvent, { foreignKey: 'run_id', as: 'events', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
AgentExecutionEvent.belongsTo(AgentRun, { foreignKey: 'run_id', as: 'run' });
AgentRun.hasMany(AIActionProposal, { foreignKey: 'run_id', as: 'action_proposals', onDelete: 'SET NULL', onUpdate: 'CASCADE' });
AIActionProposal.belongsTo(AgentRun, { foreignKey: 'run_id', as: 'run' });
AIActionProposal.belongsTo(Group, { foreignKey: 'group_id', as: 'group' });
AIActionProposal.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });
AIActionProposal.belongsTo(User, { foreignKey: 'assigned_to', as: 'assignee' });
AIActionProposal.belongsTo(User, { foreignKey: 'approved_by', as: 'approver' });
AIConversation.hasMany(AIConversationMessage, { foreignKey: 'conversation_id', as: 'messages', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
AIConversationMessage.belongsTo(AIConversation, { foreignKey: 'conversation_id', as: 'conversation' });
AIConversation.belongsTo(Group, { foreignKey: 'group_id', as: 'group' });
ProjectIntelligenceMemory.belongsTo(Group, { foreignKey: 'group_id', as: 'group' });
AIProactiveAlert.belongsTo(Group, { foreignKey: 'group_id', as: 'group' });

const TeamFormationDraft = sequelize.define('team_formation_drafts', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  institution_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'institutions', key: 'id' } },
  created_by: { type: DataTypes.UUID, allowNull: false, references: { model: 'users', key: 'id' } },
  title: { type: DataTypes.STRING(255), allowNull: false },
  academic_term_id: { type: DataTypes.UUID },
  status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'draft' },
  algorithm: { type: DataTypes.STRING(80), allowNull: false, defaultValue: 'deterministic_skill_balance' },
  policy_snapshot_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  config_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  teams_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  unassigned_ids_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  validation_summary_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  idempotency_key: { type: DataTypes.STRING(120) },
  finalized_group_ids: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  finalized_by: { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
  finalized_at: { type: DataTypes.DATE },
});

const RiskIntervention = sequelize.define('risk_interventions', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  group_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'groups', key: 'id' } },
  institution_id: { type: DataTypes.UUID, allowNull: false, references: { model: 'institutions', key: 'id' } },
  risk_score_id: { type: DataTypes.UUID, references: { model: 'risk_scores', key: 'id' } },
  created_by: { type: DataTypes.UUID, allowNull: false, references: { model: 'users', key: 'id' } },
  assigned_to: { type: DataTypes.UUID, references: { model: 'users', key: 'id' } },
  status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'open' },
  priority: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'high' },
  title: { type: DataTypes.STRING(300), allowNull: false },
  notes: { type: DataTypes.TEXT },
  follow_up_date: { type: DataTypes.DATE },
  resolved_at: { type: DataTypes.DATE },
  outcome_notes: { type: DataTypes.TEXT },
});

// Associations for Enterprise Five modules
TeamFormationDraft.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });
TeamFormationDraft.belongsTo(User, { foreignKey: 'finalized_by', as: 'finalizer' });
Group.hasMany(RiskIntervention, { foreignKey: 'group_id', as: 'interventions', onDelete: 'CASCADE', onUpdate: 'CASCADE' });
RiskIntervention.belongsTo(Group, { foreignKey: 'group_id', as: 'group' });
RiskIntervention.belongsTo(User, { foreignKey: 'assigned_to', as: 'assignee' });
RiskIntervention.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });
RiskIntervention.belongsTo(RiskScore, { foreignKey: 'risk_score_id', as: 'risk_score' });

module.exports = {
  sequelize,
  Sequelize,
  Institution,
  User,
  Group,
  GroupMember,
  Topic,
  Logbook,
  LogbookFeedback,
  Evaluation,
  Notification,
  AuditLog,
  AiReport,
  RiskScore,
  Meeting,
  ProblemStatement,
  Recommendation,
  PreviousProject,
  RecommendationHistory,
  PasswordResetToken,
  ModelRegistry,
  ExperimentLog,
  PlagiarismReport,
  ModelTrainingRun,
  FeatureStore,
  AINotification,
  ProjectEmbedding,
  SemesterSnapshot,
  AgentRun,
  AgentTask,
  AgentApproval,
  AgentExecutionEvent,
  AIConversation,
  AIConversationMessage,
  AIActionProposal,
  ProjectIntelligenceMemory,
  AIToolExecution,
  AIProactiveAlert,
  TeamFormationDraft,
  RiskIntervention,
};

