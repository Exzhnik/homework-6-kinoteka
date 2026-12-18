import { useId, useMemo, useRef, useState } from 'react'
import type { Item } from '../types'

export type ItemsStatus = 'loading' | 'error' | 'ready'

const FAVORITE_ERROR_FALLBACK = 'Не удалось обновить избранное. Попробуйте ещё раз.'

type SortMode = 'default' | 'asc' | 'desc'

const SORT_LABELS: Record<SortMode, string> = {
  default: 'по порядку',
  asc: 'А–Я',
  desc: 'Я–А',
}

function getFavoriteErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim() !== '') {
    return error.message
  }
  return FAVORITE_ERROR_FALLBACK
}

interface ItemListProps {
  items: Item[]
  status: ItemsStatus
  /** Текст ошибки загрузки (используется при status === 'error'). */
  error: string | null
  /** Повторная попытка загрузить список. */
  onRetry: () => void
  /** Переключает избранное на сервере и обновляет запись в состоянии. */
  onToggleFavorite: (id: string) => Promise<void>
}

/** 1 фильм, 2 фильма, 5 фильмов — без внешних библиотек. */
function formatFilmCount(count: number): string {
  const mod10 = count % 10
  const mod100 = count % 100

  let word = 'фильмов'
  if (mod10 === 1 && mod100 !== 11) {
    word = 'фильм'
  } else if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    word = 'фильма'
  }

  return `${count} ${word}`
}

export function ItemList({
  items,
  status,
  error,
  onRetry,
  onToggleFavorite,
}: ItemListProps) {
  const titleId = useId()
  const searchId = useId()
  const searchFieldRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [sortMode, setSortMode] = useState<SortMode>('default')
  const [pendingFavoriteIds, setPendingFavoriteIds] = useState<Set<string>>(
    () => new Set(),
  )
  const [favoriteError, setFavoriteError] = useState<string | null>(null)
  // Синхронный дубликат pending-состояния: не даёт отправить второй PATCH
  // по той же записи до того, как React применит обновление состояния.
  const pendingFavoriteIdsRef = useRef<Set<string>>(new Set())

  // Поиск идёт только по уже загруженному списку: никаких запросов к серверу.
  const normalizedQuery = query.trim().toLowerCase()
  const isSearchActive = normalizedQuery !== ''
  const showSearch = status === 'ready' && items.length > 0

  const favoriteCount = useMemo(
    () => items.filter((item) => item.favorite).length,
    [items],
  )

  const visibleItems = useMemo(() => {
    return items.filter((item) => {
      if (favoritesOnly && !item.favorite) return false
      if (isSearchActive && !item.title.toLowerCase().includes(normalizedQuery)) return false
      return true
    })
  }, [items, isSearchActive, normalizedQuery, favoritesOnly])

  const sortedItems = useMemo(() => {
    if (sortMode === 'default') return visibleItems
    const direction = sortMode === 'asc' ? 1 : -1
    return [...visibleItems].sort(
      (left, right) =>
        left.title.localeCompare(right.title, 'ru', { sensitivity: 'base' }) * direction,
    )
  }, [visibleItems, sortMode])

  const hasActiveFilters = isSearchActive || favoritesOnly
  const hasNoResults = showSearch && hasActiveFilters && visibleItems.length === 0
  const countLabel =
    hasActiveFilters && items.length > 0
      ? `Найдено: ${visibleItems.length} из ${items.length}`
      : formatFilmCount(items.length)

  const handleResetSearch = () => {
    setQuery('')
    searchFieldRef.current?.focus()
  }

  const handleResetFilters = () => {
    setQuery('')
    setFavoritesOnly(false)
    searchFieldRef.current?.focus()
  }

  const handleSortChange = () => {
    setSortMode((current) => {
      if (current === 'default') return 'asc'
      if (current === 'asc') return 'desc'
      return 'default'
    })
  }

  const toggleFavorite = async (item: Item) => {
    const { id, title } = item
    if (pendingFavoriteIdsRef.current.has(id)) return

    pendingFavoriteIdsRef.current.add(id)
    setPendingFavoriteIds(new Set(pendingFavoriteIdsRef.current))
    setFavoriteError(null)

    try {
      await onToggleFavorite(id)
    } catch (toggleError) {
      // Список не трогаем: запись остаётся в прежнем состоянии.
      setFavoriteError(
        `Не удалось обновить избранное для «${title}». ${getFavoriteErrorMessage(toggleError)}`,
      )
    } finally {
      pendingFavoriteIdsRef.current.delete(id)
      setPendingFavoriteIds(new Set(pendingFavoriteIdsRef.current))
    }
  }

  return (
    <section className="panel panel--list" aria-labelledby={titleId}>
      <header className="list__head">
        <p className="panel__eyebrow">Коллекция</p>
        <div className="list__titlerow">
          <h2 id={titleId} className="panel__title">
            Моя полка
          </h2>
          {status === 'ready' && (
            <span className="count" aria-live="polite">
              {countLabel}
            </span>
          )}
          {showSearch && (
            <button
              type="button"
              className={
                sortMode === 'default' ? 'sort-toggle' : 'sort-toggle sort-toggle--active'
              }
              aria-label={`Сортировка: ${SORT_LABELS[sortMode]}. Нажмите, чтобы изменить порядок.`}
              title="Изменить сортировку"
              onClick={handleSortChange}
            >
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">
                <path
                  d="M6.5 4v12M3.5 13l3 3 3-3M13.5 16V4M10.5 7l3-3 3 3"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Сортировка: {SORT_LABELS[sortMode]}</span>
            </button>
          )}
        </div>
      </header>

      {showSearch && (
        <div className="search-row">
          <div className="search" role="search" aria-label="Поиск по коллекции">
            <label className="visually-hidden" htmlFor={searchId}>
              Поиск фильмов по названию
            </label>
            <div className="search__field">
              <svg
                className="search__icon"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                focusable="false"
              >
                <circle cx="10.8" cy="10.8" r="6.3" stroke="currentColor" strokeWidth="1.7" />
                <path
                  d="m15.5 15.5 4.3 4.3"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
              <input
                ref={searchFieldRef}
                id={searchId}
                className="search__input"
                type="search"
                name="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Поиск по названию"
                autoComplete="off"
                spellCheck={false}
              />
              {query !== '' && (
                <button
                  type="button"
                  className="search__clear"
                  aria-label="Очистить поиск"
                  title="Очистить поиск"
                  onClick={handleResetSearch}
                >
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
                    <path
                      d="m4 4 8 8M12 4l-8 8"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            className={
              favoritesOnly
                ? 'favorites-filter favorites-filter--active'
                : 'favorites-filter'
            }
            aria-pressed={favoritesOnly}
            onClick={() => setFavoritesOnly((value) => !value)}
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
              <path
                d="m12 3.7 2.55 5.17 5.7.83-4.13 4.02.98 5.68L12 16.72 6.9 19.4l.98-5.68L3.75 9.7l5.7-.83L12 3.7Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
                fill={favoritesOnly ? 'currentColor' : 'none'}
              />
            </svg>
            <span>Избранное</span>
            <span className="favorites-filter__count">{favoriteCount}</span>
          </button>
        </div>
      )}

      {status === 'loading' && (
        <div className="state state--loading" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <h3 className="state__title">Загружаем фильмы…</h3>
          <p className="state__text">Секунду — заглядываем на вашу полку.</p>
        </div>
      )}

      {status === 'error' && (
        <div className="state state--error" role="alert">
          <span className="state__icon state__icon--error" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" focusable="false">
              <path
                d="M10.3 4.2 2.9 17a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path
                d="M12 9v4.6"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
              <circle cx="12" cy="16.5" r="1" fill="currentColor" />
            </svg>
          </span>
          <h3 className="state__title">Не удалось загрузить кинотеку</h3>
          <p className="state__text">{error ?? 'Что-то пошло не так. Попробуйте ещё раз.'}</p>
          <button type="button" className="button button--ghost" onClick={onRetry}>
            <svg
              className="button__icon"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M20 12a8 8 0 1 1-2.34-5.66"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M20 4.5v5h-5"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Попробовать снова
          </button>
        </div>
      )}

      {status === 'ready' && items.length === 0 && (
        <div className="state state--empty">
          <span className="state__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" focusable="false">
              <rect
                x="3"
                y="5"
                width="18"
                height="14"
                rx="3"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path
                d="M7.6 5v14M16.4 5v14M3 9.4h4.6M3 14.6h4.6M16.4 9.4H21M16.4 14.6H21"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path d="M11 9.3 14.2 12 11 14.7V9.3Z" fill="currentColor" />
            </svg>
          </span>
          <h3 className="state__title">Пока пусто</h3>
          <p className="state__text">
            Здесь появятся ваши фильмы. Добавьте первый — и он сразу займёт место на полке.
          </p>
        </div>
      )}

      {hasNoResults && (
        <div className="state state--empty state--no-results" role="status">
          <span className="state__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" focusable="false">
              <circle cx="10.8" cy="10.8" r="6.3" stroke="currentColor" strokeWidth="1.7" />
              <path
                d="m15.5 15.5 4.3 4.3"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <h3 className="state__title">
            {favoritesOnly && !isSearchActive ? 'В избранном пока пусто' : 'Ничего не найдено'}
          </h3>
          <p className="state__text">
            {favoritesOnly && !isSearchActive
              ? 'Отметьте фильм звёздочкой, и он появится здесь.'
              : favoritesOnly
                ? `Среди избранного нет фильмов по запросу «${query.trim()}».`
                : `По запросу «${query.trim()}» фильмов нет. Проверьте название или сбросьте поиск.`}
          </p>
          <button
            type="button"
            className="button button--ghost"
            onClick={favoritesOnly ? handleResetFilters : handleResetSearch}
          >
            <svg
              className="button__icon"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="m5 5 10 10M15 5 5 15"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </svg>
            {favoritesOnly ? 'Показать все фильмы' : 'Сбросить поиск'}
          </button>
        </div>
      )}

      {showSearch && visibleItems.length > 0 && (
        <>
          {favoriteError && (
            <p className="form__error movies__error" role="alert">
              {favoriteError}
            </p>
          )}
          <ol className="movies">
          {sortedItems.map((item, index) => {
            const isFavorite = item.favorite
            const isPending = pendingFavoriteIds.has(item.id)
            return (
              <li className="movies__item" key={item.id}>
                <span className="movies__index" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="movies__title">{item.title}</span>
                <button
                  type="button"
                  className={
                    isFavorite ? 'movie-favorite movie-favorite--active' : 'movie-favorite'
                  }
                  aria-pressed={isFavorite}
                  aria-busy={isPending || undefined}
                  aria-label={
                    isFavorite
                      ? `Убрать «${item.title}» из избранного`
                      : `Добавить «${item.title}» в избранное`
                  }
                  title={isFavorite ? 'Убрать из избранного' : 'В избранное'}
                  disabled={isPending}
                  onClick={() => toggleFavorite(item)}
                >
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                    <path
                      d="m12 3.7 2.55 5.17 5.7.83-4.13 4.02.98 5.68L12 16.72 6.9 19.4l.98-5.68L3.75 9.7l5.7-.83L12 3.7Z"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                      fill={isFavorite ? 'currentColor' : 'none'}
                    />
                  </svg>
                </button>
              </li>
            )
          })}
          </ol>
        </>
      )}
    </section>
  )
}

export default ItemList
