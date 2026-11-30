-- Existing installations using corga.db.init=never must apply this once.
-- Resolve existing duplicate passwords before adding the constraint.
ALTER TABLE papers ADD CONSTRAINT uq_papers_password UNIQUE (password);
