export type Reflection = {
  feelings: string
  thoughts: string
  sensations: string
  needs: string
}

type MoodSignal = {
  label: string
  description: string
  keywords: string[]
}

const moodSignals: MoodSignal[] = [
  {
    label: 'Anxious or unsettled',
    description: 'There may be some worry or uneasiness asking for attention.',
    keywords: [
      'anxious',
      'anxiety',
      'worried',
      'worry',
      'nervous',
      'racing',
      'panic',
      'uneasy',
      'tense',
      'uncertain',
    ],
  },
  {
    label: 'Overwhelmed',
    description: 'It sounds like a lot may be competing for your energy.',
    keywords: [
      'overwhelmed',
      'too much',
      'stressed',
      'stress',
      'pressure',
      'swamped',
      'scattered',
      'can’t cope',
      "can't cope",
      'behind',
    ],
  },
  {
    label: 'Low or tender',
    description: 'There may be some heaviness or sadness present right now.',
    keywords: [
      'sad',
      'down',
      'low',
      'heavy',
      'lonely',
      'empty',
      'hurt',
      'cry',
      'grief',
      'disappointed',
    ],
  },
  {
    label: 'Frustrated',
    description: 'Something may feel blocked, unfair, or difficult to carry.',
    keywords: [
      'angry',
      'mad',
      'frustrated',
      'annoyed',
      'irritated',
      'unfair',
      'stuck',
      'furious',
      'resentful',
    ],
  },
  {
    label: 'Tired or depleted',
    description: 'Your mind or body may be asking for restoration.',
    keywords: [
      'tired',
      'exhausted',
      'drained',
      'sleepy',
      'fatigue',
      'ache',
      'aching',
      'sluggish',
      'burned out',
      'burnt out',
    ],
  },
  {
    label: 'Calm or content',
    description: 'There seems to be some steadiness or ease in this moment.',
    keywords: [
      'calm',
      'peaceful',
      'content',
      'settled',
      'relaxed',
      'safe',
      'comfortable',
      'steady',
      'okay',
    ],
  },
  {
    label: 'Hopeful or energized',
    description: 'There may be openness, momentum, or positive energy here.',
    keywords: [
      'happy',
      'hopeful',
      'excited',
      'energized',
      'grateful',
      'proud',
      'joy',
      'optimistic',
      'motivated',
      'good',
    ],
  },
]

export function predictMood(reflection: Reflection) {
  const text = Object.values(reflection).join(' ').toLowerCase()
  const ranked = moodSignals
    .map((signal) => ({
      ...signal,
      matches: signal.keywords.filter((keyword) => text.includes(keyword)),
    }))
    .sort((a, b) => b.matches.length - a.matches.length)

  const best = ranked[0]
  if (!best || best.matches.length === 0) {
    return {
      label: 'Still exploring',
      description: 'Your words do not need to fit a label. It is completely okay to keep noticing.',
      matches: [] as string[],
    }
  }

  return {
    label: best.label,
    description: best.description,
    matches: best.matches.slice(0, 5),
  }
}
