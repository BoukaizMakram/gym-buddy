/**
 * SEED EXERCISES TO FIRESTORE
 *
 * Run with: npm run firebase:seed
 *
 * SETUP:
 * 1. Go to Firebase Console → Project Settings → Service Accounts
 * 2. Click "Generate new private key"
 * 3. Save the file as "serviceAccountKey.json" in the project root
 * 4. Run: npm run firebase:seed
 */

import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync, existsSync, readdirSync } from 'fs';
import { join } from 'path';

// Toggle between local and R2 CDN URLs
// Set to true when you've uploaded files to R2
const USE_R2_CDN = true;

// R2 CDN base URL for videos and thumbnails (production)
const R2_CDN_BASE = 'https://pub-da16dd1d1a794d1f98346a74bb156c83.r2.dev';

// Local paths (development)
const LOCAL_BASE = '';

const BASE_URL = USE_R2_CDN ? R2_CDN_BASE : LOCAL_BASE;
const VIDEO_PATH = 'exercise_videos';
const THUMBNAIL_PATH = 'exercise_thumbnails';

// Initialize Firebase Admin with service account
const serviceAccountPath = join(process.cwd(), 'serviceAccountKey.json');

if (!existsSync(serviceAccountPath)) {
  console.error('ERROR: serviceAccountKey.json not found!');
  console.error('');
  console.error('To fix this:');
  console.error('1. Go to Firebase Console → Project Settings → Service Accounts');
  console.error('2. Click "Generate new private key"');
  console.error('3. Save the file as "serviceAccountKey.json" in the project root');
  console.error('4. Run: npm run firebase:seed');
  process.exit(1);
}

const serviceAccount = JSON.parse(readFileSync(serviceAccountPath, 'utf-8'));
initializeApp({ credential: cert(serviceAccount) });

const db = getFirestore();

// Parse muscle group from filename
function getMuscleGroup(filename: string): string {
  const match = filename.match(/_([^_]+?)(?:-FIX\d*)?(?:_\d*)?\.mp4$/i);
  if (!match) return 'Other';

  const group = match[1].toLowerCase().replace(/[^a-z]/g, '');

  const groupMap: Record<string, string> = {
    'chest': 'Chest',
    'back': 'Back',
    'shoulders': 'Shoulders',
    'shoulder': 'Shoulders',
    'sho': 'Shoulders',
    'upperarms': 'Arms',
    'forearms': 'Arms',
    'forearm': 'Arms',
    'triceps': 'Arms',
    'thighs': 'Legs',
    'thig': 'Legs',
    'hips': 'Legs',
    'calves': 'Legs',
    'waist': 'Core',
    'cardio': 'Cardio',
    'weightlifting': 'Full Body',
    'plyometrics': 'Full Body',
    'should': 'Shoulders',
  };

  return groupMap[group] || 'Other';
}

// Parse equipment from exercise name
function getEquipment(name: string): string {
  const nameLower = name.toLowerCase();

  if (nameLower.includes('barbell')) return 'Barbell';
  if (nameLower.includes('dumbbell')) return 'Dumbbell';
  if (nameLower.includes('cable')) return 'Cable';
  if (nameLower.includes('kettlebell')) return 'Kettlebell';
  if (nameLower.includes('band') || nameLower.includes('resistance')) return 'Band';
  if (nameLower.includes('lever') || nameLower.includes('machine')) return 'Machine';
  if (nameLower.includes('suspension') || nameLower.includes('ring')) return 'Suspension';
  if (nameLower.includes('medicine ball')) return 'Medicine Ball';
  if (nameLower.includes('ez-barbell') || nameLower.includes('ez barbell')) return 'EZ Bar';
  if (nameLower.includes('weighted plate')) return 'Plate';
  if (nameLower.includes('landmine')) return 'Landmine';
  if (nameLower.includes('smith')) return 'Smith Machine';
  if (nameLower.includes('sled')) return 'Sled';

  return 'Bodyweight';
}

// Parse exercise name from filename
function parseExerciseName(filename: string): string {
  let name = filename.replace(/^\d+-/, '').replace(/\.mp4$/i, '');
  name = name.replace(/_[^_]+(-FIX\d*)?_?\d*$/i, '');
  name = name.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  name = name.replace(/\b\w/g, c => c.toUpperCase());
  name = name.replace(/\bEz\b/g, 'EZ');
  name = name.replace(/\bIi\b/g, 'II');
  name = name.replace(/\(version (\d+)\)/gi, '(Version $1)');
  name = name.replace(/\(male\)/gi, '');
  name = name.replace(/\s+/g, ' ').trim();
  return name;
}

// Generate ID from name
function generateId(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// Get difficulty based on exercise type
function getDifficulty(name: string, equipment: string): 'beginner' | 'intermediate' | 'advanced' {
  const nameLower = name.toLowerCase();

  // Advanced exercises
  if (nameLower.includes('muscle up') || nameLower.includes('handstand') ||
      nameLower.includes('dragon flag') || nameLower.includes('nordic') ||
      nameLower.includes('pistol') || nameLower.includes('one leg squat')) {
    return 'advanced';
  }

  // Beginner exercises
  if (equipment === 'Bodyweight' || nameLower.includes('push up') ||
      nameLower.includes('crunch') || nameLower.includes('plank') ||
      nameLower.includes('bridge') || nameLower.includes('assisted')) {
    return 'beginner';
  }

  return 'intermediate';
}

// All exercise video files uploaded to R2 (341 exercises)
const exerciseFiles = [
  '00011201-3-4-Sit-up_Waist.mp4',
  '00021201-45-Side-Bend_Waist.mp4',
  '00031201-air-bike-m_waist.mp4',
  '00061201-Alternate-Heel-Touchers_waist.mp4',
  '00091201-Assisted-Chest-Dip-(kneeling)_Chest.mp4',
  '00171201-Assisted-Pull-up_Back.mp4',
  '00191201-Assisted-Triceps-Dip-(kneeling)_Upper-Arms.mp4',
  '00251201-Barbell-Bench-Press_Chest.mp4',
  '00271201-Barbell-Bent-Over-Row_Back.mp4',
  '00281201-Barbell-Clean-and-Press_Shoulders.mp4',
  '00301201-Barbell-Close-Grip-Bench-Press_Upper-Arms.mp4',
  '00311201-Barbell-Curl_Upper-Arms.mp4',
  '00321201-Barbell-Deadlift_Hips-FIX.mp4',
  '00331201-Barbell-Decline-Bench-Press_Chest.mp4',
  '00381201-Barbell-Drag-Curl_Upper-Arms.mp4',
  '00411101-Barbell-Front-Raise_Shoulders.mp4',
  '00421201-Barbell-Front-Squat_Hips.mp4',
  '00431201-Barbell-Full-Squat_Thighs.mp4',
  '00441201-Barbell-Good-Morning_Thighs.mp4',
  '00461201-Barbell-Hack-Squat_Hips.mp4',
  '00471201-Barbell-Incline-Bench-Press_Chest.mp4',
  '00521201-Barbell-JM-Bench-Press_Upper-Arms-FIX_.mp4',
  '00541201-Barbell-Lunge_Thighs.mp4',
  '00601201-Barbell-Lying-Triceps-Extension-Skull-Crusher_Upper-Arms.mp4',
  '00691201-Barbell-Overhead-Squat_Thighs-FIX_.mp4',
  '00701201-Barbell-Preacher-Curl_Upper-Arms.mp4',
  '00721201-Barbell-Prone-Incline-Curl_Upper-Arms.mp4',
  '00741201-Barbell-Rack-Pull_Hips_.mp4',
  '00791201-Barbell-Revers-Wrist-Curl-II_Forearms.mp4',
  '00801201-Barbell-Reverse-Curl_Forearm.mp4',
  '00851201-Barbell-Romanian-Deadlift_Hips-FIX_.mp4',
  '00921201-Barbell-Seated-Overhead-Triceps-Extension_Upper-Arms.mp4',
  '00951201-Barbell-Shrug_Back.mp4',
  '01081201-Barbell-Standing-Leg-Calf-Raise_Calves.mp4',
  '01161201-Barbell-Straight-Leg-Deadlift_Thighs.mp4',
  '01171201-Barbell-Sumo-Deadlift_Hips.mp4',
  '01211201-Barbell-Upright-Row_Shoulders.mp4',
  '01221201-Barbell-Wide-Bench-Press_Chest.mp4',
  '01281201-Battling-Ropes.mp4',
  '01491201-Cable-Alternate-Triceps-Extension_Upper-Arms_.mp4',
  '01501201-Cable-Bar-Lateral-Pulldown_Back.mp4',
  '01511201-Cable-Bench-Press_Chest.mp4',
  '01561201-Cable-Curl_Upper-Arms.mp4',
  '01621201-Cable-Front-Raise_Shoulders.mp4',
  '01651201-Cable-Hammer-Curl-(with-rope)-(male)_Forearms_.mp4',
  '01751201-Cable-Kneeling-Crunch_Waist.mp4',
  '01781201-Cable-Lateral-Raise_shoulder.mp4',
  '01791201-Cable-Low-Fly_Chest.mp4',
  '01801201-Cable-Low-Seated-Row_Back.mp4',
  '01901201-Cable-One-Arm-Curl_Upper-Arms.mp4',
  '01921201-Cable-One-Arm-Lateral-Raise_Shoulders.mp4',
  '01941201-Cable-Overhead-Triceps-Extension-(rope-attachment)_Upper-Arms-FIX_.mp4',
  '02011201-Cable-Pushdown_Upper-Arms.mp4',
  '02061201-Cable-Reverse-Curl_Forearm.mp4',
  '02081201-Cable-Reverse-grip-Straight-Back-Seated-High-Row_Back.mp4',
  '02181201-Cable-Seated-Wide-grip-Row_Back.mp4',
  '02201201-Cable-Shrug_Back.mp4',
  '02251201-Cable-Standing-Cross-over-High-Reverse-Fly_Shoulders_.mp4',
  '02371201-Cable-Straight-Arm-Pulldown-(with-rope)_Back.mp4',
  '02381201-Cable-Straight-Arm-Pulldown_Back.mp4',
  '02461201-Cable-Upright-Row_shoulder.mp4',
  '02511201-Chest-Dip_Chest.mp4',
  '02591201-Close-Grip-Push-up_Upper-Arms.mp4',
  '02741201-Crunch-Floor-m_waist.mp4',
  '02771201-Decline-Crunch_Waist.mp4',
  '02791201-Decline-Push-Up_Chest.mp4',
  '02831201-Diamond-Push-up_Upper-Arms.mp4',
  '02871201-Dumbbell-Arnold-Press-II_Shoulders.mp4',
  '02881201-Dumbbell-Around-Pullover_Chest.mp4',
  '02891201-Dumbbell-Bench-Press_Chest.mp4',
  '02901201-Dumbbell-Bench-Seated-Press_Shoulders.mp4',
  '02921201-Dumbbell-Bent-over-Row_Back.mp4',
  '02931201-Dumbbell-Bent-Over-Row_Back.mp4',
  '02941201-Dumbbell-Biceps-Curl_Upper-Arms.mp4',
  '02971201-Dumbbell-Concentration-Curl_Upper-Arms.mp4',
  '03001201-Dumbbell-Deadlift_Hips.mp4',
  '03011201-Dumbbell-Decline-Bench-Press_Chest.mp4',
  '03021201-Dumbbell-Decline-Fly_Chest.mp4',
  '03081201-Dumbbell-Fly_Chest.mp4',
  '03101201-Dumbbell-Front-Raise_Shoulders.mp4',
  '03121201-Dumbbell-Hammer-Curl-(version-2)_Upper-Arms.mp4',
  '03141201-Dumbbell-Incline-Bench-Press_Chest.mp4',
  '03151201-Dumbbell-Incline-Biceps-Curl_Upper-Arms.mp4',
  '03191201-Dumbbell-Incline-Fly_Chest.mp4',
  '03271201-Dumbbell-Incline-Row_Back.mp4',
  '03331201-Dumbbell-Kickback_Upper-Arms.mp4',
  '03341201-Dumbbell-Lateral-Raise_shoulder.mp4',
  '03361201-Dumbbell-Lunge_Hips.mp4',
  '03621201-Dumbbell-One-Arm-Triceps-Extension-(on-bench)_Upper-Arms.mp4',
  '03741201-Dumbbell-Prone-Incline-Curl_Upper-Arms.mp4',
  '03751201-Dumbbell-Pullover_Chest.mp4',
  '03811201-Dumbbell-Rear-Lunge_Thighs.mp4',
  '03821201-Dumbbell-Revers-grip-Biceps-Curl_Forearms.mp4',
  '03831201-Dumbbell-Reverse-Fly_Shoulders.mp4',
  '03961201-Dumbbell-Seated-Lateral-Raise_shoulder.mp4',
  '04021201-Dumbbell-Seated-Preacher-Curl_Upper-Arms.mp4',
  '04031201-Dumbbell-Seated-Revers-grip-Concentration-Curl_Forearms_.mp4',
  '04051201-Dumbbell-Seated-Shoulder-Press_Shoulders.mp4',
  '04061201-Dumbbell-Shrug_Back.mp4',
  '04071201-Dumbbell-Side-Bend_Waist.mp4',
  '04131201-Dumbbell-Squat_Hips_.mp4',
  '04171201-Dumbbell-Standing-Calf-Raise_Calves.mp4',
  '04261201-Dumbbell-Standing-Overhead-Press_shoulder.mp4',
  '04301201-Dumbbell-Standing-Triceps-Extension_Upper-Arms.mp4',
  '04361201-Dumbbell-Tate-Press_Triceps.mp4',
  '04371201-Dumbbell-Upright-Row_shoulder.mp4',
  '04391201-Dumbbell-Zottman-Curl_Upper-Arms-FIX.mp4',
  '04471201-EZ-Barbell-Curl_Upper-Arms.mp4',
  '04631201-Front-Plank-m_waist.mp4',
  '04661201-Sternum-Pull-up-(Gironda)_Back_.mp4',
  '04711201-Handstand-Push-Up_Shoulders_.mp4',
  '04741201-Hanging-Straight-Leg-Hip-Raise_Waist.mp4',
  '04991201-Inverted-Row_Back.mp4',
  '05141201-Jump-Squat_Thighs.mp4',
  '05421201-Kettlebell-One-Arm-Snatch_Shoulders_.mp4',
  '05481201-Kettlebell-Sumo-High-Pull_Back_.mp4',
  '05491201-Kettlebell-Swing_Hips-FIX_.mp4',
  '05501201-Kettlebell-Thruster_Shoulders-FIX_.mp4',
  '05511201-Kettlebell-Turkish-Get-Up-(Squat-style)_Thighs.mp4',
  '05621201-Landmine-180_waist.mp4',
  '05721201-Lever-Assisted-Chin-Up_Back_.mp4',
  '05731201-Lever-Back-Extension_Waist.mp4',
  '05761201-Lever-Chest-Press-(plate-loaded)_Chest.mp4',
  '05771201-Lever-Chest-Press_Chest.mp4',
  '05791201-Lever-Front-Pulldown_Back.mp4',
  '05841201-Lever-Lateral-Raise_shoulder.mp4',
  '05851201-Lever-Leg-Extension_Thighs.mp4',
  '05861201-Lever-Lying-Leg-Curl_Thighs.mp4',
  '05871201-Lever-Military-Press-(plate-loaded)_shoulder.mp4',
  '05881201-Lever-Neutral-Grip-Seated-Row-(plate-loaded)_Back-.mp4',
  '05921201-Lever-Preacher-Curl_Upper-Arms.mp4',
  '05931201-Lever-Reverse-Hyperextension-(plate-loaded)_Hips.mp4',
  '05941201-Lever-Seated-Calf-Raise-(plate-loaded).mp4',
  '05951201-Lever-Seated-Crunch-(chest-pad).mp4',
  '05961201-Lever-Seated-Fly_Chest.mp4',
  '05971201-Lever-Seated-Hip-Abduction_Hips.mp4',
  '05981201-Lever-Seated-Hip-Adduction_Thighs.mp4',
  '05991201-Lever-Seated-Leg-Curl_Thighs.mp4',
  '06021201-Lever-Seated-Reverse-Fly_Shoulders.mp4',
  '06041201-Lever-Shrug-(plate-loaded)_Back.mp4',
  '06051201-Lever-Standing-Calf-Raise_Calves.mp4',
  '06061201-Lever-T-bar-Row-(plate-loaded)_Back.mp4',
  '06351201-Oblique-Crunches-Floor_Waist.mp4',
  '06481201-Power-Clean_Thighs.mp4',
  '06521201-Pull-up_Back.mp4',
  '06621201-Push-up-m_Chest.mp4',
  '06771201-Ring-Dip_Upper-Arms_.mp4',
  '06871201-Russian-Twist_waist.mp4',
  '06881201-Scapular-Pull-Up_Back_.mp4',
  '06991201-Shoulder-Tap-Push-up_Plyometrics.mp4',
  '07151201-Side-Plank-m_Waist.mp4',
  '07251201-Single-Arm-Push-up_Chest.mp4',
  '07381201-Sled-45-Calf-Press_Calves.mp4',
  '07391201-Sled-45-Leg-Press_Hips.mp4',
  '07431201-Sled-Hack-Squat_Hips.mp4',
  '07461201-Smith-Back-Shrug_Back.mp4',
  '07481201-Smith-Bench-Press_Chest.mp4',
  '07501201-Smith-Chair-Squat_Thighs.mp4',
  '07521201-Smith-Deadlift_Hips.mp4',
  '07531201-Smith-Decline-Bench-Press_Chest.mp4',
  '07571201-Smith-Incline-Bench-Press_Chest.mp4',
  '08061201-Suspended-Push-Up_Chest_.mp4',
  '08111201-Trap-Bar-Deadlift_Thighs.mp4',
  '08141201-Triceps-Dip_Upper-Arms.mp4',
  '08151201-Triceps-Dips-Floor_Upper-Arms.mp4',
  '08251201-V-up_Waist.mp4',
  '08341201-Weighted-Front-Raise_Shoulders.mp4',
  '08411201-Weighted-Pull-Up_Back_.mp4',
  '08511201-Weighted-Sissy-Squat_Thighs.mp4',
  '08561201-Weighted-Svend-Press_Chest.mp4',
  '08571201-Wheel-Rollout_Waist.mp4',
  '08591201-Wrist-Roller_Forearms_.mp4',
  '08621201-Cable-twist-(up-down)_Waist.mp4',
  '08671201-Reverse-plank_Back.mp4',
  '08721201-Reverse-Crunch-m_waist.mp4',
  '09781201-Band-front-raise_Shoulders_.mp4',
  '100651201-Lever-Torso-Rotation-(male)_Waist_.mp4',
  '100761201-Lever-Standing-Single-Leg-Calf-Raise_Calves_.mp4',
  '101141201-Weighted-Plate-LU-Raise-(male)_Shoulders_.mp4',
  '101651201-Frog-Jump_Plyometrics_.mp4',
  '101661201-Lying-Neck-Flexion_Neck_.mp4',
  '101671201-Lying-Neck-Extension_Neck_.mp4',
  '101681201-Bodyweight-Box-Squat_Hips_.mp4',
  '101691201-Barbell-Standing-Single-Leg-Calf-Raise_Calves_.mp4',
  '101811201-Burpee-Over-the-Bar-(male)_Plyometrics_.mp4',
  '10301201-Lever-Pec-Deck-Fly_Chest.mp4',
  '10321201-Lever-Alternate-Biceps-Curl_Upper-Arms_.mp4',
  '10331201-Lever-Triceps-Extension_Upper-Arms.mp4',
  '10371201-Lever-Standing-Rear-Kick_Hips.mp4',
  '10421201-Weighted-Lying-Neck-Extension_Neck_.mp4',
  '10431201-Weighted-Lying-Neck-Flexion_neck.mp4',
  '10601201-Barbell-Hip-Thrust_Hips-FIX_.mp4',
  '10631201-Barbell-sumo-squat_Thighs.mp4',
  '10641201-Sumo-Squat-(male)_Thighs-FIX_.mp4',
  '11601201-Burpee_Cardio.mp4',
  '11631201-Lying-Leg-Raise_Waist.mp4',
  '11641201-Smith-Calf-Raise-(version-2)_Calves.mp4',
  '11651201-Barbell-Standing-Military-Press-(without-rack)_Shoulders.mp4',
  '11661201-Jump-Split-m_Plyometrics.mp4',
  '11721201-Assisted-Weighted-Push-up_Chest.mp4',
  '11971201-Squat-m_Thighs.mp4',
  '11991201-Sumo-Deadlift-High-Pull_Thighs_Shoulders.mp4',
  '12001201-Push-Press_Shoulders.mp4',
  '12021201-Cable-horizontal-Pallof-Press_waist.mp4',
  '12041201-Cable-one-arm-lat-pulldown_back.mp4',
  '12061201-Cable-pull-through_hips.mp4',
  '12071201-Cable-twist-(down-up)_waist.mp4',
  '12241201-Smith-Standing-Shoulder-Press_Shoulders.mp4',
  '12251201-Standing-Plate-Press_Chest_.mp4',
  '12441201-Flutter-Kicks-(version-3)_Hips.mp4',
  '12691201-Cable-Standing-Up-Straight-Crossovers_Chest.mp4',
  '12731201-Clap-Push-Up_Plyometrics_Chest.mp4',
  '13001201-Lever-Decline-Chest-Press_Chest-FIX_.mp4',
  '13261201-Chin-Up_Back.mp4',
  '13991201-Bench-dip-on-floor_Upper-Arms.mp4',
  '14021201-L-sit_Waist.mp4',
  '14291201-Wide-Grip-Pull-Up_Back.mp4',
  '14511201-Lever-Seated-Dip_Upper-Arms.mp4',
  '14541201-Lever-Seated-Shoulder-Press_Shoulders.mp4',
  '14591201-Dumbbell-Romanian-Deadlift_Hips.mp4',
  '14601201-Walking-Lunge-Male_Hips.mp4',
  '14741201-Bent-Leg-Kickback-(kneeling)_Hips.mp4',
  '14791201-Lever-Incline-Chest-Press_Chest.mp4',
  '15171201-Barbell-Clean-Pull_Weightlifts_.mp4',
  '15201201-Barbell-Hang-Clean_Weightlifts-FIX_.mp4',
  '15231201-Barbell-Hang-Snatch-Below-the-Knees_Weightlifts_.mp4',
  '15301201-Barbell-Power-Snatch_Weightlifts_.mp4',
  '15331201-Barbell-Snatch_Weightlifts_.mp4',
  '15381201-Barbell-Split-Jerk_Weightlifts_.mp4',
  '15451201-Barbell-full-Zercher-Squat_Thighs.mp4',
  '15571201-Dumbbell-Walking-Lunges_Thighs_.mp4',
  '16051201-Cable-Triceps-Pushdown-(SZ-bar)_Upper-arms.mp4',
  '16361201-Cable-Overhead-Curl_Upper-Arms.mp4',
  '16571201-Dumbbell-Cross-Body-Hammer-Curl-(Version-2)_Upper-Arms-FIX.mp4',
  '17171201-Cable-Squat-Row-(with-rope-attachment)_Back_Thighs.mp4',
  '17551201-Weighted-Tricep-Dips_Upper-Arms_.mp4',
  '17561201-Barbell-Single-Leg-Deadlift_Hips_.mp4',
  '17591201-Single-Leg-Squat-(pistol)-(male)_Thighs-FIX2_.mp4',
  '17641201-Hanging-Leg-Hip-Raise_Waist.mp4',
  '18601201-Hyperextension-(VERSION-2)_Hips.mp4',
  '18711201-Lever-Triceps-Dip-(plate-loaded)_Upper-Arms-FIX_.mp4',
  '20711201-Single-Leg_Hip-Thrusts_Hips_.mp4',
  '21261201-Captains-chair-leg-raise_Hips.mp4',
  '21301201-Weighted-decline-crunch_Waist.mp4',
  '21331201-Farmers-walk_Cardio.mp4',
  '21461201-Lever-Hip-Thrust_Hips.mp4',
  '21921201-Elliptical-Machine-Walk_Cardio.mp4',
  '22651201-Lever-Seated-Row-(version-2)_Back.mp4',
  '22671201-Lever-Seated-Leg-Press_Thighs.mp4',
  '22791201-Stationary-Bike-Run-(version-4)_Cardio.mp4',
  '22851201-Lever-Pullover-(plate-loaded)_Back_.mp4',
  '23111201-Walking-on-Stepmill_Cardio.mp4',
  '23121201-Lying-Elbow-to-Knee_Waist.mp4',
  '23151201-Lever-Rotary-Calf_Calves.mp4',
  '23711201-Weighted-Russian-Twist_Waist.mp4',
  '26611201-Cable-Seated-Row-with-V-bar_Back.mp4',
  '29211201-Pike-Push-up_Chest.mp4',
  '29391201-Kettlebell-Around-Head-Rotation_Back.mp4',
  '29501201-Lever-Belt-Squat_Thighs_.mp4',
  '29601201-Dumbbell-Split-Squat_Thighs.mp4',
  '29631201-Captains-Chair-Straight-Leg-Raise_Waist-FIX_.mp4',
  '29721201-Side-Lunge_Thighs.mp4',
  '29761201-Landmine-Squat-and-Press_.mp4',
  '29781201-Elbow-Up-and-Down-Dynamic-Plank.mp4',
  '30171201-Barbell-Pendlay-Row_Back_.mp4',
  '30911201-High-Knee-Skips-(male)_Cardio-FIX_.mp4',
  '30941201-Jumping-Jack-(male)_Cardio.mp4',
  '31161201-Band-Fixed-Back-Underhand-Pulldown_Back_.mp4',
  '32001201-Lever-Bent-over-Row-with-V-bar-(plate-loaded)_Back.mp4',
  '32111201-Kneeling-Push-up-(male)_Chest.mp4',
  '33021201-Handstand_Upper-arms_.mp4',
  '33051201-Barbell-Thruster_Weightlifting_.mp4',
  '35411201-Dumbbell-Incline-Y-Raise_Shoulders_.mp4',
  '36681201-Dumbbell-Lying-on-Floor-Chest-Press_Chest.mp4',
  '36811201-Dumbbell-Squeeze-Bench-Press_Chest-FIX_.mp4',
  '37241201-Barbell-Floor-Chest-Press_Chest_.mp4',
  '37851201-Incline-Push-Up-(on-box).mp4',
  '38691201-Cable-Seated-Chest-Fly_Chest_.mp4',
  '38881201-Dumbbell-One-Arm-Snatch_Weightlifting_.mp4',
  '38991201-Band-bent-over-row-(male)_Back.mp4',
  '40381201-Landmine-One-Arm-Bent-Over-Row_Back_.mp4',
  '40581201-Leg-Raise-Dragon-Flag_Waist_.mp4',
  '41811201-Weighted-Hang-Chin-Up_Back_.mp4',
  '42141201-Lever-Low-Row-(plate-loaded)_Back_.mp4',
  '43581201-Band-Knelling-Lat-Pulldown_Back_.mp4',
  '43781201-Lever-Reverse-Grip-High-Row-(plate-loaded)_Back_.mp4',
  '45661201-Cable-Neutral-Grip-Kickback_Upper-arms_.mp4',
  '45681201-Resistance-Band-Pull-Apart_Shoulders_.mp4',
  '46191201-Band-Standing-Hammer-Curl_Upper-Arms.mp4',
  '47561201-Dumbbell-Sit-up_Waist_.mp4',
  '48381201-Cable-Unilateral-Bicep-Curl_Upper-Arms_.mp4',
  '48791201-Spiderman-Plank_Waist_.mp4',
  '49511201-Lever-Pendulum-Squat-(plate-loaded)_Thighs_.mp4',
  '49621201-Barbell-Box-Squat_Hips_.mp4',
  '49641201-Jump-Shrug_Thighs_.mp4',
  '50161201-Barbell-Pause-Full-Squat_Thighs_.mp4',
  '50331201-Cable-Single-Arm-Triceps-Pushdown-(rope-attachment.mp4',
  '50521201-Single-Leg-Calf-Raise-Off-Step_Calves_.mp4',
  '50731201-Kettlebell-Sumo-Squat-(VERSION-2)_Hips_.mp4',
  '50761201-Dumbbell-Overhead-Lunge_Thighs_.mp4',
  '50941201-Landmine-Single-Arm-Press_Shoulders_.mp4',
  '51611201-Medicine-Ball-Throw-Squat-with-Wall_Shoulders_.mp4',
  '51811201-Lever-Standing-Single-Leg-Curl-(plate-loaded)_Thig.mp4',
  '51941201-Bodyweight-Muscle-Up-(VERSION-2)_Back_.mp4',
  '52011201-Dumbbell-Waiter-Biceps-Curl_Upper-Arms_.mp4',
  '52751201-Lying-Toe-Touch_Waist_.mp4',
  '55221201-Ring-Pull-Up_Back_.mp4',
  '56491201-Hollow-Rock-(male)_Waist_.mp4',
  '57371201-Suspension-Fly_Chest-FIX_.mp4',
  '58261201-Dumbbell-Step-up-(VERSION-2)-(male)_Thighs_.mp4',
  '58761201-Suspension-Triceps-Extension-(male)_Upper-Arms_.mp4',
  '60001201-Single-Leg-Bridge-with-Outstretched-Leg-(left)-(ma.mp4',
  '60401201-Cable-Donkey-Kickback-(male)_Hips_.mp4',
  '61601201-Dumbbell-Frog-Hip-Thrust-(male)_Hips_.mp4',
  '62141201-Lying-Scissors-Cross-(male)_Hips_.mp4',
  '62191201-Cable-Standing-Single-Arm-Fly_Chest_.mp4',
  '62701201-Barbell-Larsen-Press-(male)_Chest_.mp4',
  '63651201-EZ-Barbell-Standing-Back-Wrist-Curl_Forearms_.mp4',
  '63921201-Cable-Lateral-Pulldown-with-Mag-Grip_Back_.mp4',
  '66031201-Weighted-Plate-Lying-Crunch-(male)_Waist_.mp4',
  '66981201-Weighted-Plate-Standing-Biceps-Curl-(male)_Forearm.mp4',
  '68771201-Barbell-Incline-Shoulders-Press-(inside-squat-cage.mp4',
  '68861201-Superman-Hold-(male)_Hips_.mp4',
  '69241201-Side-Step-Deep-Squat-(male)_Plyometrics_.mp4',
  '71081201-Lever-Seated-Leg-Extension-(VERSION-2)_Thighs_.mp4',
  '71791201-Lever-Cross-Lat-Pulldown-(VERSION-2)-(male)_Back_.mp4',
  '72301201-Kettlebell-Gorilla-Row-(male)_Back_.mp4',
  '72511201-Hanging-Front-Lever-Raise-(male)_Waist_.mp4',
  '75351201-Medicine-Ball-Slam-(VERSION-2)-(male)_Waist_.mp4',
  '75641201-Cable-Split-Stance-Single-Arm-Row-(male)_Back_.mp4',
  '77441201-Cable-Standing-Supinated-Face-Pull-(with-rope)_Sho.mp4',
  '77461201-Nordic-Hamstring-Curl-(male)_Thighs_.mp4',
  '80151201-Glute-Bridge-from-Bench-(male)_Hips_.mp4',
  '80751201-Dumbbell-Single-Leg-Hip-Thrust_Hips_.mp4',
  '81941201-Lying-Knee-Raise-(male)_Waist_.mp4',
  '94901201-Step-Up-on-Box_Thighs_.mp4',
  '97541201-Dumbbell-Single-Leg-Romanian-Deadlift-Leg-Raise-(m.mp4',
  '98191201-Hanging-Knee-Raise-(male)_Waist_.mp4',
  '98491201-Side-Plank-Clamshell-(male)_Hips_.mp4',
  '98681201-Cable-45-degrees-Single-Arm-Reverse-Fly-(male)_Sho.mp4',
  '99571201-Kettlebell-Single-Arm-Shoulder-Press-(male)_Should.mp4',
];

function getExerciseFiles(): string[] {
  console.log(`Using ${exerciseFiles.length} exercises from R2 CDN`);
  return exerciseFiles;
}

interface Exercise {
  id: string;
  name: string;
  muscleGroup: string;
  equipment: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  videoUrl: string;
  videoFile: string;
  createdAt: number;
}

// Generate exercises from filenames
function generateExercises(): Exercise[] {
  const now = Date.now();
  const seenIds = new Set<string>();
  const exerciseFiles = getExerciseFiles();

  return exerciseFiles.map((filename: string) => {
    const name = parseExerciseName(filename);
    let id = generateId(name);

    // Handle duplicate IDs
    if (seenIds.has(id)) {
      id = `${id}-2`;
    }
    seenIds.add(id);

    const equipment = getEquipment(name);

    // Generate thumbnail filename (replace .mp4 with .jpg)
    const thumbnailFile = filename.replace('.mp4', '.jpg');

    return {
      id,
      name,
      muscleGroup: getMuscleGroup(filename),
      equipment,
      difficulty: getDifficulty(name, equipment),
      videoUrl: `${BASE_URL}/${VIDEO_PATH}/${filename}`,
      thumbnailUrl: `${BASE_URL}/${THUMBNAIL_PATH}/${thumbnailFile}`,
      videoFile: filename,
      createdAt: now,
    };
  });
}

async function seedExercises() {
  console.log('Starting exercise seed...\n');

  const exercises = generateExercises();
  console.log(`Generated ${exercises.length} exercises\n`);

  // Use batched writes for efficiency
  const batchSize = 500; // Firestore limit
  let batch = db.batch();
  let count = 0;

  for (const exercise of exercises) {
    const docRef = db.collection('exercises').doc(exercise.id);
    batch.set(docRef, exercise);
    count++;

    if (count % batchSize === 0) {
      console.log(`Committing batch of ${batchSize} exercises...`);
      await batch.commit();
      batch = db.batch();
    }
  }

  // Commit remaining
  if (count % batchSize !== 0) {
    console.log(`Committing final batch of ${count % batchSize} exercises...`);
    await batch.commit();
  }

  console.log(`\n✅ Successfully seeded ${exercises.length} exercises to Firestore!`);
  console.log(`\nVideo URLs will be served from: ${R2_CDN_BASE}/${VIDEO_PATH}/`);

  // Print sample
  const benchPress = exercises.find(e => e.id === 'barbell-bench-press');
  if (benchPress) {
    console.log('\nSample exercise (Barbell Bench Press):');
    console.log(JSON.stringify(benchPress, null, 2));
  }
}

// Run the seed
seedExercises()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Error seeding exercises:', error);
    process.exit(1);
  });
