import type { Access, CollectionConfig } from 'payload'

const isAdmin = (user: unknown) =>
  Boolean(user && typeof user === 'object' && 'collection' in user && user.collection === 'admins')

const sessionAccess: Access = ({ req }) => {
  if (isAdmin(req.user)) return true

  const sessionID = req.context?.moodSessionID
  if (typeof sessionID !== 'string' || sessionID.length < 20) return false

  return {
    sessionID: {
      equals: sessionID,
    },
  }
}

const sessionCreate: Access = ({ req }) =>
  isAdmin(req.user) ||
  (typeof req.context?.moodSessionID === 'string' && req.context.moodSessionID.length >= 20)

export const CheckIns: CollectionConfig = {
  slug: 'check-ins',
  access: {
    create: sessionCreate,
    read: sessionAccess,
    update: sessionAccess,
    delete: ({ req }) => isAdmin(req.user),
  },
  admin: {
    group: 'Wellbeing',
    useAsTitle: 'summary',
    defaultColumns: ['summary', 'finalMood', 'checkInType', 'createdAt'],
  },
  hooks: {
    beforeChange: [
      ({ data, operation, originalDoc, req }) => {
        const sessionID = req.context?.moodSessionID
        if (operation === 'create' && !isAdmin(req.user) && typeof sessionID === 'string') {
          data.sessionID = sessionID
        }

        const mood = data.finalMood || originalDoc?.finalMood || data.predictedMood || 'Check-in'
        const checkInDate = originalDoc?.createdAt ? new Date(originalDoc.createdAt) : new Date()
        data.summary = `${mood} · ${checkInDate.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })}`

        return data
      },
    ],
  },
  fields: [
    {
      name: 'summary',
      type: 'text',
      required: true,
      admin: { readOnly: true },
    },
    {
      name: 'sessionID',
      type: 'text',
      required: true,
      index: true,
      admin: { hidden: true },
      access: {
        read: ({ req }) => isAdmin(req.user),
        create: ({ req }) =>
          isAdmin(req.user) ||
          (typeof req.context?.moodSessionID === 'string' &&
            req.context.moodSessionID.length >= 20),
        update: ({ req }) => isAdmin(req.user),
      },
    },
    {
      name: 'checkInType',
      type: 'select',
      required: true,
      options: [
        { label: 'Mood rating', value: 'rating' },
        { label: 'Guided reflection', value: 'reflection' },
      ],
    },
    {
      name: 'rating',
      type: 'number',
      min: 1,
      max: 5,
      admin: {
        condition: (_, siblingData) => siblingData?.checkInType === 'rating',
      },
    },
    {
      name: 'explanation',
      type: 'textarea',
      maxLength: 1200,
    },
    {
      name: 'reflection',
      type: 'group',
      admin: {
        condition: (_, siblingData) => siblingData?.checkInType === 'reflection',
      },
      fields: [
        { name: 'feelings', type: 'textarea', maxLength: 800 },
        { name: 'thoughts', type: 'textarea', maxLength: 800 },
        { name: 'sensations', type: 'textarea', maxLength: 800 },
        { name: 'needs', type: 'textarea', maxLength: 800 },
      ],
    },
    {
      name: 'predictedMood',
      type: 'text',
      maxLength: 80,
      admin: { description: 'A gentle keyword-based suggestion, not a diagnosis.' },
    },
    {
      name: 'matchedKeywords',
      type: 'array',
      maxRows: 12,
      fields: [{ name: 'word', type: 'text', required: true, maxLength: 40 }],
    },
    {
      name: 'predictionResponse',
      type: 'select',
      required: true,
      options: [
        { label: 'Not applicable', value: 'not-applicable' },
        { label: 'Accepted', value: 'accepted' },
        { label: 'Rejected', value: 'rejected' },
        { label: 'Edited', value: 'edited' },
      ],
    },
    {
      name: 'finalMood',
      type: 'text',
      required: true,
      maxLength: 80,
    },
  ],
  timestamps: true,
  versions: false,
}
