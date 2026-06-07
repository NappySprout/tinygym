// Wendler 5/3/1 Calculator (kg)

export const LIFTS = ['Squat', 'Bench', 'Deadlift']

export const WEEKS = [
  {
    label: 'Week 1 — 5s',
    sets: [
      { pct: 0.65, reps: '5' },
      { pct: 0.75, reps: '5' },
      { pct: 0.85, reps: '5+' },
    ],
  },
  {
    label: 'Week 2 — 3s',
    sets: [
      { pct: 0.70, reps: '3' },
      { pct: 0.80, reps: '3' },
      { pct: 0.90, reps: '3+' },
    ],
  },
  {
    label: 'Week 3 — 5/3/1',
    sets: [
      { pct: 0.75, reps: '5' },
      { pct: 0.85, reps: '3' },
      { pct: 0.95, reps: '1+' },
    ],
  },
  {
    label: 'Week 4 — Deload',
    sets: [
      { pct: 0.40, reps: '5' },
      { pct: 0.50, reps: '5' },
      { pct: 0.60, reps: '5' },
    ],
  },
]

// Standard kg plate sizes, largest to smallest
export const PLATES = [20, 15, 10, 5, 2.5, 1.25]
export const BAR_WEIGHT = 20 // kg

// Round to nearest 2.5 kg
export function roundToNearest(weight, increment = 2.5) {
  return Math.round(weight / increment) * increment
}

export function trainingMax(oneRM) {
  return roundToNearest(oneRM * 0.9)
}

export function calcWeight(tm, pct) {
  return roundToNearest(tm * pct)
}

// Epley 1RM estimate: W * (1 + reps/30)
export function epley(weight, reps) {
  if (!reps || reps <= 0) return null
  if (reps === 1) return weight
  return Math.round(weight * (1 + reps / 30))
}

// Returns array of plates per side (kg)
export function plateMath(totalWeight) {
  const perSide = (totalWeight - BAR_WEIGHT) / 2
  if (perSide <= 0) return []
  let remaining = Math.round(perSide * 100) / 100
  const result = []
  for (const plate of PLATES) {
    while (remaining >= plate - 0.001) {
      result.push(plate)
      remaining = Math.round((remaining - plate) * 100) / 100
    }
  }
  return result
}

// Accessories target what the main lift does NOT hit
export const ACCESSORIES = {
  // Squat = lower quad/glute dominant → pair with upper push + pull
  Squat: [
    { name: 'Pull-ups', sets: '3x8' },
    { name: 'DB Overhead Press', sets: '3x10' },
    { name: 'DB Row', sets: '3x10' },
  ],
  // Bench = horizontal push → pair with horizontal pull + legs
  Bench: [
    { name: 'Pull-ups', sets: '3x8' },
    { name: 'DB Row', sets: '3x12' },
    { name: 'DB Lunges', sets: '3x10' },
  ],
  // Deadlift = hip hinge / posterior chain → pair with push + core
  Deadlift: [
    { name: 'Dips', sets: '3x10' },
    { name: 'DB Goblet Squat', sets: '3x10' },
    { name: 'Ab Wheel / Hanging Leg Raise', sets: '3x12' },
  ],
}
