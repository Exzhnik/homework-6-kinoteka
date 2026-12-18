import { useCallback, useEffect, useState } from 'react'
import { fetchItems, toggleFavoriteItem } from './api'
import ItemForm from './components/ItemForm'
import ItemList from './components/ItemList'
import type { Item } from './types'

type LoadStatus = 'loading' | 'error' | 'ready'

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim() !== '') {
    return error.message
  }
  return 'Не удалось загрузить кинотеку. Попробуйте ещё раз.'
}

export default function App() {
  const [items, setItems] = useState<Item[]>([])
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setStatus('loading')
    setLoadError(null)

    fetchItems(controller.signal)
      .then((loadedItems) => {
        if (controller.signal.aborted) return
        setItems(loadedItems)
        setStatus('ready')
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setLoadError(getErrorMessage(error))
        setStatus('error')
      })

    return () => controller.abort()
  }, [reloadKey])

  const handleRetry = useCallback(() => {
    setReloadKey((key) => key + 1)
  }, [])

  const handleCreated = useCallback((created: Item) => {
    setItems((current) => {
      const alreadyListed = current.some((item) => item.id === created.id)
      return alreadyListed
        ? current.map((item) => (item.id === created.id ? created : item))
        : [...current, created]
    })
  }, [])

  const handleToggleFavorite = useCallback(async (id: string) => {
    const updated = await toggleFavoriteItem(id)
    setItems((current) =>
      current.map((item) => (item.id === updated.id ? updated : item)),
    )
  }, [])

  // Пока список не загружен, непонятно, что уже есть в коллекции,
  // поэтому добавление временно недоступно.
  const isFormDisabled = status !== 'ready'
  const disabledHint =
    status === 'loading'
      ? 'Загружаем коллекцию — добавление станет доступно через мгновение.'
      : status === 'error'
        ? 'Список не загружен. Восстановите соединение и нажмите «Попробовать снова».'
        : undefined

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand__mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" focusable="false">
              <path
                d="M9 6.4v11.2L19 12 9 6.4Z"
                fill="currentColor"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="brand__name">Кинотека</span>
        </div>
        <p className="topbar__note">Личная коллекция</p>
      </header>

      <main className="main">
        <section className="hero" aria-labelledby="page-title">
          <p className="hero__eyebrow">Домашний киноархив</p>
          <h1 id="page-title" className="hero__title">
            Фильмы, которые
            <br />
            <em>хочется пересмотреть.</em>
          </h1>
          <p className="hero__lead">
            Собирайте любимые картины в одном месте: добавьте фильм в коллекцию, и он
            сразу появится на вашей полке.
          </p>
        </section>

        <div className="layout">
          <ItemForm
            disabled={isFormDisabled}
            disabledHint={disabledHint}
            onCreated={handleCreated}
          />
          <ItemList
            items={items}
            status={status}
            error={loadError}
            onRetry={handleRetry}
            onToggleFavorite={handleToggleFavorite}
          />
        </div>
      </main>

      <footer className="footer">
        <span className="footer__brand">Кинотека</span>
        <span className="footer__dot" aria-hidden="true">
          •
        </span>
        <span>Личная коллекция фильмов</span>
      </footer>
    </div>
  )
}
