-- V1__init_schema.sql

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users & Preferences
CREATE TABLE users (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email               VARCHAR(255) NOT NULL,
    password_hash       VARCHAR(255) NOT NULL,
    display_name        VARCHAR(100) NOT NULL,
    timezone            VARCHAR(64)  NOT NULL DEFAULT 'UTC',
    work_days           SMALLINT     NOT NULL DEFAULT 31,    -- Bitmask: Mon=1,Tue=2,Wed=4,Thu=8,Fri=16,Sat=32,Sun=64 (31 = Mon-Fri)
    default_focus_sec   INT          NOT NULL DEFAULT 1500,  -- 25 mins
    default_break_sec   INT          NOT NULL DEFAULT 300,   -- 5 mins
    current_streak      INT          NOT NULL DEFAULT 0,
    longest_streak      INT          NOT NULL DEFAULT 0,
    streak_freezes      SMALLINT     NOT NULL DEFAULT 0,     -- Max 2
    last_active_date    DATE,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_focus_sec CHECK (default_focus_sec BETWEEN 300 AND 7200),
    CONSTRAINT chk_break_sec CHECK (default_break_sec BETWEEN 60 AND 3600),
    CONSTRAINT chk_freezes   CHECK (streak_freezes BETWEEN 0 AND 2)
);
CREATE UNIQUE INDEX uq_users_email_lower ON users (LOWER(email));

-- 2. Refresh Tokens (Rotation + Reuse Detection via family_id)
CREATE TABLE refresh_tokens (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    family_id           UUID         NOT NULL,
    token_hash          VARCHAR(64)  NOT NULL UNIQUE,
    expires_at          TIMESTAMPTZ  NOT NULL,
    used_at             TIMESTAMPTZ,
    revoked_at          TIMESTAMPTZ,
    user_agent          VARCHAR(255),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_refresh_tokens_family ON refresh_tokens (family_id);
CREATE INDEX idx_refresh_tokens_user   ON refresh_tokens (user_id);

-- 3. Workspaces (Personal + Team)
CREATE TABLE workspaces (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name                VARCHAR(100) NOT NULL,
    slug                VARCHAR(120) NOT NULL UNIQUE,
    is_personal         BOOLEAN      NOT NULL DEFAULT FALSE,
    standup_cutoff_time TIME         NOT NULL DEFAULT '11:00:00',
    created_by          UUID         NOT NULL REFERENCES users(id),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE workspace_members (
    workspace_id        UUID         NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id             UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role                VARCHAR(20)  NOT NULL,
    joined_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    PRIMARY KEY (workspace_id, user_id),
    CONSTRAINT chk_member_role CHECK (role IN ('OWNER', 'ADMIN', 'MEMBER'))
);
CREATE INDEX idx_workspace_members_user ON workspace_members (user_id);

CREATE TABLE workspace_invites (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id        UUID         NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    token_hash          VARCHAR(64)  NOT NULL UNIQUE,
    created_by          UUID         NOT NULL REFERENCES users(id),
    role                VARCHAR(20)  NOT NULL DEFAULT 'MEMBER',
    max_uses            INT          NOT NULL DEFAULT 10,
    use_count           INT          NOT NULL DEFAULT 0,
    expires_at          TIMESTAMPTZ  NOT NULL,
    revoked_at          TIMESTAMPTZ,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_invite_uses CHECK (use_count <= max_uses),
    CONSTRAINT chk_invite_role CHECK (role IN ('ADMIN', 'MEMBER'))
);

-- 4. Daily Standups
CREATE TABLE standups (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id        UUID         NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id             UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    standup_date        DATE         NOT NULL,
    status              VARCHAR(20)  NOT NULL DEFAULT 'DRAFT',
    yesterday_summary   TEXT         NOT NULL DEFAULT '',
    today_plan          JSONB        NOT NULL DEFAULT '[]'::jsonb,
    mood_score          SMALLINT,
    submitted_at        TIMESTAMPTZ,
    edited_at           TIMESTAMPTZ,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_standup_per_day UNIQUE (workspace_id, user_id, standup_date),
    CONSTRAINT chk_standup_status CHECK (status IN ('DRAFT', 'SUBMITTED')),
    CONSTRAINT chk_mood_score     CHECK (mood_score IS NULL OR mood_score BETWEEN 1 AND 5)
);
CREATE INDEX idx_standups_ws_date ON standups (workspace_id, standup_date DESC);

-- 5. Standup Blockers (Normalized for independent lifecycle)
CREATE TABLE standup_blockers (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    standup_id          UUID         NOT NULL REFERENCES standups(id) ON DELETE CASCADE,
    workspace_id        UUID         NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    author_id           UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title               VARCHAR(200) NOT NULL,
    description         TEXT         NOT NULL DEFAULT '',
    severity            VARCHAR(16)  NOT NULL DEFAULT 'MEDIUM',
    status              VARCHAR(20)  NOT NULL DEFAULT 'OPEN',
    assigned_to         UUID         REFERENCES users(id) ON DELETE SET NULL,
    resolved_by         UUID         REFERENCES users(id) ON DELETE SET NULL,
    resolution_note     TEXT,
    resolved_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_blocker_severity CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH')),
    CONSTRAINT chk_blocker_status   CHECK (status IN ('OPEN', 'ACKNOWLEDGED', 'RESOLVED'))
);
CREATE INDEX idx_blockers_ws_open ON standup_blockers (workspace_id, status) WHERE status <> 'RESOLVED';

-- 6. Server-Authoritative Focus Sessions
CREATE TABLE focus_sessions (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    workspace_id           UUID         NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    standup_id             UUID         REFERENCES standups(id) ON DELETE SET NULL,
    plan_item_id           VARCHAR(64),
    label                  VARCHAR(160) NOT NULL DEFAULT 'Focus Session',
    mode                   VARCHAR(20)  NOT NULL DEFAULT 'FOCUS',
    status                 VARCHAR(20)  NOT NULL DEFAULT 'RUNNING',
    planned_duration_sec   INT          NOT NULL,
    accumulated_active_sec INT          NOT NULL DEFAULT 0,
    started_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    last_resumed_at        TIMESTAMPTZ,
    expected_end_at        TIMESTAMPTZ,
    completed_at           TIMESTAMPTZ,
    local_date             DATE         NOT NULL,
    version                BIGINT       NOT NULL DEFAULT 0,
    created_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_session_mode     CHECK (mode IN ('FOCUS', 'SHORT_BREAK', 'LONG_BREAK')),
    CONSTRAINT chk_session_status   CHECK (status IN ('RUNNING', 'PAUSED', 'COMPLETED', 'AUTO_COMPLETED', 'CANCELLED')),
    CONSTRAINT chk_session_duration CHECK (planned_duration_sec BETWEEN 60 AND 7200)
);

CREATE UNIQUE INDEX uq_one_active_session_per_user
    ON focus_sessions (user_id)
    WHERE status IN ('RUNNING', 'PAUSED');

CREATE INDEX idx_sessions_sweeper
    ON focus_sessions (expected_end_at)
    WHERE status = 'RUNNING';

CREATE INDEX idx_sessions_stale_paused
    ON focus_sessions (updated_at)
    WHERE status = 'PAUSED';

CREATE INDEX idx_sessions_user_local_date
    ON focus_sessions (user_id, local_date DESC);

-- 7. Pre-Aggregated Daily Stats
CREATE TABLE daily_user_stats (
    user_id                UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    stat_date              DATE         NOT NULL,
    focus_seconds          INT          NOT NULL DEFAULT 0,
    completed_sessions     INT          NOT NULL DEFAULT 0,
    standup_submitted      BOOLEAN      NOT NULL DEFAULT FALSE,
    updated_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, stat_date)
);

-- 8. Idempotency Keys
CREATE TABLE idempotency_keys (
    idempotency_key        VARCHAR(128) NOT NULL,
    user_id                UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    endpoint               VARCHAR(128) NOT NULL,
    response_status        INT          NOT NULL,
    response_body          JSONB        NOT NULL,
    expires_at             TIMESTAMPTZ  NOT NULL,
    created_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    PRIMARY KEY (idempotency_key, user_id, endpoint)
);
CREATE INDEX idx_idempotency_expires ON idempotency_keys (expires_at);

-- 9. ShedLock Table
CREATE TABLE shedlock (
    name       VARCHAR(64)  NOT NULL PRIMARY KEY,
    lock_until TIMESTAMPTZ  NOT NULL,
    locked_at  TIMESTAMPTZ  NOT NULL,
    locked_by  VARCHAR(255) NOT NULL
);
