-- Missing Tables for Badges and Gamification

CREATE TABLE IF NOT EXISTS badges (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    icon VARCHAR(50) NOT NULL,
    category VARCHAR(50), -- 'consistency', 'completion', 'social'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_badges (
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    badge_id VARCHAR(50) REFERENCES badges(id) ON DELETE CASCADE,
    awarded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, badge_id)
);

CREATE TABLE IF NOT EXISTS circle_badges (
    id SERIAL PRIMARY KEY,
    circle_id UUID NOT NULL, -- Assuming circles table exists or will be created
    badge_name VARCHAR(255) NOT NULL,
    icon VARCHAR(50) NOT NULL,
    awarded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Seed basic badges
INSERT INTO badges (id, name, description, icon, category) VALUES
('streak_3', '3 Day Streak', 'Maintained consistency for 3 days', 'flame', 'consistency'),
('streak_7', 'Weekly Warrior', 'Maintained consistency for 7 days', 'star', 'consistency'),
('quran_start', 'First Step', 'Read your first ayah', 'book', 'completion'),
('azkar_morning', 'Early Bird', 'Completed morning azkar', 'sunny', 'completion')
ON CONFLICT (id) DO NOTHING;
