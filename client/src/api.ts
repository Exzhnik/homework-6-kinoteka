import type { Item } from './types'

const API_URL = '/api/items'

const NETWORK_ERROR_MESSAGE =
  'Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.'

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  )
}

/** Проверяет, что сервер действительно вернул запись фильма. */
function isItem(value: unknown): value is Item {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }

  const candidate = value as Record<string, unknown>
  const id = candidate.id
  const isValidId = typeof id === 'string' && id.trim() !== ''

  return (
    isValidId &&
    typeof candidate.title === 'string' &&
    typeof candidate.favorite === 'boolean'
  )
}

/**
 * Достаёт человекочитаемое сообщение из тела ошибочного ответа.
 * Возвращает null, если тела нет, это не JSON или в нём нет message.
 */
async function readErrorMessage(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.json()
    if (typeof body !== 'object' || body === null) return null

    const message = (body as { message?: unknown }).message
    if (typeof message === 'string' && message.trim() !== '') {
      return message.trim()
    }
    if (Array.isArray(message)) {
      const parts = message.filter(
        (part): part is string => typeof part === 'string' && part.trim() !== '',
      )
      if (parts.length > 0) return parts.join('; ')
    }
  } catch {
    // В теле ответа нет JSON — обойдёмся сообщением по умолчанию.
  }

  return null
}

/**
 * Обёртка над fetch: ловит сетевые сбои и проверяет response.ok.
 * Ошибку отмены (AbortError) пробрасывает как есть — её обрабатывает вызывающий код.
 */
async function request(
  url: string,
  init: RequestInit,
  failureMessage: string,
): Promise<Response> {
  let response: Response
  try {
    response = await fetch(url, init)
  } catch (error) {
    if (isAbortError(error)) throw error
    throw new Error(NETWORK_ERROR_MESSAGE)
  }

  if (!response.ok) {
    const detail = await readErrorMessage(response)
    throw new Error(
      detail
        ? `${failureMessage}: ${detail}`
        : `${failureMessage} (код ${response.status}).`,
    )
  }

  return response
}

/** GET /api/items → список фильмов. */
export async function fetchItems(signal?: AbortSignal): Promise<Item[]> {
  const response = await request(
    API_URL,
    { method: 'GET', headers: { Accept: 'application/json' }, signal },
    'Ошибка сервера',
  )

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new Error('Не удалось прочитать ответ сервера. Попробуйте обновить страницу.')
  }

  if (!Array.isArray(body) || !body.every(isItem)) {
    throw new Error('Сервер вернул список фильмов в неожиданном формате.')
  }

  // Оставляем только поля контракта.
  return body.map((item: Item) => ({
    id: item.id,
    title: item.title,
    favorite: item.favorite,
  }))
}

/** POST /api/items с { title } → созданная запись. */
export async function createItem(title: string): Promise<Item> {
  const response = await request(
    API_URL,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ title }),
    },
    'Не удалось добавить фильм',
  )

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new Error(
      'Сервер прислал некорректный ответ. Обновите страницу, чтобы проверить список.',
    )
  }

  if (!isItem(body)) {
    throw new Error('Сервер вернул созданную запись в неожиданном формате.')
  }

  return { id: body.id, title: body.title, favorite: body.favorite }
}

/** PATCH /api/items/:id/favorite → обновлённая запись с новым favorite. */
export async function toggleFavoriteItem(id: string): Promise<Item> {
  const response = await request(
    `${API_URL}/${encodeURIComponent(id)}/favorite`,
    { method: 'PATCH', headers: { Accept: 'application/json' } },
    'Не удалось обновить избранное',
  )

  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new Error(
      'Сервер прислал некорректный ответ. Обновите страницу, чтобы проверить список.',
    )
  }

  if (!isItem(body)) {
    throw new Error('Сервер вернул запись в неожиданном формате.')
  }

  return { id: body.id, title: body.title, favorite: body.favorite }
}
