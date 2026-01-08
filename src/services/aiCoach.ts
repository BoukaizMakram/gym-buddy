import OpenAI from 'openai';
import { supabase, isDemoMode } from '../lib/supabase';
import type {
  Exercise,
  ExerciseSet,
  AIRecommendation,
  CoachingSummary,
  PlateauWarning,
} from '../types';

// ============================================
// AI COACH SERVICE - Personal Training Logic
// ============================================

const apiKey = import.meta.env.VITE_OPENAI_API_KEY;
const isAIEnabled = !!apiKey && apiKey !== 'your-openai-api-key';

const openai = isAIEnabled
  ? new OpenAI({
      apiKey,
      dangerouslyAllowBrowser: true,
    })
  : null;

if (!isAIEnabled) {
  console.log('🤖 AI Coach running in demo mode - using placeholder responses');
}

// Demo tips for when AI is not available
const DEMO_TIPS = [
  "Focus on progressive overload - try to increase weight or reps each week!",
  "Remember to warm up properly before lifting heavy weights.",
  "Sleep is when your muscles recover and grow. Aim for 7-9 hours!",
  "Stay hydrated! Drink water before, during, and after your workout.",
  "Don't skip leg day - it boosts testosterone and overall strength!",
  "Mind-muscle connection is key. Focus on the muscle you're working.",
  "Rest 2-3 minutes between heavy compound lifts for maximum strength.",
  "Protein timing matters less than total daily intake. Aim for 1.6-2.2g/kg.",
];

/**
 * Get the user's workout history for AI analysis
 */
async function getUserWorkoutData(userId: string, exerciseId?: string) {
  if (isDemoMode) return [];

  const query = supabase
    .from('exercise_sets')
    .select(`
      *,
      workout_exercise:workout_exercises!inner(
        exercise_id,
        exercise:exercises(*),
        workout:workouts!inner(
          user_id,
          completed_at
        )
      )
    `)
    .eq('workout_exercise.workout.user_id', userId)
    .not('workout_exercise.workout.completed_at', 'is', null)
    .order('completed_at', { ascending: false })
    .limit(100);

  if (exerciseId) {
    query.eq('workout_exercise.exercise_id', exerciseId);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching workout data:', error);
    return [];
  }

  return data || [];
}

/**
 * Format workout data for AI prompt
 */
function formatWorkoutDataForAI(sets: ExerciseSet[], _exercise: Exercise) {
  const recentSets = sets.slice(0, 20);

  return recentSets.map((set, index) => ({
    session: Math.floor(index / 3) + 1,
    weight_kg: set.weight_kg,
    reps: set.reps,
    rpe: set.rpe || 'unknown',
    was_failure: set.is_failure,
  }));
}

/**
 * Generate AI recommendation for a specific exercise
 */
export async function getExerciseRecommendation(
  userId: string,
  exercise: Exercise
): Promise<AIRecommendation | null> {
  // Demo/placeholder response
  if (!isAIEnabled || isDemoMode) {
    await new Promise((r) => setTimeout(r, 800)); // Simulate loading
    return {
      id: crypto.randomUUID(),
      user_id: userId,
      exercise_id: exercise.id,
      exercise,
      recommended_weight_kg: 60,
      recommended_reps: 10,
      recommended_sets: 4,
      reasoning: `Based on typical progression, aim for 4 sets of 10 reps at 60kg for ${exercise.name}. Focus on controlled form and full range of motion.`,
      confidence: 0.75,
      created_at: new Date().toISOString(),
    };
  }

  try {
    const workoutData = await getUserWorkoutData(userId, exercise.id);

    if (workoutData.length === 0) {
      return {
        id: crypto.randomUUID(),
        user_id: userId,
        exercise_id: exercise.id,
        exercise,
        recommended_weight_kg: 20,
        recommended_reps: 10,
        recommended_sets: 3,
        reasoning: "This is your first time logging this exercise. Start with a moderate weight to assess your strength. Focus on proper form for the first few sessions.",
        confidence: 0.5,
        created_at: new Date().toISOString(),
      };
    }

    const formattedData = formatWorkoutDataForAI(workoutData as unknown as ExerciseSet[], exercise);

    const prompt = `You are an expert personal trainer analyzing workout data. Based on the following recent performance data for "${exercise.name}" (${exercise.muscle_group}), provide specific recommendations for the next session.

Recent Performance (most recent first):
${JSON.stringify(formattedData, null, 2)}

Consider:
1. Progressive overload principles
2. Recovery needs (look at RPE and failure indicators)
3. Consistency in performance
4. Plateau detection (same weight/reps for 3+ sessions)

Respond in this exact JSON format only, no other text:
{
  "recommended_weight_kg": <number>,
  "recommended_reps": <number>,
  "recommended_sets": <number>,
  "reasoning": "<2-3 sentences explaining your recommendation like a personal trainer>",
  "confidence": <0.0-1.0>
}`;

    const response = await openai!.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        {
          role: 'system',
          content: 'You are a knowledgeable, encouraging personal trainer. Provide specific, actionable advice. Always respond with valid JSON only.',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 500,
    });

    const content = response.choices[0]?.message?.content?.trim();
    if (!content) throw new Error('No response from AI');

    const recommendation = JSON.parse(content);

    const aiRecommendation: AIRecommendation = {
      id: crypto.randomUUID(),
      user_id: userId,
      exercise_id: exercise.id,
      exercise,
      recommended_weight_kg: recommendation.recommended_weight_kg,
      recommended_reps: recommendation.recommended_reps,
      recommended_sets: recommendation.recommended_sets,
      reasoning: recommendation.reasoning,
      confidence: recommendation.confidence,
      created_at: new Date().toISOString(),
    };

    // Save to database (non-blocking)
    supabase.from('ai_recommendations').insert({
      user_id: userId,
      exercise_id: exercise.id,
      recommended_weight_kg: aiRecommendation.recommended_weight_kg,
      recommended_reps: aiRecommendation.recommended_reps,
      recommended_sets: aiRecommendation.recommended_sets,
      reasoning: aiRecommendation.reasoning,
      confidence: aiRecommendation.confidence,
    });

    return aiRecommendation;

  } catch (error) {
    console.error('AI recommendation error:', error);
    return null;
  }
}

/**
 * Detect plateaus in exercise performance
 */
export async function detectPlateaus(userId: string): Promise<PlateauWarning[]> {
  if (isDemoMode || !isAIEnabled) {
    return [
      {
        exercise_name: 'Bench Press',
        weeks_stagnant: 3,
        suggestion: 'deload',
        details: 'Your bench press has been at 80kg for 3 weeks. Consider a deload week or try pause reps to break through.',
      },
    ];
  }

  try {
    const workoutData = await getUserWorkoutData(userId);
    const plateaus: PlateauWarning[] = [];

    const exerciseGroups = new Map<string, ExerciseSet[]>();

    for (const set of workoutData) {
      const exerciseId = (set as { workout_exercise: { exercise_id: string } }).workout_exercise.exercise_id;
      if (!exerciseGroups.has(exerciseId)) {
        exerciseGroups.set(exerciseId, []);
      }
      exerciseGroups.get(exerciseId)!.push(set as unknown as ExerciseSet);
    }

    for (const [, sets] of exerciseGroups) {
      if (sets.length < 9) continue;

      const sessions: number[][] = [];
      for (let i = 0; i < sets.length; i += 3) {
        const sessionSets = sets.slice(i, i + 3);
        const avgWeight = sessionSets.reduce((sum, s) => sum + s.weight_kg, 0) / sessionSets.length;
        sessions.push([avgWeight]);
      }

      if (sessions.length >= 3) {
        const last3 = sessions.slice(0, 3);
        const weights = last3.map(s => s[0]);
        const allSame = weights.every(w => Math.abs(w - weights[0]) < 1);

        if (allSame) {
          const exerciseName = ((sets[0] as unknown as { workout_exercise: { exercise: { name: string } } }).workout_exercise.exercise).name;

          plateaus.push({
            exercise_name: exerciseName,
            weeks_stagnant: 3,
            suggestion: 'deload',
            details: `Your ${exerciseName} has plateaued at ${weights[0]}kg for 3 sessions. Consider a deload week or switching to a variation.`,
          });
        }
      }
    }

    return plateaus;

  } catch (error) {
    console.error('Plateau detection error:', error);
    return [];
  }
}

/**
 * Generate weekly coaching summary
 */
export async function generateWeeklySummary(userId: string): Promise<CoachingSummary | null> {
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  // Demo/placeholder response
  if (!isAIEnabled || isDemoMode) {
    await new Promise((r) => setTimeout(r, 1000));
    return {
      id: crypto.randomUUID(),
      user_id: userId,
      week_start: weekAgo.toISOString().split('T')[0],
      summary: "Great week of training! You completed 3 workouts and made solid progress on your compound lifts. Your consistency is paying off.",
      highlights: [
        "Hit a new PR on Squat - 100kg x 5!",
        "Completed all planned workouts",
        "Improved mind-muscle connection on isolation exercises",
      ],
      areas_to_improve: [
        "Add more direct arm work",
        "Consider increasing training frequency",
      ],
      plateau_warnings: await detectPlateaus(userId),
      next_week_focus: "Focus on progressive overload for your big 3 lifts. Try adding 2.5kg to each compound movement.",
      created_at: new Date().toISOString(),
    };
  }

  try {
    const { data: workouts, error } = await supabase
      .from('workouts')
      .select(`
        *,
        workout_exercises(
          *,
          exercise:exercises(*),
          exercise_sets(*)
        )
      `)
      .eq('user_id', userId)
      .not('completed_at', 'is', null)
      .gte('completed_at', weekAgo.toISOString())
      .order('completed_at', { ascending: false });

    if (error) throw error;

    if (!workouts || workouts.length === 0) {
      return {
        id: crypto.randomUUID(),
        user_id: userId,
        week_start: weekAgo.toISOString().split('T')[0],
        summary: "You didn't log any workouts this week. Remember, consistency is key to progress! Try to get at least 3 sessions in next week.",
        highlights: [],
        areas_to_improve: ['Workout consistency'],
        plateau_warnings: [],
        next_week_focus: 'Focus on building a consistent workout routine. Start with 3 days per week.',
        created_at: new Date().toISOString(),
      };
    }

    const totalWorkouts = workouts.length;
    const totalSets = workouts.reduce((sum, w) =>
      sum + (w.workout_exercises?.reduce((s: number, we: { exercise_sets: unknown[] }) =>
        s + (we.exercise_sets?.length || 0), 0) || 0), 0);
    const totalVolume = workouts.reduce((sum, w) =>
      sum + (w.workout_exercises?.reduce((s: number, we: { exercise_sets: Array<{ weight_kg: number; reps: number }> }) =>
        s + (we.exercise_sets?.reduce((v, set) =>
          v + (set.weight_kg * set.reps), 0) || 0), 0) || 0), 0);

    const plateaus = await detectPlateaus(userId);

    const prompt = `You are a supportive personal trainer reviewing a client's weekly workout performance.

This week's stats:
- Total workouts: ${totalWorkouts}
- Total sets completed: ${totalSets}
- Total volume: ${Math.round(totalVolume)} kg
- Plateau warnings: ${plateaus.length > 0 ? plateaus.map(p => p.exercise_name).join(', ') : 'None'}

Workout details:
${workouts.map(w => `- ${w.name}: ${w.workout_exercises?.length || 0} exercises, ${w.duration_minutes || '?'} minutes`).join('\n')}

Provide a weekly summary in this exact JSON format:
{
  "summary": "<2-3 encouraging sentences summarizing the week>",
  "highlights": ["<achievement 1>", "<achievement 2>"],
  "areas_to_improve": ["<area 1>", "<area 2>"],
  "next_week_focus": "<specific recommendation for next week>"
}`;

    const response = await openai!.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        {
          role: 'system',
          content: 'You are an encouraging, knowledgeable personal trainer. Be specific and motivating. Always respond with valid JSON only.',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 500,
    });

    const content = response.choices[0]?.message?.content?.trim();
    if (!content) throw new Error('No response from AI');

    const summary = JSON.parse(content);

    const coachingSummary: CoachingSummary = {
      id: crypto.randomUUID(),
      user_id: userId,
      week_start: weekAgo.toISOString().split('T')[0],
      summary: summary.summary,
      highlights: summary.highlights || [],
      areas_to_improve: summary.areas_to_improve || [],
      plateau_warnings: plateaus,
      next_week_focus: summary.next_week_focus,
      created_at: new Date().toISOString(),
    };

    // Save to database (non-blocking)
    supabase.from('coaching_summaries').insert({
      user_id: userId,
      week_start: coachingSummary.week_start,
      summary: coachingSummary.summary,
      highlights: coachingSummary.highlights,
      areas_to_improve: coachingSummary.areas_to_improve,
      plateau_warnings: coachingSummary.plateau_warnings,
      next_week_focus: coachingSummary.next_week_focus,
    });

    return coachingSummary;

  } catch (error) {
    console.error('Weekly summary error:', error);
    return null;
  }
}

/**
 * Get quick AI tip for motivation
 */
export async function getMotivationalTip(): Promise<string> {
  if (!isAIEnabled || isDemoMode) {
    return DEMO_TIPS[Math.floor(Math.random() * DEMO_TIPS.length)];
  }

  try {
    const response = await openai!.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: 'You are an encouraging personal trainer. Give a single short (1-2 sentences) motivational tip about fitness, nutrition, or recovery.',
        },
        { role: 'user', content: 'Give me a quick tip for today.' },
      ],
      temperature: 0.9,
      max_tokens: 100,
    });

    return response.choices[0]?.message?.content?.trim() || DEMO_TIPS[0];

  } catch {
    return DEMO_TIPS[Math.floor(Math.random() * DEMO_TIPS.length)];
  }
}

/**
 * Ask the AI coach a question
 */
export async function askCoach(userId: string, question: string): Promise<string> {
  if (!isAIEnabled || isDemoMode) {
    await new Promise((r) => setTimeout(r, 1000));

    const responses: Record<string, string> = {
      plateau: "To break through a plateau, try changing your rep ranges, adding pause reps, or taking a deload week. Sometimes your body just needs a new stimulus to keep adapting!",
      eat: "For muscle building, aim for 1.6-2.2g of protein per kg of bodyweight. Eat a balanced meal with carbs and protein 2-3 hours before training for optimal energy.",
      rest: "Most people benefit from 3-5 training days per week with 1-2 rest days. Listen to your body - if you're constantly sore or tired, you might need more recovery time.",
      grow: "Muscle growth requires progressive overload, adequate protein (1.6-2.2g/kg), and sufficient sleep (7-9 hours). Be patient - visible changes take 8-12 weeks of consistent training.",
    };

    const lowerQ = question.toLowerCase();
    for (const [key, response] of Object.entries(responses)) {
      if (lowerQ.includes(key)) return response;
    }

    return "That's a great question! Focus on consistency with your training, eat enough protein, get quality sleep, and trust the process. Progressive overload over time is the key to results.";
  }

  try {
    const workoutData = await getUserWorkoutData(userId);
    const recentExercises = [...new Set(
      workoutData.slice(0, 20).map((s) =>
        ((s as unknown as { workout_exercise: { exercise: { name: string } } }).workout_exercise.exercise).name
      )
    )];

    const prompt = `You are a knowledgeable personal trainer helping a client.

Client's recent exercises: ${recentExercises.join(', ') || 'None logged yet'}

Client's question: ${question}

Provide a helpful, specific answer in 2-4 sentences.`;

    const response = await openai!.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        {
          role: 'system',
          content: 'You are a friendly, knowledgeable personal trainer. Provide practical, evidence-based advice. Be encouraging but honest.',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 300,
    });

    return response.choices[0]?.message?.content?.trim() || "I'm not sure about that. Try rephrasing your question.";

  } catch (error) {
    console.error('Ask coach error:', error);
    return "Sorry, I'm having trouble connecting right now. Please try again in a moment.";
  }
}
