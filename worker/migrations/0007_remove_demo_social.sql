-- Iqra — v10 migration
-- Remove every seeded demo community account (Dilnoza, Javohir, Sevinch, Aziz) and everything they
-- wrote, so Jamoa shows real learners only. Real accounts (is_demo = 0) are never touched.

-- 1. what the demo accounts wrote or left around
DELETE FROM social_comments
 WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%')
    OR post_id IN (SELECT id FROM social_posts WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%'));
DELETE FROM social_likes
 WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%')
    OR post_id IN (SELECT id FROM social_posts WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%'));
DELETE FROM social_follows
 WHERE follower_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%')
    OR following_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%');
DELETE FROM social_blocks
 WHERE blocker_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%')
    OR blocked_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%');
DELETE FROM social_reports
 WHERE reporter_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%')
    OR target_user_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%')
    OR post_id IN (SELECT id FROM social_posts WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%'));
DELETE FROM social_stories
 WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%');

-- 2. the demo posts themselves
DELETE FROM social_posts
 WHERE id LIKE 'demo-post-%'
    OR user_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%');

-- 3. any per-account rows of those demo accounts
DELETE FROM certificates WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%');
DELETE FROM ai_messages WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%');
DELETE FROM ai_threads WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%');
DELETE FROM user_files WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%');
DELETE FROM vault_keys WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%');
DELETE FROM placements WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%');
DELETE FROM user_state WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%');
DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1 OR id LIKE 'demo-%');
DELETE FROM email_codes WHERE email LIKE 'demo.%@kiip-uzbek-prep.local';

-- 4. the demo accounts themselves (real accounts have is_demo = 0 and are not matched)
DELETE FROM users WHERE is_demo = 1 OR id LIKE 'demo-%';
