# Gym Buddy - AI-Powered Personal Trainer

A premium gym-tracking web app with AI coaching, built with React, Ionic, Supabase, and OpenAI. Designed mobile-first for iOS and ready for native app deployment via Capacitor.

## Features

### Core Functionality
- **User Authentication** - Email/password signup and login via Supabase Auth
- **Subscription System** - Hard paywall with 7-day free trial
- **Workout Tracking** - Log exercises, weights, reps, and sets
- **AI Coach** - Personalized recommendations powered by OpenAI
- **Progress Analytics** - Track your gains and identify plateaus

### AI Coach Capabilities
- Analyzes your workout history
- Recommends exact weights, reps, and sets for each exercise
- Detects plateaus and suggests deloads or volume changes
- Provides weekly coaching summaries
- Answers training, nutrition, and recovery questions

## Tech Stack

- **Frontend**: React 18 + TypeScript + Ionic 7
- **Styling**: Tailwind CSS + iOS-themed components
- **State Management**: Zustand
- **Backend**: Supabase (Auth + PostgreSQL)
- **AI**: OpenAI GPT-4
- **Native Wrapper**: Capacitor 5

## Project Structure

```
gym-buddy/
├── src/
│   ├── pages/           # Main app screens
│   │   ├── HomePage.tsx       # Dashboard with stats
│   │   ├── WorkoutPage.tsx    # Active workout tracking
│   │   ├── CoachPage.tsx      # AI coach chat & insights
│   │   ├── ProfilePage.tsx    # User settings
│   │   ├── LoginPage.tsx      # Authentication
│   │   ├── SignupPage.tsx     # Registration
│   │   └── PaywallPage.tsx    # Subscription screen
│   ├── store/           # Zustand state stores
│   │   ├── authStore.ts       # Auth & subscription state
│   │   └── workoutStore.ts    # Workout tracking state
│   ├── services/        # External API services
│   │   └── aiCoach.ts         # OpenAI integration
│   ├── lib/             # Shared utilities
│   │   └── supabase.ts        # Supabase client & schema
│   ├── types/           # TypeScript definitions
│   │   └── index.ts           # All type definitions
│   ├── styles/          # Global styles
│   │   ├── global.css         # Tailwind + custom CSS
│   │   └── theme.css          # Ionic theme variables
│   ├── App.tsx          # Root component with routing
│   └── main.tsx         # App entry point
├── capacitor.config.ts  # Capacitor configuration
├── tailwind.config.js   # Tailwind configuration
└── package.json         # Dependencies
```

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn
- Supabase account
- OpenAI API key

### 1. Clone & Install

```bash
cd gym-buddy
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env` and fill in your credentials:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_OPENAI_API_KEY=your-openai-key
```

### 3. Set Up Supabase Database

1. Create a new Supabase project
2. Go to SQL Editor
3. Copy and run the SQL schema from `src/lib/supabase.ts`
4. This creates all tables, policies, and default exercises

### 4. Run Development Server

```bash
npm run dev
```

Open http://localhost:3000 in Chrome DevTools with mobile viewport enabled.

## Building for iOS

### 1. Build the Web App

```bash
npm run build
```

### 2. Add iOS Platform

```bash
npx cap add ios
npx cap sync
```

### 3. Open in Xcode

```bash
npx cap open ios
```

### 4. Configure App

1. Set your Team in Signing & Capabilities
2. Configure your Bundle Identifier
3. Add In-App Purchase capability for subscriptions

## Key Components

### AuthStore (`src/store/authStore.ts`)
Manages authentication state and subscription status using Zustand.

```typescript
// Usage
const { user, signIn, signOut, subscription } = useAuthStore();
const hasAccess = useHasActiveSubscription();
```

### WorkoutStore (`src/store/workoutStore.ts`)
Handles active workout state and history.

```typescript
// Usage
const { startWorkout, addSet, completeWorkout } = useWorkoutStore();
```

### AI Coach Service (`src/services/aiCoach.ts`)
Integrates with OpenAI for personalized recommendations.

```typescript
// Get exercise recommendation
const rec = await getExerciseRecommendation(userId, exercise);

// Generate weekly summary
const summary = await generateWeeklySummary(userId);

// Chat with coach
const response = await askCoach(userId, "How do I break through my plateau?");
```

## Database Schema

### Tables
- `profiles` - User data (extends Supabase Auth)
- `subscriptions` - Subscription status and billing
- `exercises` - Built-in and custom exercises
- `workouts` - Workout sessions
- `workout_exercises` - Exercises within a workout
- `exercise_sets` - Individual sets with weight/reps
- `ai_recommendations` - Stored AI suggestions
- `coaching_summaries` - Weekly AI insights

### Row Level Security
All tables have RLS policies ensuring users can only access their own data.

## Customization

### Adding New Exercises
Add to the default exercises in `src/lib/supabase.ts` or create custom exercises in the app.

### Styling
- Edit `tailwind.config.js` for color palette
- Modify `src/styles/theme.css` for Ionic components
- Update `src/styles/global.css` for custom components

### AI Prompts
Customize AI behavior in `src/services/aiCoach.ts` by modifying the system prompts.

## Payment Integration

For production, integrate with:

### RevenueCat (Recommended)
```bash
npm install react-native-purchases
```

Configure in `PaywallPage.tsx` to replace the simulated subscription flow.

### Apple StoreKit 2
Use Capacitor's in-app purchase plugin for native StoreKit integration.

## Performance Tips

1. **Image Optimization**: Use WebP format for exercise images
2. **Lazy Loading**: Pages are already route-based code-split
3. **Caching**: Implement service worker for offline access
4. **AI Calls**: Batch recommendations to reduce API costs

## Security Notes

- API keys should be server-side in production
- Use Supabase Edge Functions for OpenAI calls
- Validate all user input
- Rate limit AI endpoints

## Contributing

1. Fork the repository
2. Create a feature branch
3. Submit a pull request

## License

MIT License - feel free to use for personal or commercial projects.

---

Built with 💪 for fitness enthusiasts
