export function errorMessage(error: unknown, fallback = 'Une erreur est survenue. Réessayez.') {
  return error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
    ? error.message : fallback
}
