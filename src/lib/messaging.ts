export const isUuid = (value: unknown): value is string => typeof value === 'string' && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value)

export function mergeMessages<T extends { id: string; chat_id: string; created_at: string }>(current: T[], incoming: T[], chatId: string): T[] {
  return [...new Map([...current, ...incoming].filter(row => row.chat_id === chatId).map(row => [row.id, row])).values()]
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
}

export function olderMessagesFilter(message: { id: string; created_at: string }) {
  if (!isUuid(message.id) || !Number.isFinite(Date.parse(message.created_at)) || !/^[\dT:.+Z-]+$/.test(message.created_at)) throw new Error('Invalid message cursor')
  return `created_at.lt.${message.created_at},and(created_at.eq.${message.created_at},id.lt.${message.id})`
}
