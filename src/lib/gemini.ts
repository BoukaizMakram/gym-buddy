import {
  AggregatedData,
  AITip,
  TipType,
  UserFitnessProfile,
  PlannedDay,
  PlannedExercise,
  BodyScanAnalysis,
  Exercise,
} from './firestore-schema';
import { generateExerciseId, getWeekStartDate } from './workout-plans';

// ============================================
// GEMINI API CONFIGURATION
// ============================================

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
// Using Gemini 2.5 Flash - fast and high quality
const GEMINI_MODEL = 'models/gemini-2.5-flash';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/${GEMINI_MODEL}:generateContent`;
const API_TIMEOUT = 30000; // 30 seconds

// ============================================
// TYPES
// ============================================

interface GeminiTipResponse {
  type: TipType;
  title: string;
  summary: string;
  detailedAnalysis: string;
  exerciseName?: string;
  priority: number;
  confidence: number;
}

interface GeminiAPIResponse {
  candidates: Array<{
    content: {
      parts: Array<{
        text: string;
      }>;
    };
  }>;
}

// ============================================
// HELPER FUNCTIONS
// ============================================

function formatRelativeDate(timestamp: number): string {
  const now = Date.now();
  const diffMs = now - timestamp;
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'today';
  if (diffDays === 1) return 'yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  return `${Math.floor(diffDays / 30)} months ago`;
}

// ============================================
// PROMPT ENGINEERING
// ============================================

export function formatPrompt(data: AggregatedData): string {
  const exerciseSummariesText = data.exerciseSummaries
    .map((ex) => `
- ${ex.exerciseName}: ${ex.totalWorkouts} workouts, avg ${ex.avgWeight}${ex.weightUnit}
  Trend: ${ex.trend}
  Last performed: ${formatRelativeDate(ex.lastWorkout)}`)
    .join('\n');

  return `You are a professional fitness coach. Analyze this workout data and generate 3-4 actionable tips.

User's Recent Activity (Last 30 days):
${exerciseSummariesText}

Total Workouts: ${data.totalWorkouts}
Unique Exercises: ${data.uniqueExercises}

Generate 3-4 tips from these categories:
1. Progressive Overload: Specific weight/rep increases
2. Form/Technique: Exercise-specific cues
3. Recovery: Rest day recommendations
4. Exercise Variety: New exercise suggestions

Return ONLY a JSON array. No markdown, no explanations, just the JSON array.

Format:
[
  {
    "type": "progressive_overload",
    "title": "Short title (max 50 chars)",
    "summary": "Brief summary (max 80 chars)",
    "detailedAnalysis": "2-3 short paragraphs",
    "exerciseName": "Exercise name or null",
    "priority": 3,
    "confidence": 85
  }
]

Rules:
- type must be: progressive_overload, form_technique, recovery_rest, or exercise_variety
- priority: 1-5
- confidence: 0-100
- Keep all text concise
- Return ONLY the JSON array, nothing else`;
}

// ============================================
// API CALLS
// ============================================

async function callGeminiAPI(prompt: string, modelName: string = GEMINI_MODEL): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT);

  // Model name already includes 'models/' prefix
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/${modelName}:generateContent`;

  try {
    const response = await fetch(`${endpoint}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: prompt,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 4096,
          candidateCount: 1,
          topP: 0.95,
        },
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Gemini API Error Response:', errorText);

      if (response.status === 429) {
        throw new Error('Daily analysis limit reached. Please try again tomorrow.');
      }
      if (response.status === 404) {
        throw new Error(`Gemini API not found. Please enable the Generative Language API in Google Cloud Console.`);
      }
      if (response.status === 403) {
        throw new Error(`API key permission denied. Please check your API key settings in Google Cloud Console.`);
      }
      throw new Error(`Gemini API error (${response.status}): ${errorText}`);
    }

    const data: GeminiAPIResponse = await response.json();

    if (!data.candidates || data.candidates.length === 0) {
      throw new Error('No response from Gemini API');
    }

    return data.candidates[0].content.parts[0].text;
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        throw new Error('Request timeout. Please try again.');
      }
      throw error;
    }
    throw new Error('Failed to connect to Gemini API');
  }
}

// ============================================
// RESPONSE PARSING
// ============================================

export function parseGeminiResponse(responseText: string): GeminiTipResponse[] {
  try {
    // Try to extract JSON array from response
    // Sometimes the response might have markdown code blocks
    let jsonText = responseText.trim();

    // Remove markdown code blocks if present
    if (jsonText.includes('```json')) {
      const match = jsonText.match(/```json\s*([\s\S]*?)\s*```/);
      if (match && match[1]) {
        jsonText = match[1].trim();
      }
    } else if (jsonText.includes('```')) {
      const match = jsonText.match(/```\s*([\s\S]*?)\s*```/);
      if (match && match[1]) {
        jsonText = match[1].trim();
      }
    }

    // Try to fix common JSON issues
    // If JSON is incomplete, try to close it
    if (!jsonText.endsWith(']')) {
      // Count opening brackets
      const openBrackets = (jsonText.match(/\[/g) || []).length;
      const closeBrackets = (jsonText.match(/\]/g) || []).length;
      const openBraces = (jsonText.match(/\{/g) || []).length;
      const closeBraces = (jsonText.match(/\}/g) || []).length;

      // Add missing closing brackets
      for (let i = 0; i < openBraces - closeBraces; i++) {
        jsonText += '}';
      }
      for (let i = 0; i < openBrackets - closeBrackets; i++) {
        jsonText += ']';
      }
    }

    const parsed = JSON.parse(jsonText);

    if (!Array.isArray(parsed)) {
      throw new Error('Response is not an array');
    }

    // Validate each tip
    const validTips = parsed.filter((tip) => {
      return (
        tip &&
        typeof tip === 'object' &&
        ['progressive_overload', 'form_technique', 'recovery_rest', 'exercise_variety'].includes(tip.type) &&
        typeof tip.title === 'string' &&
        typeof tip.summary === 'string' &&
        typeof tip.detailedAnalysis === 'string' &&
        typeof tip.priority === 'number' &&
        typeof tip.confidence === 'number' &&
        tip.priority >= 1 &&
        tip.priority <= 5 &&
        tip.confidence >= 0 &&
        tip.confidence <= 100
      );
    });

    if (validTips.length === 0) {
      throw new Error('No valid tips in response');
    }

    return validTips as GeminiTipResponse[];
  } catch (error) {
    console.error('Failed to parse Gemini response:', error);
    console.error('Response text:', responseText);
    throw new Error('Invalid response format from Gemini API');
  }
}

// ============================================
// MAIN FUNCTION
// ============================================

export async function generateTips(aggregatedData: AggregatedData): Promise<Partial<AITip>[]> {
  // Check if online
  if (!navigator.onLine) {
    throw new Error('No internet connection. Analysis requires network access.');
  }

  // Build prompt
  const prompt = formatPrompt(aggregatedData);

  // Try multiple models in order of preference (based on your available models)
  const modelsToTry = [
    'models/gemini-2.5-flash',      // Fast and good quality
    'models/gemini-flash-latest',   // Latest flash version
    'models/gemini-2.0-flash',      // Stable 2.0
    'models/gemini-2.5-pro',        // Highest quality
    'models/gemini-pro-latest',     // Latest pro version
  ];
  let responseText: string | null = null;
  let lastError: Error | null = null;

  for (const model of modelsToTry) {
    try {
      console.log(`Trying model: ${model}`);
      responseText = await callGeminiAPI(prompt, model);
      console.log(`✅ Success with model: ${model}`);
      break; // Success, exit loop
    } catch (error) {
      console.warn(`❌ Model ${model} failed:`, error instanceof Error ? error.message : error);
      lastError = error as Error;
      // Continue to next model
    }
  }

  if (!responseText) {
    // List models endpoint for debugging
    console.error('All models failed. You can check available models at:');
    console.error(`https://generativelanguage.googleapis.com/v1beta/models?key=${GEMINI_API_KEY.substring(0, 10)}...`);
    throw new Error(`All models failed. Last error: ${lastError?.message || 'Unknown error'}. Try visiting Google AI Studio (https://aistudio.google.com) to get a fresh API key.`);
  }

  // Parse response
  const geminiTips = parseGeminiResponse(responseText);

  // Convert to AITip format (without IDs and timestamps - those will be added when saving)
  const now = Date.now();
  const sevenDaysLater = now + 7 * 24 * 60 * 60 * 1000;

  return geminiTips.map((tip) => {
    // Find matching exercise ID if exerciseName is provided
    const matchingExercise = tip.exerciseName
      ? aggregatedData.exerciseSummaries.find(
          (ex) => ex.exerciseName.toLowerCase() === tip.exerciseName?.toLowerCase()
        )
      : undefined;

    return {
      type: tip.type,
      title: tip.title,
      summary: tip.summary,
      detailedAnalysis: tip.detailedAnalysis,
      exerciseId: matchingExercise?.exerciseId,
      exerciseName: tip.exerciseName,
      confidence: tip.confidence,
      priority: tip.priority,
      isRead: false,
      isDismissed: false,
      createdAt: now,
      expiresAt: sevenDaysLater,
    };
  });
}

// ============================================
// WORKOUT PLAN GENERATION
// ============================================

interface GeminiExerciseResponse {
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  targetSets: number;
  targetReps: string;
  reasoning?: string;
}

interface GeminiDayResponse {
  dayOfWeek: number;
  isRestDay: boolean;
  exercises: GeminiExerciseResponse[];
}

function formatWorkoutPlanPrompt(
  fitnessProfile: UserFitnessProfile,
  availableExercises: Exercise[],
  workoutHistory?: AggregatedData,
  bodyScanFocusAreas?: string[]
): string {
  const goalDescriptions: Record<string, string> = {
    build_muscle: 'building muscle mass through hypertrophy training',
    lose_weight: 'fat loss while preserving muscle through high-intensity training',
    maintain: 'maintaining current fitness level with balanced training',
    strength: 'increasing maximal strength through progressive overload',
    endurance: 'improving muscular and cardiovascular endurance',
  };

  const experienceDescriptions: Record<string, string> = {
    beginner: 'new to weight training, focus on fundamental movements and proper form',
    intermediate: 'has 6+ months experience, can handle moderate volume and intensity',
    advanced: 'experienced lifter who can handle high volume and complex movements',
  };

  let historyContext = '';
  if (workoutHistory && workoutHistory.exerciseSummaries.length > 0) {
    historyContext = `
Recent workout history (last 30 days):
${workoutHistory.exerciseSummaries.map(ex => `- ${ex.exerciseName}: ${ex.totalWorkouts} sessions, trend: ${ex.trend}`).join('\n')}
`;
  }

  let focusAreasContext = '';
  if (bodyScanFocusAreas && bodyScanFocusAreas.length > 0) {
    focusAreasContext = `
Body scan identified focus areas: ${bodyScanFocusAreas.join(', ')}
Prioritize exercises that target these areas.
`;
  }

  // Group exercises by muscle group for better AI understanding
  const exercisesByGroup: Record<string, { id: string; name: string; difficulty: string }[]> = {};
  availableExercises.forEach(ex => {
    if (!exercisesByGroup[ex.muscleGroup]) {
      exercisesByGroup[ex.muscleGroup] = [];
    }
    exercisesByGroup[ex.muscleGroup].push({
      id: ex.id,
      name: ex.name,
      difficulty: ex.difficulty,
    });
  });

  const exerciseListText = Object.entries(exercisesByGroup)
    .map(([group, exercises]) => {
      return `${group.toUpperCase()}:\n${exercises.map(e => `  - id: "${e.id}", name: "${e.name}", difficulty: ${e.difficulty}`).join('\n')}`;
    })
    .join('\n\n');

  return `You are an expert fitness coach. Create a personalized weekly workout plan.

User Profile:
- Weight: ${fitnessProfile.weight} ${fitnessProfile.weightUnit}
- Height: ${fitnessProfile.height} ${fitnessProfile.heightUnit}
- Gender: ${fitnessProfile.gender === 'prefer_not_to_say' ? 'not specified' : fitnessProfile.gender}
- Primary Goal: ${goalDescriptions[fitnessProfile.primaryGoal]}
- Experience Level: ${experienceDescriptions[fitnessProfile.experienceLevel]}
- Available Days: ${fitnessProfile.workoutFrequency} days per week
${historyContext}${focusAreasContext}

AVAILABLE EXERCISES (YOU MUST ONLY USE THESE):
${exerciseListText}

Create a ${fitnessProfile.workoutFrequency}-day workout plan for this week (Sunday=0 to Saturday=6).
Assign rest days strategically based on the workout frequency.

CRITICAL: You MUST use the exact exerciseId and exerciseName from the list above. Do NOT invent new exercises.

Return ONLY a JSON array with 7 days. No markdown, no explanations.

Format:
[
  {
    "dayOfWeek": 0,
    "isRestDay": true,
    "exercises": []
  },
  {
    "dayOfWeek": 1,
    "isRestDay": false,
    "exercises": [
      {
        "exerciseId": "barbell-bench-press",
        "exerciseName": "Barbell Bench Press",
        "muscleGroup": "chest",
        "targetSets": 4,
        "targetReps": "8-12",
        "reasoning": "Compound movement for overall chest development"
      }
    ]
  }
]

Rules:
- ONLY use exercises from the AVAILABLE EXERCISES list above
- Use the exact exerciseId from the list
- targetReps should be a range like "8-12" or single number like "15"
- Include 3-6 exercises per training day depending on experience level
- Balance muscle groups across the week
- For beginners: focus on compound movements and beginner difficulty
- For intermediate/advanced: include isolation exercises and higher difficulty
- Return ONLY the JSON array`;
}

export async function generateWeeklyRoutine(
  fitnessProfile: UserFitnessProfile,
  availableExercises: Exercise[],
  workoutHistory?: AggregatedData,
  bodyScanAnalysis?: BodyScanAnalysis
): Promise<PlannedDay[]> {
  if (!navigator.onLine) {
    throw new Error('No internet connection. Plan generation requires network access.');
  }

  if (!availableExercises || availableExercises.length === 0) {
    throw new Error('No exercises available. Please try again later.');
  }

  const prompt = formatWorkoutPlanPrompt(
    fitnessProfile,
    availableExercises,
    workoutHistory,
    bodyScanAnalysis?.focusAreas
  );

  const modelsToTry = [
    'models/gemini-2.5-flash',
    'models/gemini-flash-latest',
    'models/gemini-2.0-flash',
  ];

  let responseText: string | null = null;
  let lastError: Error | null = null;

  for (const model of modelsToTry) {
    try {
      responseText = await callGeminiAPI(prompt, model);
      break;
    } catch (error) {
      lastError = error as Error;
    }
  }

  if (!responseText) {
    throw new Error(`Failed to generate workout plan: ${lastError?.message || 'Unknown error'}`);
  }

  // Parse the response
  const parsedDays = parseWorkoutPlanResponse(responseText);

  // Create lookup map for exercises
  const exerciseMap = new Map(availableExercises.map(e => [e.id, e]));
  const exerciseNameMap = new Map(availableExercises.map(e => [e.name.toLowerCase(), e]));

  // Convert to PlannedDay format with proper dates
  const weekStart = getWeekStartDate();

  return parsedDays.map((day) => {
    const date = new Date(weekStart);
    date.setDate(date.getDate() + day.dayOfWeek);

    const exercises: PlannedExercise[] = [];
    day.exercises.forEach((ex, exIndex) => {
      // Try to find the exercise by ID first, then by name
      let matchedExercise = exerciseMap.get(ex.exerciseId);
      if (!matchedExercise) {
        matchedExercise = exerciseNameMap.get(ex.exerciseName.toLowerCase());
      }

      // Skip if exercise not found in our database
      if (!matchedExercise) {
        console.warn(`Exercise not found: ${ex.exerciseId} / ${ex.exerciseName}`);
        return;
      }

      exercises.push({
        id: generateExerciseId(),
        exerciseId: matchedExercise.id,
        exerciseName: matchedExercise.name,
        muscleGroup: matchedExercise.muscleGroup,
        targetSets: ex.targetSets,
        targetReps: ex.targetReps,
        isCompleted: false,
        order: exIndex,
        addedBy: 'ai' as const,
        aiReasoning: ex.reasoning,
      });
    });

    return {
      dayOfWeek: day.dayOfWeek as PlannedDay['dayOfWeek'],
      date: date.getTime(),
      isRestDay: day.isRestDay,
      exercises,
    };
  });
}

function parseWorkoutPlanResponse(responseText: string): GeminiDayResponse[] {
  try {
    let jsonText = responseText.trim();

    // Remove markdown code blocks if present
    if (jsonText.includes('```json')) {
      const match = jsonText.match(/```json\s*([\s\S]*?)\s*```/);
      if (match && match[1]) {
        jsonText = match[1].trim();
      }
    } else if (jsonText.includes('```')) {
      const match = jsonText.match(/```\s*([\s\S]*?)\s*```/);
      if (match && match[1]) {
        jsonText = match[1].trim();
      }
    }

    // Try to fix incomplete JSON
    if (!jsonText.endsWith(']')) {
      const openBrackets = (jsonText.match(/\[/g) || []).length;
      const closeBrackets = (jsonText.match(/\]/g) || []).length;
      const openBraces = (jsonText.match(/\{/g) || []).length;
      const closeBraces = (jsonText.match(/\}/g) || []).length;

      for (let i = 0; i < openBraces - closeBraces; i++) {
        jsonText += '}';
      }
      for (let i = 0; i < openBrackets - closeBrackets; i++) {
        jsonText += ']';
      }
    }

    const parsed = JSON.parse(jsonText);

    if (!Array.isArray(parsed)) {
      throw new Error('Response is not an array');
    }

    // Validate and filter valid days
    const validDays = parsed.filter((day): day is GeminiDayResponse => {
      return (
        day &&
        typeof day === 'object' &&
        typeof day.dayOfWeek === 'number' &&
        day.dayOfWeek >= 0 &&
        day.dayOfWeek <= 6 &&
        typeof day.isRestDay === 'boolean' &&
        Array.isArray(day.exercises)
      );
    });

    if (validDays.length !== 7) {
      // Fill in missing days as rest days
      const existingDays = new Set(validDays.map(d => d.dayOfWeek));
      for (let i = 0; i < 7; i++) {
        if (!existingDays.has(i)) {
          validDays.push({
            dayOfWeek: i,
            isRestDay: true,
            exercises: [],
          });
        }
      }
    }

    // Sort by day of week
    validDays.sort((a, b) => a.dayOfWeek - b.dayOfWeek);

    return validDays;
  } catch (error) {
    console.error('Failed to parse workout plan response:', error);
    console.error('Response text:', responseText);
    throw new Error('Invalid response format from AI');
  }
}

// ============================================
// BODY SCAN ANALYSIS (Vision API)
// ============================================

interface GeminiBodyScanResponse {
  focusAreas: string[];
  suggestedExercises: Array<{
    exerciseId: string;
    exerciseName: string;
    reason: string;
    priority: 'high' | 'medium' | 'low';
  }>;
}

export async function analyzeBodyImage(
  imageBase64: string,
  availableExercises: Exercise[]
): Promise<BodyScanAnalysis> {
  if (!navigator.onLine) {
    throw new Error('No internet connection. Body scan requires network access.');
  }

  if (!availableExercises || availableExercises.length === 0) {
    throw new Error('No exercises available. Please try again later.');
  }

  // Group exercises by muscle group
  const exercisesByGroup: Record<string, { id: string; name: string }[]> = {};
  availableExercises.forEach(ex => {
    if (!exercisesByGroup[ex.muscleGroup]) {
      exercisesByGroup[ex.muscleGroup] = [];
    }
    exercisesByGroup[ex.muscleGroup].push({
      id: ex.id,
      name: ex.name,
    });
  });

  const exerciseListText = Object.entries(exercisesByGroup)
    .map(([group, exercises]) => {
      return `${group.toUpperCase()}:\n${exercises.map(e => `  - id: "${e.id}", name: "${e.name}"`).join('\n')}`;
    })
    .join('\n\n');

  const prompt = `You are a professional fitness coach analyzing a person's physique to recommend targeted exercises.

Analyze this image and identify:
1. Areas that could benefit from targeted training
2. Muscle groups that appear underdeveloped relative to others
3. Postural considerations that exercise could address

AVAILABLE EXERCISES (YOU MUST ONLY USE THESE):
${exerciseListText}

Based on your analysis, suggest 4-6 exercises from the list above that would be most beneficial.

CRITICAL: You MUST use the exact exerciseId and exerciseName from the AVAILABLE EXERCISES list. Do NOT suggest exercises that are not in the list.

Return ONLY a JSON object. No markdown, no explanations.

Format:
{
  "focusAreas": ["Upper back", "Core stability", "Shoulder mobility"],
  "suggestedExercises": [
    {
      "exerciseId": "face-pulls",
      "exerciseName": "Face Pulls",
      "reason": "Strengthens rear deltoids and improves shoulder posture",
      "priority": "high"
    }
  ]
}

Rules:
- ONLY use exercises from the AVAILABLE EXERCISES list
- Use the exact exerciseId and exerciseName from the list
- focusAreas should be 2-4 specific areas
- suggestedExercises should be 4-6 exercises
- priority must be "high", "medium", or "low"
- Be encouraging and constructive in your reasoning
- Focus on balanced development and injury prevention
- Return ONLY the JSON object`;

  const modelsToTry = [
    'models/gemini-2.5-flash',
    'models/gemini-2.0-flash',
    'models/gemini-pro-vision',
  ];

  let responseText: string | null = null;
  let lastError: Error | null = null;

  for (const model of modelsToTry) {
    try {
      responseText = await callGeminiVisionAPI(prompt, imageBase64, model);
      break;
    } catch (error) {
      console.warn(`Vision model ${model} failed:`, error);
      lastError = error as Error;
    }
  }

  if (!responseText) {
    throw new Error(`Failed to analyze image: ${lastError?.message || 'Unknown error'}`);
  }

  // Parse the response
  const analysis = parseBodyScanResponse(responseText);

  // Create lookup maps
  const exerciseMap = new Map(availableExercises.map(e => [e.id, e]));
  const exerciseNameMap = new Map(availableExercises.map(e => [e.name.toLowerCase(), e]));

  // Match exercises to our database
  const matchedExercises = analysis.suggestedExercises
    .map(ex => {
      let matchedExercise = exerciseMap.get(ex.exerciseId);
      if (!matchedExercise) {
        matchedExercise = exerciseNameMap.get(ex.exerciseName.toLowerCase());
      }

      if (!matchedExercise) {
        console.warn(`Body scan exercise not found: ${ex.exerciseId} / ${ex.exerciseName}`);
        return null;
      }

      return {
        exerciseId: matchedExercise.id,
        exerciseName: matchedExercise.name,
        reason: ex.reason,
        priority: ex.priority,
      };
    })
    .filter((ex): ex is NonNullable<typeof ex> => ex !== null);

  return {
    id: `scan_${Date.now()}`,
    analyzedAt: Date.now(),
    focusAreas: analysis.focusAreas,
    suggestedExercises: matchedExercises,
  };
}

async function callGeminiVisionAPI(prompt: string, imageBase64: string, modelName: string): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT);

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/${modelName}:generateContent`;

  try {
    const response = await fetch(`${endpoint}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: 'image/jpeg',
                  data: imageBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 2048,
          candidateCount: 1,
        },
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Vision API error (${response.status}): ${errorText}`);
    }

    const data: GeminiAPIResponse = await response.json();

    if (!data.candidates || data.candidates.length === 0) {
      throw new Error('No response from Vision API');
    }

    return data.candidates[0].content.parts[0].text;
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Request timeout. Please try again.');
    }
    throw error;
  }
}

function parseBodyScanResponse(responseText: string): GeminiBodyScanResponse {
  try {
    let jsonText = responseText.trim();

    // Remove markdown code blocks if present
    if (jsonText.includes('```json')) {
      const match = jsonText.match(/```json\s*([\s\S]*?)\s*```/);
      if (match && match[1]) {
        jsonText = match[1].trim();
      }
    } else if (jsonText.includes('```')) {
      const match = jsonText.match(/```\s*([\s\S]*?)\s*```/);
      if (match && match[1]) {
        jsonText = match[1].trim();
      }
    }

    const parsed = JSON.parse(jsonText);

    if (!parsed.focusAreas || !Array.isArray(parsed.focusAreas)) {
      parsed.focusAreas = [];
    }

    if (!parsed.suggestedExercises || !Array.isArray(parsed.suggestedExercises)) {
      throw new Error('Missing suggested exercises');
    }

    return parsed as GeminiBodyScanResponse;
  } catch (error) {
    console.error('Failed to parse body scan response:', error);
    console.error('Response text:', responseText);
    throw new Error('Invalid response format from AI');
  }
}
