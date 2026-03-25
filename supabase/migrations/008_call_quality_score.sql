-- Migration 008: Add AI call quality scoring to call_logs
-- Stores post-call quality analysis from Gemini as JSONB.
-- Schema: { data_completeness: 0-100, professionalism: 0-100,
--           sentiment: "positive"|"neutral"|"negative", summary: "..." }

ALTER TABLE call_logs ADD COLUMN IF NOT EXISTS quality_score JSONB DEFAULT NULL;

-- GIN index for querying by score fields
CREATE INDEX IF NOT EXISTS idx_call_logs_quality_score
    ON call_logs USING GIN (quality_score);

COMMENT ON COLUMN call_logs.quality_score IS
    'AI-generated quality score: {data_completeness, professionalism, sentiment, summary}';
