export interface LocalExercise {
  id: string;
  name: string;
  muscleGroup: string;
  equipment: string;
  videoFile: string;
  thumbnailFile?: string;
}

// Parse muscle group from filename (after the underscore)
function getMuscleGroup(filename: string): string {
  const match = filename.match(/_([^_]+?)(?:-FIX)?(?:_)?\.mp4$/i);
  if (!match) return 'other';

  const group = match[1].toLowerCase().replace(/[^a-z]/g, '');

  // Normalize muscle groups
  const groupMap: Record<string, string> = {
    'chest': 'Chest',
    'back': 'Back',
    'shoulders': 'Shoulders',
    'shoulder': 'Shoulders',
    'upperarms': 'Arms',
    'forearms': 'Arms',
    'forearm': 'Arms',
    'triceps': 'Arms',
    'thighs': 'Legs',
    'hips': 'Legs',
    'calves': 'Legs',
    'waist': 'Core',
    'cardio': 'Cardio',
    'weightlifting': 'Full Body',
    'plyometrics': 'Full Body',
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

  return 'Bodyweight';
}

// Parse exercise name from filename
function parseExerciseName(filename: string): string {
  // Remove the number prefix and extension
  let name = filename.replace(/^\d+-/, '').replace(/\.mp4$/i, '');

  // Remove muscle group suffix
  name = name.replace(/_[^_]+(-FIX)?_?$/i, '');

  // Replace hyphens with spaces and clean up
  name = name.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();

  // Capitalize words properly
  name = name.replace(/\b\w/g, c => c.toUpperCase());

  // Fix common patterns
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

// All exercise video files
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
  '04661201-Glute-Bridge_Hips.mp4',
  '05311201-Incline-Twisting-Sit-up_waist.mp4',
  '05561201-Inverse-Leg-Curl_Thighs.mp4',
  '05731201-Kettlebell-Goblet-Squat_Hips.mp4',
  '05841201-Kettlebell-Suitcase-Deadlift-m_Hips.mp4',
  '05851201-Kettlebell-Swing_Hips.mp4',
  '05881201-Kettlebell-Two-Arm-Military-Press_Shoulders.mp4',
  '06041201-Leg-Curl_Thighs.mp4',
  '06061201-Lever-45-Calf-Raise-(Plate-Loaded)_Calves.mp4',
  '06091201-Lever-Alternate-Leg-Extension-_Thighs.mp4',
  '06331201-Lever-Bent-Over-Row-(plate-loaded)_Back.mp4',
  '06391201-Lever-Chest-Press_Chest.mp4',
  '06401201-Lever-Close-Grip-Lateral-Pulldown_Back.mp4',
  '06411201-Lever-Calf-Press-_Calves.mp4',
  '06451201-Lever-Deadlift-_Hips.mp4',
  '06461201-Lever-Decline-Chest-Press_Chest.mp4',
  '06521201-Lever-Front-Pulldown_Back.mp4',
  '06531201-Lever-Gripless-Shrug_Back.mp4',
  '06581201-Lever-High-Row-(plate-loaded)_Back.mp4',
  '06631201-Lever-Incline-Chest-Press_Chest.mp4',
  '06641201-Lever-Incline-Chest-Press-(plate-loaded)_Chest.mp4',
  '06651201-Lever-Incline-Hammer-Chest-Press_Chest.mp4',
  '06681201-Lever-Kneeling-Leg-Curl-(plate-loaded)_Thighs.mp4',
  '06691201-Lever-Kneeling-Twist-_waist.mp4',
  '06721201-Lever-Lateral-Raise_Shoulders.mp4',
  '06731201-Lever-Lateral-Wide-Pulldown_Back.mp4',
  '06801201-Lever-Leg-Extension_Thighs.mp4',
  '06901201-Lever-Lying-Chest-Press_Chest.mp4',
  '06921201-Lever-Lying-Leg-Curl_Thighs.mp4',
  '06971201-Lever-Military-Press-(plate-loaded)_Shoulders.mp4',
  '07001201-Lever-One-Arm-Shoulder-Press-_Shoulders.mp4',
  '07051201-Lever-Pec-Deck-Fly_Chest.mp4',
  '07081201-Lever-Preacher-Curl_Upper-Arms.mp4',
  '07081201-Lever-Preacher-Curl_Upper-Arms_2.mp4',
  '07111201-Lever-Rear-Kick_Hips.mp4',
  '07161201-Lever-Reverse-Hyperextension-(plate-loaded)_Hips.mp4',
  '07181201-Lever-Reverse-T-Bar-Row-(plate-loaded)_Back.mp4',
  '07191201-Lever-Rowing-_Back.mp4',
  '07211201-Lever-Seated-Calf-Press_Calves.mp4',
  '07241201-Lever-Seated-Calf-Raise-(plate-loaded)_Calves.mp4',
  '07251201-Lever-Seated-Crunch-(plate-loaded)_Waist.mp4',
  '07261201-Lever-Seated-Dip_Upper-Arms.mp4',
  '07291201-Lever-Seated-Fly_Chest.mp4',
  '07301201-Lever-Seated-Hip-Abduction_Hips.mp4',
  '07311201-Lever-Seated-Hip-Adduction_Hips.mp4',
  '07341201-Lever-Seated-Leg-Curl-(plate-loaded)_Thighs.mp4',
  '07441201-Lever-Shoulder-Press_Shoulders.mp4',
  '07481201-Lever-Standing-Hip-Extension-_Hips.mp4',
  '07491201-Lever-Standing-Rear-Kick-_Hips.mp4',
  '07531201-Lever-T-bar-Row-_Back.mp4',
  '07571201-Lever-Total-Abdominal-Crunch_Waist.mp4',
  '07581201-Lever-Triceps-Dip_Upper-Arms.mp4',
  '07681201-Lying-Leg-Raise-Flat-Bench_Waist-FIX_.mp4',
  '07781201-Machine-Bicep-Curl_Upper-Arms.mp4',
  '07971201-Mountain-Climber-_Waist.mp4',
  '08001201-Oblique-Crunches-Floor_waist.mp4',
  '08101201-One-Leg-Squat_Thighs_.mp4',
  '08241201-Pull-up_Back.mp4',
  '08271201-Push-Up-Plus_Chest.mp4',
  '08291201-Push-up_Chest.mp4',
  '08371201-Reverse-grip-Pull-up_Back.mp4',
  '08631201-Seated-Bench-Leg-Pull-in_Waist.mp4',
  '08701201-Side-Hip-Abduction_Hips.mp4',
  '08731201-Side-Plank-(wall)_Waist.mp4',
  '08921201-Smith-Bench-Press_Chest.mp4',
  '08961201-Smith-Chair-Squat_Hips.mp4',
  '08941201-Smith-Calf-Raise_Calves.mp4',
  '09161201-Smith-Incline-Bench-Press_Chest.mp4',
  '09181201-Smith-Incline-Shoulder-Raises_Shoulders.mp4',
  '09261201-Smith-Machine-Bent-Over-Row_Back.mp4',
  '09291201-Smith-Machine-Good-Morning_Hips.mp4',
  '09331201-Smith-Machine-Shrug_Back.mp4',
  '09341201-Smith-Machine-Squat-_Hips.mp4',
  '09361201-Smith-Reverse-Calf-Raises_Calves.mp4',
  '09391201-Smith-Seated-Shoulder-Press_Shoulders.mp4',
  '09421201-Smith-Single-Leg-Split-Squat_Hips.mp4',
  '09581201-Split-Squat-_Thighs.mp4',
  '09711201-Squat_Thighs.mp4',
  '09821201-Standing-Calf-Raise_Calves.mp4',
  '09951201-Suspended-Abdominal-Fall-out_waist.mp4',
  '09971201-Suspended-Push-Up_Chest.mp4',
  '10091201-Triceps-Dip_Upper-Arms.mp4',
  '10121201-Triceps-Dips-Between-Two-Benches_Upper-Arms-FIX_.mp4',
  '10261201-Weighted-Squat-_Thighs.mp4',
  '10311201-Wide-Grip-Rear-Pull-Up_Back.mp4',
  '10331201-Wide-grip-Push-up_Chest.mp4',
  '12151201-Lever-Assisted-Chin-Up_Back_.mp4',
  '12831201-Run-(Low-Angle-view)_Cardio.mp4',
  '12931201-Stationary-Bike-Run-(version-2)_Cardio.mp4',
  '13261201-Treadmill-Walking-Incline_Cardio.mp4',
  '14561201-Sled-45-Leg-Press_Thighs.mp4',
  '14591201-Sled-Calf-Press-On-Leg-Press_Calves.mp4',
  '14601201-Sled-Hack-Squat_Thighs.mp4',
  '14631201-V-Squat_Thighs-FIX2_.mp4',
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

// Generate exercises from filenames
export const exercises: LocalExercise[] = exerciseFiles.map(filename => {
  const name = parseExerciseName(filename);
  return {
    id: generateId(name),
    name,
    muscleGroup: getMuscleGroup(filename),
    equipment: getEquipment(name),
    videoFile: filename,
  };
});

// Get unique muscle groups
export const muscleGroups = [...new Set(exercises.map(e => e.muscleGroup))].sort();

// Get unique equipment types
export const equipmentTypes = [...new Set(exercises.map(e => e.equipment))].sort();

// Search exercises
export function searchLocalExercises(query: string): LocalExercise[] {
  const q = query.toLowerCase().trim();
  if (!q) return exercises;

  return exercises.filter(e =>
    e.name.toLowerCase().includes(q) ||
    e.muscleGroup.toLowerCase().includes(q) ||
    e.equipment.toLowerCase().includes(q)
  );
}

// Filter by muscle group
export function filterByMuscleGroup(group: string): LocalExercise[] {
  if (!group || group === 'All') return exercises;
  return exercises.filter(e => e.muscleGroup === group);
}

// Get popular exercises (first 20 for now)
export function getPopularExercises(): LocalExercise[] {
  // Return common exercises first
  const popularNames = [
    'barbell-bench-press',
    'barbell-deadlift',
    'barbell-full-squat',
    'dumbbell-biceps-curl',
    'pull-up',
    'push-up',
    'dumbbell-shoulder-press',
    'cable-lat-pulldown',
    'barbell-bent-over-row',
    'dumbbell-lateral-raise',
  ];

  const popular = popularNames
    .map(id => exercises.find(e => e.id === id))
    .filter((e): e is LocalExercise => e !== undefined);

  // Fill with remaining exercises if needed
  const remaining = exercises.filter(e => !popularNames.includes(e.id));
  return [...popular, ...remaining].slice(0, 20);
}
