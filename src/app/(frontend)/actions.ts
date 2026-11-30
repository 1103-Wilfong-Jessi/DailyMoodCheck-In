'use server'

import config from '@payload-config'
import { randomUUID } from 'crypto'
import { cookies } from 'next/headers'
import { getPayload } from 'payload'

const SESSION_COOKIE = 'daily-mood-session'
const MAX_TEXT = 1200
const responseValues = ['not-applicable', 'accepted', 'rejected', 'edited'] as const

type PredictionResponse = (typeof responseValues)[number]

export type CheckInInput = {
  checkInType: 'rating' | 'reflection'
  rating?: number
  explanation?: string
  reflection?: {
    feelings?: string
    thoughts?: string
    sensations?: string
    needs?: string
  }
  predictedMood?: string
  matchedKeywords?: string[]
  predictionResponse: PredictionResponse
  finalMood: string
}

export type HistoryItem = {
  id: string
  createdAt: string
  checkInType: 'rating' | 'reflection'
  rating?: number
  explanation?: string
  reflection?: {
    feelings: string
    thoughts: string
    sensations: string
    needs: string
  }
  finalMood: string
  predictedMood?: string
  predictionResponse: PredictionResponse
}

type ActionResult = { ok: true; item: HistoryItem } | { ok: false; message: string }

export type CheckInUpdateInput = {
  id: string
  rating?: number
  explanation?: string
  reflection?: CheckInInput['reflection']
  finalMood: string
}

function cleanText(value: unknown, max = MAX_TEXT) {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, max)
}

async function getSessionID() {
  const cookieStore = await cookies()
  const current = cookieStore.get(SESSION_COOKIE)?.value
  if (current && /^[a-f0-9-]{36}$/.test(current)) return current

  const sessionID = randomUUID()
  cookieStore.set(SESSION_COOKIE, sessionID, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 365 * 2,
    path: '/',
  })
  return sessionID
}

function toHistoryItem(doc: Record<string, unknown>): HistoryItem {
  const reflection =
    doc.reflection && typeof doc.reflection === 'object'
      ? (doc.reflection as Record<string, unknown>)
      : undefined

  return {
    id: String(doc.id),
    createdAt: String(doc.createdAt),
    checkInType: doc.checkInType === 'reflection' ? 'reflection' : 'rating',
    rating: typeof doc.rating === 'number' ? doc.rating : undefined,
    explanation: typeof doc.explanation === 'string' ? doc.explanation : undefined,
    reflection: reflection
      ? {
          feelings: cleanText(reflection.feelings, 800),
          thoughts: cleanText(reflection.thoughts, 800),
          sensations: cleanText(reflection.sensations, 800),
          needs: cleanText(reflection.needs, 800),
        }
      : undefined,
    finalMood: typeof doc.finalMood === 'string' ? doc.finalMood : 'Check-in',
    predictedMood: typeof doc.predictedMood === 'string' ? doc.predictedMood : undefined,
    predictionResponse: responseValues.includes(doc.predictionResponse as PredictionResponse)
      ? (doc.predictionResponse as PredictionResponse)
      : 'not-applicable',
  }
}

export async function saveCheckIn(input: CheckInInput): Promise<ActionResult> {
  try {
    const sessionID = await getSessionID()
    const checkInType = input.checkInType === 'reflection' ? 'reflection' : 'rating'
    const rating =
      Number.isInteger(input.rating) && Number(input.rating) >= 1 && Number(input.rating) <= 5
        ? Number(input.rating)
        : undefined
    const predictionResponse = responseValues.includes(input.predictionResponse)
      ? input.predictionResponse
      : 'not-applicable'
    const finalMood = cleanText(input.finalMood, 80)

    if (!finalMood || (checkInType === 'rating' && !rating)) {
      return {
        ok: false,
        message: 'Please choose what feels closest before saving.',
      }
    }

    const reflection = {
      feelings: cleanText(input.reflection?.feelings, 800),
      thoughts: cleanText(input.reflection?.thoughts, 800),
      sensations: cleanText(input.reflection?.sensations, 800),
      needs: cleanText(input.reflection?.needs, 800),
    }

    if (checkInType === 'reflection' && !Object.values(reflection).some(Boolean)) {
      return {
        ok: false,
        message: 'Add anything you noticed, even if it is only a few words.',
      }
    }

    const payload = await getPayload({ config })
    const doc = await payload.create({
      collection: 'check-ins',
      overrideAccess: false,
      context: { moodSessionID: sessionID },
      data: {
        summary: finalMood,
        sessionID,
        checkInType,
        rating,
        explanation: cleanText(input.explanation),
        reflection,
        predictedMood: cleanText(input.predictedMood, 80),
        matchedKeywords: (input.matchedKeywords ?? [])
          .filter((word): word is string => typeof word === 'string')
          .slice(0, 12)
          .map((word) => ({ word: cleanText(word, 40) })),
        predictionResponse,
        finalMood,
      },
    })

    return { ok: true, item: toHistoryItem(doc as unknown as Record<string, unknown>) }
  } catch {
    return {
      ok: false,
      message: 'Your check-in could not be saved just now. Please try again.',
    }
  }
}

export async function getHistory(): Promise<HistoryItem[]> {
  try {
    const sessionID = await getSessionID()
    const payload = await getPayload({ config })
    const result = await payload.find({
      collection: 'check-ins',
      overrideAccess: false,
      context: { moodSessionID: sessionID },
      depth: 0,
      limit: 100,
      sort: '-createdAt',
    })

    return result.docs.map((doc) => toHistoryItem(doc as unknown as Record<string, unknown>))
  } catch {
    return []
  }
}

export async function updateCheckIn(input: CheckInUpdateInput): Promise<ActionResult> {
  try {
    const sessionID = await getSessionID()
    const id = cleanText(input.id, 100)
    const finalMood = cleanText(input.finalMood, 80)

    if (!id || !finalMood) {
      return { ok: false, message: 'Add a mood that feels right before saving.' }
    }

    const payload = await getPayload({ config })
    const existing = await payload.findByID({
      collection: 'check-ins',
      id,
      overrideAccess: false,
      context: { moodSessionID: sessionID },
      depth: 0,
    })

    const checkInType = existing.checkInType === 'reflection' ? 'reflection' : 'rating'
    const rating =
      Number.isInteger(input.rating) && Number(input.rating) >= 1 && Number(input.rating) <= 5
        ? Number(input.rating)
        : undefined
    const reflection = {
      feelings: cleanText(input.reflection?.feelings, 800),
      thoughts: cleanText(input.reflection?.thoughts, 800),
      sensations: cleanText(input.reflection?.sensations, 800),
      needs: cleanText(input.reflection?.needs, 800),
    }

    if (checkInType === 'rating' && !rating) {
      return { ok: false, message: 'Choose the rating that feels closest.' }
    }
    if (checkInType === 'reflection' && !Object.values(reflection).some(Boolean)) {
      return { ok: false, message: 'Keep at least one reflection before saving.' }
    }

    const doc = await payload.update({
      collection: 'check-ins',
      id,
      overrideAccess: false,
      context: { moodSessionID: sessionID },
      data:
        checkInType === 'rating'
          ? {
              rating,
              explanation: cleanText(input.explanation),
              finalMood,
            }
          : {
              reflection,
              finalMood,
              predictionResponse:
                existing.predictionResponse === 'accepted' ? 'edited' : existing.predictionResponse,
            },
    })

    return { ok: true, item: toHistoryItem(doc as unknown as Record<string, unknown>) }
  } catch {
    return {
      ok: false,
      message: 'This check-in could not be updated just now. Please try again.',
    }
  }
}
