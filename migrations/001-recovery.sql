DO $migration$
BEGIN
  ALTER TABLE directories ADD COLUMN IF NOT EXISTS trash_root varchar,
    ADD COLUMN IF NOT EXISTS trashed_at timestamptz;
  CREATE TABLE IF NOT EXISTS wiki_revisions (
    revision bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    doc_id varchar NOT NULL, content text, saved_at timestamp,
    replaced_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS wiki_revision_lookup ON wiki_revisions(doc_id,revision DESC);
  CREATE OR REPLACE FUNCTION wiki_keep_version() RETURNS trigger LANGUAGE plpgsql AS $fn$
  BEGIN
    INSERT INTO wiki_revisions(doc_id,content,saved_at) VALUES (OLD.id,OLD.content,OLD.updated_at);
    RETURN NEW;
  END
  $fn$;
  CREATE OR REPLACE TRIGGER wiki_version BEFORE UPDATE OF content ON documents
    FOR EACH ROW WHEN (OLD.content IS DISTINCT FROM NEW.content) EXECUTE FUNCTION wiki_keep_version();
END
$migration$;
