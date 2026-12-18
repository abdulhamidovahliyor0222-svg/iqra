-- v15: a Jamoa post can carry one photo that the author attached in the Share Composer.
-- The image is uploaded to the author's R2 storage first; the post keeps its R2 key and serves it
-- through the unguessable post id at /api/social/photo/:postId.
ALTER TABLE social_posts ADD COLUMN photo_key TEXT NOT NULL DEFAULT '';
