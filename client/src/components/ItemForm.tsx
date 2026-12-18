import { useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createItem } from '../api'
import type { Item } from '../types'

interface ItemFormProps {
  /** Блокирует добавление, пока список фильмов не загружен. */
  disabled?: boolean
  /** Пояснение, почему форма сейчас недоступна. */
  disabledHint?: string
  /** Вызывается после успешного POST — с записью, которую вернул сервер. */
  onCreated: (item: Item) => void
}

interface FormError {
  message: string
  /** true — ошибка относится к самому полю (например, пустое название). */
  isFieldError: boolean
}

const EMPTY_TITLE_ERROR = 'Введите название фильма — поле не может быть пустым.'
const FALLBACK_ERROR = 'Не удалось добавить фильм. Попробуйте ещё раз.'
const DEFAULT_HINT = 'Фильм появится в списке сразу после добавления — перезагружать страницу не нужно.'

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim() !== '') {
    return error.message
  }
  return FALLBACK_ERROR
}

export function ItemForm({ disabled = false, disabledHint, onCreated }: ItemFormProps) {
  const [title, setTitle] = useState('')
  const [error, setError] = useState<FormError | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const inputRef = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const inputId = useId()
  const errorId = useId()
  const hintId = useId()

  const isBlocked = disabled || isSubmitting
  const hint = disabled
    ? (disabledHint ?? 'Добавление фильмов сейчас недоступно.')
    : DEFAULT_HINT
  const describedBy = error
    ? `${error.isFieldError ? `${errorId} ` : ''}${hintId}`
    : hintId

  const handleChange = (value: string) => {
    setTitle(value)
    if (error) setError(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isBlocked) return

    const cleanTitle = title.trim()
    if (cleanTitle === '') {
      setError({ message: EMPTY_TITLE_ERROR, isFieldError: true })
      inputRef.current?.focus()
      return
    }

    // Запоминаем текст на момент отправки: если пользователь успеет что-то
    // допечатать, пока идёт запрос, после успеха не сотрём его правки.
    const titleAtSubmit = title
    setIsSubmitting(true)
    setError(null)

    try {
      // В список попадает именно запись из ответа сервера (её id и title).
      const created = await createItem(cleanTitle)
      setTitle((current) => (current === titleAtSubmit ? '' : current))
      onCreated(created)
      inputRef.current?.focus()
    } catch (submitError) {
      setError({ message: getErrorMessage(submitError), isFieldError: false })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="panel panel--form" aria-labelledby={titleId}>
      <header className="panel__head">
        <p className="panel__eyebrow">Пополнить коллекцию</p>
        <h2 id={titleId} className="panel__title">
          Добавить фильм
        </h2>
        <p className="panel__lead">
          Введите название картины — она сразу появится на вашей полке.
        </p>
      </header>

      <form className="form" onSubmit={handleSubmit} noValidate aria-busy={isSubmitting}>
        <div className="field">
          <label className="field__label" htmlFor={inputId}>
            Название фильма
          </label>
          <input
            ref={inputRef}
            id={inputId}
            name="title"
            type="text"
            className={
              error?.isFieldError ? 'field__input field__input--invalid' : 'field__input'
            }
            value={title}
            onChange={(event) => handleChange(event.target.value)}
            placeholder="Например, «Титаник»"
            autoComplete="off"
            disabled={disabled}
            aria-invalid={error?.isFieldError ? true : undefined}
            aria-describedby={describedBy}
          />
        </div>

        {error && (
          <p id={errorId} className="form__error" role="alert">
            <svg
              className="form__error-icon"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.6" />
              <path
                d="M10 5.8v4.9"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <circle cx="10" cy="13.9" r="1" fill="currentColor" />
            </svg>
            <span>{error.message}</span>
          </p>
        )}

        <button type="submit" className="button button--primary" disabled={isBlocked}>
          {isSubmitting ? (
            <>
              <span className="button__spinner" aria-hidden="true" />
              Добавляем…
            </>
          ) : (
            <>
              <svg
                className="button__icon"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
                focusable="false"
              >
                <path
                  d="M10 4.5v11M4.5 10h11"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
              Добавить фильм
            </>
          )}
        </button>

        <p id={hintId} className="form__hint">
          {hint}
        </p>
      </form>
    </section>
  )
}

export default ItemForm
