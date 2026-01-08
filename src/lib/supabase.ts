import { createClient } from '@supabase/supabase-js';

// ============================================
// SUPABASE CLIENT CONFIGURATION
// ============================================

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * Demo mode - when no env vars are provided
 */
export const isDemoMode = !supabaseUrl || !supabaseAnonKey;

if (isDemoMode) {
  console.log('🎮 Running in DEMO MODE - no backend connected');
}

/**
 * Supabase client instance
 * Used for all database operations and authentication
 */
export const supabase = createClient(
  supabaseUrl || 'https://demo.supabase.co',
  supabaseAnonKey || 'demo-key',
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      storage: localStorage,
    },
  }
);

// ============================================
// DATABASE SCHEMA (Run in Supabase SQL Editor)
// ============================================

/**
 * Copy and paste this SQL into your Supabase SQL Editor to create the database schema:
 *
 * -- Enable UUID extension
 * CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
 *
 * -- User Profiles (extends Supabase Auth)
 * CREATE TABLE profiles (
 *   id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 *   email TEXT NOT NULL,
 *   full_name TEXT,
 *   avatar_url TEXT,
 *   created_at TIMESTAMPTZ DEFAULT NOW(),
 *   updated_at TIMESTAMPTZ DEFAULT NOW()
 * );
 *
 * -- Subscriptions
 * CREATE TABLE subscriptions (
 *   id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
 *   user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
 *   status TEXT NOT NULL CHECK (status IN ('trial', 'active', 'expired', 'cancelled')),
 *   plan TEXT NOT NULL CHECK (plan IN ('monthly', 'yearly')),
 *   trial_ends_at TIMESTAMPTZ,
 *   current_period_start TIMESTAMPTZ NOT NULL,
 *   current_period_end TIMESTAMPTZ NOT NULL,
 *   created_at TIMESTAMPTZ DEFAULT NOW(),
 *   UNIQUE(user_id)
 * );
 *
 * -- Exercises (built-in and custom)
 * CREATE TABLE exercises (
 *   id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
 *   user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
 *   name TEXT NOT NULL,
 *   muscle_group TEXT NOT NULL,
 *   equipment TEXT NOT NULL,
 *   is_custom BOOLEAN DEFAULT false,
 *   created_at TIMESTAMPTZ DEFAULT NOW()
 * );
 *
 * -- Workouts
 * CREATE TABLE workouts (
 *   id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
 *   user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
 *   name TEXT NOT NULL,
 *   notes TEXT,
 *   started_at TIMESTAMPTZ DEFAULT NOW(),
 *   completed_at TIMESTAMPTZ,
 *   duration_minutes INTEGER,
 *   created_at TIMESTAMPTZ DEFAULT NOW()
 * );
 *
 * -- Workout Exercises (exercises within a workout)
 * CREATE TABLE workout_exercises (
 *   id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
 *   workout_id UUID REFERENCES workouts(id) ON DELETE CASCADE NOT NULL,
 *   exercise_id UUID REFERENCES exercises(id) NOT NULL,
 *   order_index INTEGER NOT NULL,
 *   notes TEXT
 * );
 *
 * -- Exercise Sets
 * CREATE TABLE exercise_sets (
 *   id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
 *   workout_exercise_id UUID REFERENCES workout_exercises(id) ON DELETE CASCADE NOT NULL,
 *   set_number INTEGER NOT NULL,
 *   weight_kg DECIMAL(6,2) NOT NULL,
 *   reps INTEGER NOT NULL,
 *   rpe INTEGER CHECK (rpe >= 1 AND rpe <= 10),
 *   is_warmup BOOLEAN DEFAULT false,
 *   is_dropset BOOLEAN DEFAULT false,
 *   is_failure BOOLEAN DEFAULT false,
 *   rest_seconds INTEGER,
 *   completed_at TIMESTAMPTZ DEFAULT NOW()
 * );
 *
 * -- AI Recommendations
 * CREATE TABLE ai_recommendations (
 *   id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
 *   user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
 *   exercise_id UUID REFERENCES exercises(id) NOT NULL,
 *   recommended_weight_kg DECIMAL(6,2) NOT NULL,
 *   recommended_reps INTEGER NOT NULL,
 *   recommended_sets INTEGER NOT NULL,
 *   reasoning TEXT NOT NULL,
 *   confidence DECIMAL(3,2) NOT NULL,
 *   created_at TIMESTAMPTZ DEFAULT NOW()
 * );
 *
 * -- Coaching Summaries
 * CREATE TABLE coaching_summaries (
 *   id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
 *   user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
 *   week_start DATE NOT NULL,
 *   summary TEXT NOT NULL,
 *   highlights JSONB NOT NULL DEFAULT '[]',
 *   areas_to_improve JSONB NOT NULL DEFAULT '[]',
 *   plateau_warnings JSONB NOT NULL DEFAULT '[]',
 *   next_week_focus TEXT,
 *   created_at TIMESTAMPTZ DEFAULT NOW()
 * );
 *
 * -- Row Level Security Policies
 * ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
 * ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
 * ALTER TABLE exercises ENABLE ROW LEVEL SECURITY;
 * ALTER TABLE workouts ENABLE ROW LEVEL SECURITY;
 * ALTER TABLE workout_exercises ENABLE ROW LEVEL SECURITY;
 * ALTER TABLE exercise_sets ENABLE ROW LEVEL SECURITY;
 * ALTER TABLE ai_recommendations ENABLE ROW LEVEL SECURITY;
 * ALTER TABLE coaching_summaries ENABLE ROW LEVEL SECURITY;
 *
 * -- Profiles policies
 * CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
 * CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
 *
 * -- Subscriptions policies
 * CREATE POLICY "Users can view own subscription" ON subscriptions FOR SELECT USING (auth.uid() = user_id);
 *
 * -- Exercises policies (view built-in + own custom)
 * CREATE POLICY "Users can view exercises" ON exercises FOR SELECT USING (user_id IS NULL OR auth.uid() = user_id);
 * CREATE POLICY "Users can create custom exercises" ON exercises FOR INSERT WITH CHECK (auth.uid() = user_id);
 * CREATE POLICY "Users can update own exercises" ON exercises FOR UPDATE USING (auth.uid() = user_id);
 * CREATE POLICY "Users can delete own exercises" ON exercises FOR DELETE USING (auth.uid() = user_id);
 *
 * -- Workouts policies
 * CREATE POLICY "Users can view own workouts" ON workouts FOR SELECT USING (auth.uid() = user_id);
 * CREATE POLICY "Users can create workouts" ON workouts FOR INSERT WITH CHECK (auth.uid() = user_id);
 * CREATE POLICY "Users can update own workouts" ON workouts FOR UPDATE USING (auth.uid() = user_id);
 * CREATE POLICY "Users can delete own workouts" ON workouts FOR DELETE USING (auth.uid() = user_id);
 *
 * -- Workout exercises policies
 * CREATE POLICY "Users can view own workout exercises" ON workout_exercises FOR SELECT
 *   USING (EXISTS (SELECT 1 FROM workouts WHERE workouts.id = workout_id AND workouts.user_id = auth.uid()));
 * CREATE POLICY "Users can create workout exercises" ON workout_exercises FOR INSERT
 *   WITH CHECK (EXISTS (SELECT 1 FROM workouts WHERE workouts.id = workout_id AND workouts.user_id = auth.uid()));
 * CREATE POLICY "Users can update own workout exercises" ON workout_exercises FOR UPDATE
 *   USING (EXISTS (SELECT 1 FROM workouts WHERE workouts.id = workout_id AND workouts.user_id = auth.uid()));
 * CREATE POLICY "Users can delete own workout exercises" ON workout_exercises FOR DELETE
 *   USING (EXISTS (SELECT 1 FROM workouts WHERE workouts.id = workout_id AND workouts.user_id = auth.uid()));
 *
 * -- Exercise sets policies
 * CREATE POLICY "Users can view own sets" ON exercise_sets FOR SELECT
 *   USING (EXISTS (
 *     SELECT 1 FROM workout_exercises we
 *     JOIN workouts w ON w.id = we.workout_id
 *     WHERE we.id = workout_exercise_id AND w.user_id = auth.uid()
 *   ));
 * CREATE POLICY "Users can create sets" ON exercise_sets FOR INSERT
 *   WITH CHECK (EXISTS (
 *     SELECT 1 FROM workout_exercises we
 *     JOIN workouts w ON w.id = we.workout_id
 *     WHERE we.id = workout_exercise_id AND w.user_id = auth.uid()
 *   ));
 * CREATE POLICY "Users can update own sets" ON exercise_sets FOR UPDATE
 *   USING (EXISTS (
 *     SELECT 1 FROM workout_exercises we
 *     JOIN workouts w ON w.id = we.workout_id
 *     WHERE we.id = workout_exercise_id AND w.user_id = auth.uid()
 *   ));
 * CREATE POLICY "Users can delete own sets" ON exercise_sets FOR DELETE
 *   USING (EXISTS (
 *     SELECT 1 FROM workout_exercises we
 *     JOIN workouts w ON w.id = we.workout_id
 *     WHERE we.id = workout_exercise_id AND w.user_id = auth.uid()
 *   ));
 *
 * -- AI recommendations policies
 * CREATE POLICY "Users can view own recommendations" ON ai_recommendations FOR SELECT USING (auth.uid() = user_id);
 *
 * -- Coaching summaries policies
 * CREATE POLICY "Users can view own summaries" ON coaching_summaries FOR SELECT USING (auth.uid() = user_id);
 *
 * -- Function to create profile on signup
 * CREATE OR REPLACE FUNCTION handle_new_user()
 * RETURNS TRIGGER AS $$
 * BEGIN
 *   INSERT INTO profiles (id, email, full_name)
 *   VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name');
 *
 *   -- Create trial subscription
 *   INSERT INTO subscriptions (user_id, status, plan, trial_ends_at, current_period_start, current_period_end)
 *   VALUES (
 *     NEW.id,
 *     'trial',
 *     'monthly',
 *     NOW() + INTERVAL '7 days',
 *     NOW(),
 *     NOW() + INTERVAL '7 days'
 *   );
 *
 *   RETURN NEW;
 * END;
 * $$ LANGUAGE plpgsql SECURITY DEFINER;
 *
 * -- Trigger for new user signup
 * CREATE TRIGGER on_auth_user_created
 *   AFTER INSERT ON auth.users
 *   FOR EACH ROW EXECUTE FUNCTION handle_new_user();
 *
 * -- Insert default exercises
 * INSERT INTO exercises (name, muscle_group, equipment, is_custom) VALUES
 *   ('Bench Press', 'chest', 'barbell', false),
 *   ('Incline Dumbbell Press', 'chest', 'dumbbell', false),
 *   ('Cable Flyes', 'chest', 'cable', false),
 *   ('Push-ups', 'chest', 'bodyweight', false),
 *   ('Deadlift', 'back', 'barbell', false),
 *   ('Pull-ups', 'back', 'bodyweight', false),
 *   ('Barbell Row', 'back', 'barbell', false),
 *   ('Lat Pulldown', 'back', 'cable', false),
 *   ('Overhead Press', 'shoulders', 'barbell', false),
 *   ('Lateral Raises', 'shoulders', 'dumbbell', false),
 *   ('Face Pulls', 'shoulders', 'cable', false),
 *   ('Barbell Curl', 'biceps', 'barbell', false),
 *   ('Hammer Curls', 'biceps', 'dumbbell', false),
 *   ('Tricep Pushdown', 'triceps', 'cable', false),
 *   ('Skull Crushers', 'triceps', 'barbell', false),
 *   ('Squat', 'quads', 'barbell', false),
 *   ('Leg Press', 'quads', 'machine', false),
 *   ('Leg Extension', 'quads', 'machine', false),
 *   ('Romanian Deadlift', 'hamstrings', 'barbell', false),
 *   ('Leg Curl', 'hamstrings', 'machine', false),
 *   ('Hip Thrust', 'glutes', 'barbell', false),
 *   ('Calf Raises', 'calves', 'machine', false),
 *   ('Plank', 'abs', 'bodyweight', false),
 *   ('Cable Crunch', 'abs', 'cable', false);
 */

export default supabase;
