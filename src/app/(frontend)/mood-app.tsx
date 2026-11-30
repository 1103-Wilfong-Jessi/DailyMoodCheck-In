'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import {
  getHistory,
  saveCheckIn,
  updateCheckIn,
  type CheckInUpdateInput,
  type HistoryItem,
} from './actions'
import { predictMood, type Reflection } from '@/lib/mood-prediction'

type Screen = 'today' | 'reflect' | 'prediction' | 'saved' | 'history'

const moods = [
  { rating: 1, label: 'Terrible', face: 'M8 16s2-3 6-3 6 3 6 3' },
  { rating: 2, label: 'Rough', face: 'M9 16c2-2 4-2 6 0' },
  { rating: 3, label: 'Okay', face: 'M9 16h6' },
  { rating: 4, label: 'Good', face: 'M9 15c2 2 4 2 6 0' },
  { rating: 5, label: 'Perfect', face: 'M8 14s2 4 6 4 6-4 6-4' },
] as const

const emptyReflection: Reflection = {
  feelings: '',
  thoughts: '',
  sensations: '',
  needs: '',
}

function Icon({
  name,
  className = 'size-5',
}: {
  name: 'home' | 'history' | 'spark' | 'arrow' | 'check' | 'close' | 'edit' | 'calendar'
  className?: string
}) {
  const paths = {
    home: <path d="M3 11.5 12 4l9 7.5M5.5 10v10h13V10M9.5 20v-6h5v6" />,
    history: <path d="M4 5v5h5M5.2 9.8A8 8 0 1 1 4 14M12 8v5l3 2" />,
    spark: (
      <path d="m12 3 1.4 4.1L17.5 8.5l-4.1 1.4L12 14l-1.4-4.1-4.1-1.4 4.1-1.4L12 3ZM18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
    ),
    arrow: <path d="m9 18 6-6-6-6" />,
    check: <path d="m5 12 4 4L19 6" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    edit: <path d="m4 20 4.2-1 10.5-10.5a2.1 2.1 0 0 0-3-3L5.2 16 4 20ZM14.5 7l3 3" />,
    calendar: <path d="M6 3v3M18 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1Z" />,
  }

  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="2.15"
      strokeLinecap="round"
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
    >
      {paths[name]}
    </svg>
  )
}

function MoodFace({ face, className = 'size-7' }: { face: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      viewBox="0 0 28 28"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
    >
      <circle cx="14" cy="14" r="11" fill="currentColor" fillOpacity="0.06" />
      <path d="M10 11h.01M18 11h.01" strokeWidth="3" />
      <path d={face} />
    </svg>
  )
}

export default function MoodApp() {
  const [screen, setScreen] = useState<Screen>('today')
  const [rating, setRating] = useState<number>()
  const [explanation, setExplanation] = useState('')
  const [reflection, setReflection] = useState(emptyReflection)
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [historyLoaded, setHistoryLoaded] = useState(false)
  const [editingID, setEditingID] = useState<string>()
  const [editDraft, setEditDraft] = useState<CheckInUpdateInput>()
  const [responseMode, setResponseMode] = useState<'none' | 'reject' | 'edit'>('none')
  const [editedMood, setEditedMood] = useState('')
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  const prediction = useMemo(() => predictMood(reflection), [reflection])
  const today = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date())

  useEffect(() => {
    startTransition(async () => {
      const items = await getHistory()
      setHistory(items)
      setHistoryLoaded(true)
    })
  }, [])

  const reset = () => {
    setRating(undefined)
    setExplanation('')
    setReflection(emptyReflection)
    setResponseMode('none')
    setEditedMood('')
    setError('')
    setScreen('today')
  }

  const store = (input: Parameters<typeof saveCheckIn>[0]) => {
    setError('')
    startTransition(async () => {
      const result = await saveCheckIn(input)
      if (!result.ok) {
        setError(result.message)
        return
      }
      setHistory((current) => [result.item, ...current])
      setScreen('saved')
    })
  }

  const saveRating = () => {
    const mood = moods.find((item) => item.rating === rating)
    if (!mood) {
      setError('Choose the option that feels closest. There is no wrong answer.')
      return
    }
    store({
      checkInType: 'rating',
      rating,
      explanation,
      predictionResponse: 'not-applicable',
      finalMood: mood.label,
    })
  }

  const saveReflection = (response: 'accepted' | 'rejected' | 'edited', finalMood: string) => {
    if (!finalMood.trim()) {
      setError('Add a few words for what feels closer to you.')
      return
    }
    store({
      checkInType: 'reflection',
      reflection,
      predictedMood: prediction.label,
      matchedKeywords: prediction.matches,
      predictionResponse: response,
      finalMood,
    })
  }

  const openHistory = () => {
    setError('')
    setEditingID(undefined)
    setEditDraft(undefined)
    setScreen('history')
  }

  const startEditing = (item: HistoryItem) => {
    setError('')
    setEditingID(item.id)
    setEditDraft({
      id: item.id,
      rating: item.rating,
      explanation: item.explanation ?? '',
      reflection: item.reflection ?? emptyReflection,
      finalMood: item.finalMood,
    })
  }

  const cancelEditing = () => {
    setError('')
    setEditingID(undefined)
    setEditDraft(undefined)
  }

  const saveEdit = () => {
    if (!editDraft) return
    setError('')
    startTransition(async () => {
      const result = await updateCheckIn(editDraft)
      if (!result.ok) {
        setError(result.message)
        return
      }
      setHistory((current) =>
        current.map((item) => (item.id === result.item.id ? result.item : item)),
      )
      cancelEditing()
    })
  }

  return (
    <main className="min-h-dvh bg-[#eaf2fa] text-[#18324b]">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-hidden bg-[#f8fbfe] shadow-[0_24px_80px_rgba(39,77,112,0.16)] sm:my-6 sm:min-h-[calc(100dvh-3rem)] sm:rounded-[2rem]">
        <header className="px-6 pb-5 pt-7">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[13px] font-bold uppercase tracking-[0.15em] text-[#426782]">
                Daily Mood
              </p>
              <h1 className="mt-1 text-xl font-bold tracking-[-0.02em] text-[#143452]">Check-In</h1>
            </div>
            <div className="grid size-11 place-items-center rounded-2xl bg-[#dfeefa] text-[#2c6e9e]">
              <Icon name="spark" className="size-6" />
            </div>
          </div>
        </header>

        <div className="flex-1 px-5 pb-28">
          {screen === 'today' && (
            <section className="animate-in">
              <p
                suppressHydrationWarning
                className="flex items-center gap-2 text-[13px] font-bold text-[#4b6c85]"
              >
                <Icon name="calendar" className="size-4" />
                {today}
              </p>
              <div className="mt-5 rounded-[1.75rem] bg-[#dcecf8] px-5 py-7">
                <p className="text-[15px] font-semibold text-[#3f6b8d]">A moment for you</p>
                <h2 className="mt-2 max-w-[300px] text-[2rem] font-bold leading-[1.12] tracking-[-0.035em] text-[#173d5e]">
                  How are you feeling today?
                </h2>
                <p className="mt-3 text-[15px] leading-6 text-[#456b88]">
                  Whatever is here is welcome. Choose what feels closest.
                </p>
              </div>

              <div
                className="mt-6 grid grid-cols-5 gap-2"
                role="radiogroup"
                aria-label="Choose your mood"
              >
                {moods.map((mood) => {
                  const selected = rating === mood.rating
                  return (
                    <button
                      key={mood.rating}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setRating(mood.rating)
                        setError('')
                      }}
                      className={`flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border px-1 transition ${
                        selected
                          ? 'border-[#4f91bd] bg-[#e1f0fa] text-[#19557e] shadow-[0_8px_20px_rgba(56,112,151,0.12)]'
                          : 'border-[#dbe7ef] bg-white text-[#68849a] hover:border-[#a9cadf] hover:bg-[#f3f8fc]'
                      }`}
                    >
                      <MoodFace face={mood.face} className="size-8" />
                      <span className="text-xs font-bold">{mood.label}</span>
                    </button>
                  )
                })}
              </div>

              <label className="mt-6 block">
                <span className="text-[15px] font-bold text-[#294b66]">
                  Want to add a little more?
                </span>
                <span className="ml-2 text-[13px] font-medium text-[#5f788b]">Optional</span>
                <textarea
                  value={explanation}
                  onChange={(event) => setExplanation(event.target.value)}
                  maxLength={1200}
                  placeholder="What might be shaping this feeling?"
                  className="mt-3 min-h-28 w-full resize-none rounded-2xl border border-[#cbdde8] bg-white p-4 text-base leading-7 text-[#203f58] outline-none transition placeholder:text-[#71889a] focus:border-[#4f91bd] focus:ring-4 focus:ring-[#dfeef8]"
                />
              </label>

              {error && <p className="mt-3 text-[15px] font-medium text-[#91454d]">{error}</p>}

              <button
                type="button"
                onClick={saveRating}
                disabled={isPending}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#286b98] px-5 py-4 text-[15px] font-bold text-white shadow-[0_12px_25px_rgba(40,107,152,0.22)] transition hover:bg-[#215e88] disabled:opacity-60"
              >
                {isPending ? 'Saving gently…' : 'Complete check-in'}
                {!isPending && <Icon name="arrow" className="size-5" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setError('')
                  setScreen('reflect')
                }}
                className="mt-3 w-full rounded-2xl border border-[#b9d3e3] bg-[#edf6fb] px-5 py-4 text-[15px] font-bold text-[#285f84] transition hover:bg-[#e4f1f8]"
              >
                I don&apos;t know how I feel
              </button>
            </section>
          )}

          {screen === 'reflect' && (
            <section className="animate-in">
              <button
                type="button"
                onClick={() => setScreen('today')}
                className="mb-5 inline-flex items-center gap-1 text-[15px] font-bold text-[#416c8b]"
              >
                <Icon name="arrow" className="size-4 rotate-180" />
                Back to check-in
              </button>
              <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-[#56738a]">
                Guided reflection
              </p>
              <h2 className="mt-2 text-[1.85rem] font-bold leading-tight tracking-[-0.03em] text-[#173d5e]">
                Let&apos;s notice what&apos;s here.
              </h2>
              <p className="mt-3 text-[15px] leading-7 text-[#506f86]">
                You can write a word, a sentence, or leave any box blank. There is no right way to
                do this.
              </p>

              <div className="mt-6 space-y-4">
                {(
                  [
                    ['feelings', 'Feelings', 'If you had to guess, what emotions might be nearby?'],
                    ['thoughts', 'Thoughts', 'What thoughts keep showing up?'],
                    ['sensations', 'Body sensations', 'What do you notice in your body?'],
                    [
                      'needs',
                      'What you may need',
                      'Rest, space, connection, movement… anything at all.',
                    ],
                  ] as const
                ).map(([key, label, placeholder], index) => (
                  <label
                    key={key}
                    className="block rounded-2xl border border-[#cfdfe8] bg-white p-4"
                  >
                    <span className="flex items-center gap-3 text-[15px] font-bold text-[#294b66]">
                      <span className="grid size-8 place-items-center rounded-full bg-[#dcecf6] text-[13px] font-bold text-[#356d93]">
                        {index + 1}
                      </span>
                      {label}
                    </span>
                    <textarea
                      value={reflection[key]}
                      onChange={(event) =>
                        setReflection((current) => ({
                          ...current,
                          [key]: event.target.value,
                        }))
                      }
                      maxLength={800}
                      rows={2}
                      placeholder={placeholder}
                      className="mt-3 w-full resize-none bg-transparent text-base leading-7 text-[#203f58] outline-none placeholder:text-[#71889a]"
                    />
                  </label>
                ))}
              </div>

              {error && <p className="mt-3 text-[15px] font-medium text-[#91454d]">{error}</p>}
              <button
                type="button"
                onClick={() => {
                  if (!Object.values(reflection).some((value) => value.trim())) {
                    setError('Add anything you notice, even if it is only a word.')
                    return
                  }
                  setError('')
                  setEditedMood(prediction.label)
                  setScreen('prediction')
                }}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#286b98] px-5 py-4 text-[15px] font-bold text-white shadow-[0_12px_25px_rgba(40,107,152,0.2)]"
              >
                Gently reflect my words
                <Icon name="spark" className="size-5" />
              </button>
            </section>
          )}

          {screen === 'prediction' && (
            <section className="animate-in">
              <button
                type="button"
                onClick={() => setScreen('reflect')}
                className="mb-5 inline-flex items-center gap-1 text-[15px] font-bold text-[#416c8b]"
              >
                <Icon name="arrow" className="size-4 rotate-180" />
                Back to reflection
              </button>
              <div className="rounded-[1.75rem] bg-[#dcecf8] p-6 text-center">
                <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-white text-[#286b98] shadow-sm">
                  <Icon name="spark" className="size-7" />
                </div>
                <p className="mt-5 text-[13px] font-bold uppercase tracking-[0.16em] text-[#4f7189]">
                  A gentle guess
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-[-0.025em] text-[#173d5e]">
                  {prediction.label}
                </h2>
                <p className="mx-auto mt-3 max-w-xs text-[15px] leading-7 text-[#456b86]">
                  {prediction.description}
                </p>
                {prediction.matches.length > 0 && (
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {prediction.matches.map((word) => (
                      <span
                        key={word}
                        className="rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold text-[#3f6c8b]"
                      >
                        {word}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-5 rounded-2xl border border-[#d9e6ee] bg-white p-4">
                <p className="text-[15px] leading-7 text-[#4d6d84]">
                  This is only a suggestion based on the words you used, not a diagnosis. You know
                  your experience best.
                </p>
              </div>

              {responseMode === 'none' ? (
                <div className="mt-6 grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => saveReflection('accepted', prediction.label)}
                    className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl bg-[#286b98] px-2 py-4 text-sm font-bold text-white"
                  >
                    <Icon name="check" className="size-6" />
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResponseMode('reject')
                      setEditedMood('')
                    }}
                    className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-[#cbdce6] bg-white px-2 py-4 text-sm font-bold text-[#405f76]"
                  >
                    <Icon name="close" className="size-6" />
                    Not quite
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResponseMode('edit')
                      setEditedMood(prediction.label)
                    }}
                    className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-[#b9d3e3] bg-[#edf6fb] px-2 py-4 text-sm font-bold text-[#286589]"
                  >
                    <Icon name="edit" className="size-6" />
                    Edit
                  </button>
                </div>
              ) : (
                <div className="mt-6 rounded-2xl border border-[#d9e6ee] bg-white p-4">
                  <label className="text-[15px] font-bold text-[#294b66]">
                    {responseMode === 'edit'
                      ? 'What wording feels more like you?'
                      : 'What feels closer, if anything?'}
                    <input
                      autoFocus
                      value={editedMood}
                      onChange={(event) => setEditedMood(event.target.value)}
                      maxLength={80}
                      placeholder="Your own words are welcome"
                      className="mt-3 w-full rounded-xl border border-[#cbdce6] bg-[#f9fbfd] px-4 py-3 text-base font-normal text-[#203f58] outline-none placeholder:text-[#71889a] focus:border-[#4f91bd] focus:ring-4 focus:ring-[#e5f1f8]"
                    />
                  </label>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setResponseMode('none')}
                      className="flex-1 rounded-xl border border-[#cbdce6] px-4 py-3 text-[15px] font-bold text-[#4d687c]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        saveReflection(
                          responseMode === 'edit' ? 'edited' : 'rejected',
                          editedMood || 'Still figuring it out',
                        )
                      }
                      className="flex-1 rounded-xl bg-[#286b98] px-4 py-3 text-[15px] font-bold text-white disabled:opacity-60"
                    >
                      Save this
                    </button>
                  </div>
                </div>
              )}
              {error && <p className="mt-3 text-[15px] font-medium text-[#91454d]">{error}</p>}
            </section>
          )}

          {screen === 'saved' && (
            <section className="animate-in flex min-h-[62vh] flex-col items-center justify-center text-center">
              <div className="grid size-24 place-items-center rounded-[2rem] bg-[#dcecf8] text-[#286b98]">
                <Icon name="check" className="size-12" />
              </div>
              <p className="mt-7 text-[13px] font-bold uppercase tracking-[0.16em] text-[#56738a]">
                Check-in saved
              </p>
              <h2 className="mt-2 text-[2rem] font-bold tracking-[-0.035em] text-[#173d5e]">
                Thank you for checking in.
              </h2>
              <p className="mt-3 max-w-xs text-[15px] leading-7 text-[#506f86]">
                Showing up with curiosity is enough. Your response is now part of your private
                history.
              </p>
              <button
                type="button"
                onClick={openHistory}
                className="mt-7 w-full rounded-2xl bg-[#286b98] px-5 py-4 text-[15px] font-bold text-white"
              >
                View my history
              </button>
              <button
                type="button"
                onClick={reset}
                className="mt-3 px-5 py-3 text-[15px] font-bold text-[#416c8b]"
              >
                Return home
              </button>
            </section>
          )}

          {screen === 'history' && (
            <section className="animate-in">
              <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-[#56738a]">
                Your journey
              </p>
              <h2 className="mt-2 text-[1.9rem] font-bold tracking-[-0.035em] text-[#173d5e]">
                Check-in history
              </h2>
              <p className="mt-2 text-[15px] leading-7 text-[#506f86]">
                A quiet record of what you&apos;ve noticed, one day at a time.
              </p>

              {isPending && !historyLoaded ? (
                <div className="mt-8 rounded-2xl border border-[#d2e0e8] bg-white p-6 text-center text-[15px] font-medium text-[#587287]">
                  Gathering your check-ins…
                </div>
              ) : history.length === 0 ? (
                <div className="mt-8 rounded-[1.75rem] border border-dashed border-[#c9dce8] bg-[#f1f7fb] p-8 text-center">
                  <Icon name="history" className="mx-auto size-10 text-[#4f748e]" />
                  <h3 className="mt-4 text-lg font-bold text-[#315570]">
                    Your history starts here
                  </h3>
                  <p className="mt-2 text-[15px] leading-7 text-[#587287]">
                    Your first check-in will appear here when you&apos;re ready.
                  </p>
                  <button
                    type="button"
                    onClick={reset}
                    className="mt-5 rounded-xl bg-[#286b98] px-5 py-3 text-[15px] font-bold text-white"
                  >
                    Check in now
                  </button>
                </div>
              ) : (
                <div className="mt-7 space-y-3">
                  {history.map((item) => {
                    const mood = moods.find((option) => option.rating === item.rating)
                    return (
                      <article
                        key={item.id}
                        className="rounded-2xl border border-[#dce7ee] bg-white p-4 shadow-[0_8px_24px_rgba(40,78,108,0.05)]"
                      >
                        <div className="flex items-start gap-4">
                          <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#e5f1f8] text-[#2f6d95]">
                            {mood ? (
                              <MoodFace face={mood.face} className="size-9" />
                            ) : (
                              <Icon name="spark" className="size-7" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-base font-bold text-[#284b66]">
                                {item.finalMood}
                              </h3>
                              <time className="shrink-0 text-[13px] font-semibold text-[#577084]">
                                {new Intl.DateTimeFormat('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                }).format(new Date(item.createdAt))}
                              </time>
                            </div>
                            <p className="mt-1 text-[13px] font-medium leading-5 text-[#577287]">
                              {item.checkInType === 'reflection'
                                ? 'Guided reflection'
                                : `${item.rating} of 5`}
                              {item.predictionResponse === 'edited' && ' · Edited in your words'}
                              {item.predictionResponse === 'rejected' && ' · Your own description'}
                            </p>
                            {item.explanation && (
                              <p className="mt-3 line-clamp-2 text-[15px] leading-6 text-[#496a82]">
                                {item.explanation}
                              </p>
                            )}
                            <button
                              type="button"
                              onClick={() => startEditing(item)}
                              className="mt-3 inline-flex min-h-9 items-center gap-2 text-[13px] font-bold text-[#286589]"
                            >
                              <Icon name="edit" className="size-4" />
                              Edit check-in
                            </button>
                          </div>
                        </div>
                        {editingID === item.id && editDraft && (
                          <div className="mt-4 border-t border-[#e1eaf0] pt-4">
                            {item.checkInType === 'rating' ? (
                              <>
                                <fieldset>
                                  <legend className="text-[15px] font-bold text-[#294b66]">
                                    Update your rating
                                  </legend>
                                  <div className="mt-3 grid grid-cols-5 gap-2">
                                    {moods.map((option) => (
                                      <button
                                        key={option.rating}
                                        type="button"
                                        aria-label={option.label}
                                        aria-pressed={editDraft.rating === option.rating}
                                        onClick={() =>
                                          setEditDraft((current) =>
                                            current
                                              ? {
                                                  ...current,
                                                  rating: option.rating,
                                                  finalMood: option.label,
                                                }
                                              : current,
                                          )
                                        }
                                        className={`grid min-h-14 place-items-center rounded-xl border ${
                                          editDraft.rating === option.rating
                                            ? 'border-[#4f91bd] bg-[#e1f0fa] text-[#19557e]'
                                            : 'border-[#dbe7ef] bg-[#f8fbfd] text-[#68849a]'
                                        }`}
                                      >
                                        <MoodFace face={option.face} className="size-7" />
                                      </button>
                                    ))}
                                  </div>
                                </fieldset>
                                <label className="mt-4 block text-[15px] font-bold text-[#294b66]">
                                  Note
                                  <textarea
                                    value={editDraft.explanation ?? ''}
                                    onChange={(event) =>
                                      setEditDraft((current) =>
                                        current
                                          ? { ...current, explanation: event.target.value }
                                          : current,
                                      )
                                    }
                                    maxLength={1200}
                                    rows={3}
                                    className="mt-2 w-full resize-none rounded-xl border border-[#cbdce6] bg-[#f9fbfd] p-3 text-base font-normal leading-7 text-[#203f58] outline-none focus:border-[#4f91bd] focus:ring-4 focus:ring-[#e5f1f8]"
                                  />
                                </label>
                              </>
                            ) : (
                              <>
                                <label className="block text-[15px] font-bold text-[#294b66]">
                                  Mood in your words
                                  <input
                                    value={editDraft.finalMood}
                                    onChange={(event) =>
                                      setEditDraft((current) =>
                                        current
                                          ? { ...current, finalMood: event.target.value }
                                          : current,
                                      )
                                    }
                                    maxLength={80}
                                    className="mt-2 w-full rounded-xl border border-[#cbdce6] bg-[#f9fbfd] px-3 py-3 text-base font-normal text-[#203f58] outline-none focus:border-[#4f91bd] focus:ring-4 focus:ring-[#e5f1f8]"
                                  />
                                </label>
                                <div className="mt-4 space-y-3">
                                  {(
                                    [
                                      ['feelings', 'Feelings'],
                                      ['thoughts', 'Thoughts'],
                                      ['sensations', 'Body sensations'],
                                      ['needs', 'What you may need'],
                                    ] as const
                                  ).map(([key, label]) => (
                                    <label
                                      key={key}
                                      className="block text-[15px] font-bold text-[#294b66]"
                                    >
                                      {label}
                                      <textarea
                                        value={editDraft.reflection?.[key] ?? ''}
                                        onChange={(event) =>
                                          setEditDraft((current) =>
                                            current
                                              ? {
                                                  ...current,
                                                  reflection: {
                                                    ...emptyReflection,
                                                    ...current.reflection,
                                                    [key]: event.target.value,
                                                  },
                                                }
                                              : current,
                                          )
                                        }
                                        maxLength={800}
                                        rows={2}
                                        className="mt-2 w-full resize-none rounded-xl border border-[#cbdce6] bg-[#f9fbfd] p-3 text-base font-normal leading-7 text-[#203f58] outline-none focus:border-[#4f91bd] focus:ring-4 focus:ring-[#e5f1f8]"
                                      />
                                    </label>
                                  ))}
                                </div>
                              </>
                            )}
                            {error && (
                              <p className="mt-3 text-[15px] font-medium text-[#91454d]">{error}</p>
                            )}
                            <div className="mt-4 flex gap-2">
                              <button
                                type="button"
                                onClick={cancelEditing}
                                disabled={isPending}
                                className="flex-1 rounded-xl border border-[#c7d9e4] px-4 py-3 text-[15px] font-bold text-[#46657b]"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={saveEdit}
                                disabled={isPending}
                                className="flex-1 rounded-xl bg-[#286b98] px-4 py-3 text-[15px] font-bold text-white disabled:opacity-60"
                              >
                                {isPending ? 'Saving…' : 'Save changes'}
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          )}
        </div>

        <nav
          aria-label="Primary navigation"
          className="fixed inset-x-0 bottom-0 z-20 mx-auto flex w-full max-w-md items-center justify-around border-t border-[#dce7ee] bg-[#f9fcfe]/95 px-7 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:bottom-6 sm:rounded-b-[2rem]"
        >
          <button
            type="button"
            onClick={reset}
            className={`flex min-h-12 min-w-24 flex-col items-center gap-1 text-[13px] font-bold ${
              screen !== 'history' ? 'text-[#286b98]' : 'text-[#647b8c]'
            }`}
          >
            <Icon name="home" className="size-6" />
            Today
          </button>
          <button
            type="button"
            onClick={openHistory}
            className={`flex min-h-12 min-w-24 flex-col items-center gap-1 text-[13px] font-bold ${
              screen === 'history' ? 'text-[#286b98]' : 'text-[#647b8c]'
            }`}
          >
            <Icon name="history" className="size-6" />
            History
          </button>
        </nav>
      </div>
    </main>
  )
}
