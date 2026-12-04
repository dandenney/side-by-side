'use client'

import { useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { Tag } from '@/types/url-list'

type TagInputProps = {
  existingTags: Tag[]
  selectedTags?: Tag[]
  onTagSelect: (tag: Tag) => void
  onTagRemove: (tagId: string) => void
  onCreateTag?: (name: string) => Promise<Tag>
  listType: 'local' | 'shared'
  listId: string
  placeholder?: string
}

/**
 * Every tag is a chip you tap to toggle; the last chip turns into a small
 * field for making a new one. Nothing opens over the rest of the form.
 */
export default function TagInput({
  existingTags,
  selectedTags = [],
  onTagSelect,
  onTagRemove,
  onCreateTag,
  listType,
  listId,
  placeholder = 'New tag',
}: TagInputProps) {
  const [isAdding, setIsAdding] = useState(false)
  const [name, setName] = useState('')
  const [isCreating, setIsCreating] = useState(false)

  const isSelected = (tag: Tag) => selectedTags.some((t) => t.id === tag.id)

  // Known tags, plus any selected tag the list hasn't caught up with yet
  const allTags = [
    ...existingTags,
    ...selectedTags.filter((t) => !existingTags.some((e) => e.id === t.id)),
  ].sort((a, b) => a.name.localeCompare(b.name))

  const stopAdding = () => {
    setIsAdding(false)
    setName('')
  }

  const commit = async () => {
    const trimmed = name.trim()
    if (!trimmed) {
      stopAdding()
      return
    }
    if (isCreating) return

    // Typing a tag that already exists just selects it
    const match = allTags.find((t) => t.name.toLowerCase() === trimmed.toLowerCase())
    if (match) {
      if (!isSelected(match)) onTagSelect(match)
      stopAdding()
      return
    }

    setIsCreating(true)
    try {
      const created = onCreateTag
        ? await onCreateTag(trimmed)
        : { id: crypto.randomUUID(), name: trimmed, listId, listType, createdAt: new Date() }
      onTagSelect(created)
      stopAdding()
    } catch (error) {
      console.error('Error creating tag:', error)
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Tags">
      {allTags.map((tag) => {
        const selected = isSelected(tag)
        return (
          <button
            key={tag.id}
            type="button"
            aria-pressed={selected}
            onClick={() => (selected ? onTagRemove(tag.id) : onTagSelect(tag))}
            className={`flex min-h-[36px] min-w-0 max-w-full items-center gap-1 rounded-full px-3 py-1 text-sm transition-colors duration-150 ${
              selected
                ? 'bg-tint pl-2 font-semibold text-tint-ink'
                : 'border border-line bg-surface font-medium text-ink-soft hover:text-ink'
            }`}
          >
            {selected && <Check className="size-3.5 shrink-0" strokeWidth={2.5} />}
            <span className="truncate">{tag.name}</span>
          </button>
        )
      })}

      {isAdding ? (
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commit()
            } else if (e.key === 'Escape') {
              // Cancel the new tag, not the dialog around it
              e.stopPropagation()
              stopAdding()
            }
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          enterKeyHint="done"
          autoCapitalize="words"
          autoComplete="off"
          maxLength={40}
          disabled={isCreating}
          autoFocus
          className="h-9 w-36 rounded-full border border-line bg-surface px-3 text-base text-ink placeholder:text-ink-faint focus:border-transparent focus:outline-none focus:ring-2 focus:ring-hue-strong"
        />
      ) : (
        <button
          type="button"
          onClick={() => setIsAdding(true)}
          className="flex min-h-[36px] items-center gap-1 rounded-full border border-dashed border-line py-1 pl-2 pr-3 text-sm font-medium text-ink-faint hover:text-ink-soft"
        >
          <Plus className="size-3.5" />
          {placeholder}
        </button>
      )}
    </div>
  )
}
