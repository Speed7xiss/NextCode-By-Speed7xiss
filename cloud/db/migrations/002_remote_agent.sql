-- Remote agent job lifecycle. Safe to apply more than once.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS claimed_device_id uuid REFERENCES devices(id) ON DELETE SET NULL;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS progress integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS result_summary text;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS error_message text;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS started_at timestamptz;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS completed_at timestamptz;

CREATE INDEX IF NOT EXISTS jobs_agent_queue_idx
  ON jobs (profile_id, status, created_at)
  WHERE status = 'queued';

CREATE INDEX IF NOT EXISTS jobs_claimed_device_idx
  ON jobs (claimed_device_id, status)
  WHERE claimed_device_id IS NOT NULL;

-- A revoked device must never retain a running job indefinitely.
UPDATE jobs j
SET status = 'queued', claimed_device_id = NULL, progress = 0, updated_at = now()
FROM devices d
WHERE j.claimed_device_id = d.id
  AND d.revoked_at IS NOT NULL
  AND j.status = 'running';
