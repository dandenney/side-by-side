'use client'

import { useState, useMemo, useEffect } from 'react'
import { UrlListItem, Tag } from '@/types/url-list'
import { Plus, Trash2, Edit2, X, Link, Tag as TagIcon, StickyNote, Archive, Calendar, MapPin, Phone } from 'lucide-react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { DURATION, EASE, SPRING } from '@/lib/motion'
import Image from 'next/image'
import TagInput from './TagInput'
import { getUrlItems, updateUrlItem, deleteUrlItem, archiveUrlItem } from '@/lib/supabase/url-items'
import { getTags, createTag, deleteTag, addTagToItem, removeTagFromItem, getItemTags } from '@/lib/supabase/tags'
import { ImageIcon } from 'lucide-react'
import { AddItemSheet } from './AddItemSheet'
import { StarRating } from "@/components/ui/star-rating"
import { FeatureErrorBoundary, ComponentErrorBoundary } from './ErrorBoundaries'
import { DevDataToggle, readDataMode } from './DevDataToggle'
import { itemTitle } from '@/lib/url-item-title'
import type { DataMode } from './__fixtures__/url-list'

type UrlListProps = {
  listType: 'local' | 'shared'
  listId: string
}

export function UrlList({ listType, listId }: UrlListProps) {
  const [items, setItems] = useState<UrlListItem[]>([])
  const [tags, setTags] = useState<Tag[]>([])
  const [selectedItem, setSelectedItem] = useState<UrlListItem | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  // First fetch in flight. Until it lands, an empty `items` means "unknown",
  // not "empty" — show skeletons, never the empty state.
  const [isFetching, setIsFetching] = useState(true)
  // Dev-only: swap real data for a break-ui fixture (?data=worst|empty|one|many)
  const [dataMode, setDataMode] = useState<DataMode | null>(() => readDataMode())
  // Filter chip names from the last visit, so the chip row renders at its
  // final height before the items arrive. UrlList only mounts client-side
  // (pages gate on auth), so reading localStorage here can't mismatch SSR.
  const chipCacheKey = `sbs:filter-chips:${listType}:${listId}`
  const [cachedChips] = useState<string[]>(() => {
    if (typeof window === 'undefined') return []
    try {
      const parsed = JSON.parse(localStorage.getItem(chipCacheKey) ?? '[]')
      return Array.isArray(parsed) ? parsed.filter((t) => typeof t === 'string') : []
    } catch {
      return []
    }
  })
  const [editingItem, setEditingItem] = useState<UrlListItem | null>(null)
  const [editForm, setEditForm] = useState<Partial<UrlListItem>>({})
  const [mounted, setMounted] = useState(false)
  const [selectedTag, setSelectedTag] = useState<string | null>(null)
  const shouldReduceMotion = useReducedMotion()

  const hasArchivedItems = useMemo(() => items.some(item => item.archived), [items])
  const hasUnarchivedItems = useMemo(() => items.some(item => !item.archived), [items])

  // Get unique tags from all items
  const existingTags = useMemo(() => {
    const tags = new Set<string>()
    items.forEach(item => {
      if (item.tags) item.tags.forEach(tag => tags.add(tag.name))
    })
    return Array.from(tags)
  }, [items])

  const filterChips = isFetching ? cachedChips : existingTags

  useEffect(() => {
    if (isFetching || dataMode) return // never cache fixture tag names
    try {
      localStorage.setItem(chipCacheKey, JSON.stringify(existingTags))
    } catch {
      // storage full or blocked: the chip row just won't be pre-sized next time
    }
  }, [isFetching, existingTags, chipCacheKey, dataMode])

  const itemVariants = {
    initial: shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.95 },
    animate: shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 },
    exit: {
      opacity: 0,
      ...(shouldReduceMotion ? {} : { y: -10, scale: 0.95 }),
      transition: { duration: 0 }
    },
    tap: shouldReduceMotion ? {} : {
      scale: 0.97,
      transition: { duration: DURATION.press, ease: EASE.outQuart },
    },
  }

  // Shared layout transition for card-to-modal animation
  const layoutTransition = shouldReduceMotion
    ? { duration: 0 }
    : SPRING.layout

  useEffect(() => {
    async function loadData() {
      try {
        if (process.env.NODE_ENV !== 'production' && dataMode) {
          const { urlListFixture } = await import('./__fixtures__/url-list')
          const fixture = urlListFixture(dataMode, listType, listId)
          setItems(fixture.items)
          setTags(fixture.tags)
          return
        }
        const [itemsData, tagsData] = await Promise.all([
          getUrlItems(listType, listId),
          getTags(listType, listId)
        ])
        setItems(itemsData)
        setTags(tagsData)
      } catch (error) {
        console.error('Error loading data:', error)
      } finally {
        setIsFetching(false)
      }
    }
    loadData()
  }, [listType, listId, dataMode])

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleCardClick = (item: UrlListItem) => {
    setSelectedItem(item)
  }

  const handleCloseModal = () => {
    setSelectedItem(null)
    setEditingItem(null)
  }

  const startEdit = async (e: React.MouseEvent, item: UrlListItem) => {
    e.stopPropagation()
    try {
      // Get the latest item data with tags
      const updatedItems = await getUrlItems(listType, listId)
      const latestItem = updatedItems.find(i => i.id === item.id)
      if (latestItem) {
        setEditingItem(latestItem)
      }
    } catch (error) {
      // Fallback to the current item data if there's an error
      setEditingItem(item)
    }
  }

  const handleSaveEdit = async () => {
    if (editingItem) {
      try {
        // Updating an existing item
        const updatedItem = await updateUrlItem(editingItem) as UrlListItem
        
        // Refresh the items list to get the latest data with tags
        const refreshedItems = await getUrlItems(listType, listId)
        setItems(refreshedItems)
        
        // Update the selected item if it's the one being edited
        const refreshedItem = refreshedItems.find(item => item.id === updatedItem.id)
        if (refreshedItem) {
          setSelectedItem(refreshedItem)
        }
        
        setEditingItem(null)
        
        // If we're in a tag filter view and the item's tags changed,
        // we need to close the modal to prevent the broken animation
        const shouldCloseModal = selectedTag && 
          ((selectedTag === 'untagged' && editingItem.tags?.length) ||
          (selectedTag !== 'untagged' && !editingItem.tags?.some((tag: Tag) => tag.name === selectedTag)))
        
        if (shouldCloseModal) {
          setSelectedItem(null)
        }
      } catch (error) {
        alert('Failed to save item. Please try again.')
      }
    }
  }

  const deleteItem = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    try {
      await deleteUrlItem(id)
      setItems(items.filter(item => item.id !== id))
      setSelectedItem(null)
    } catch (error) {
      alert('Failed to delete item. Please try again.')
    }
  }

  const archiveItem = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    try {
      await archiveUrlItem(id)
      setItems(items.map(item =>
        item.id === id
          ? { ...item, archived: true, updatedAt: new Date() }
          : item
      ))
    } catch (error) {
      alert('Failed to archive item. Please try again.')
    }
  }

  const archiveAll = () => {
    if (!hasArchivedItems) return
    const archivedItems = items.filter(item => item.archived)
    setItems(items.filter(item => !item.archived))
  }

  const handleTagSelect = async (tag: Tag) => {
    if (!editingItem) return;
    
    try {
      await addTagToItem(editingItem.id, tag.id);
      const updatedItems = await getUrlItems(listType, listId);
      setItems(updatedItems);
      const updatedItem = updatedItems.find(item => item.id === editingItem.id);
      if (updatedItem) {
        setEditingItem(updatedItem);
        if (selectedItem?.id === updatedItem.id) {
          setSelectedItem(updatedItem);
        }
      }
    } catch (error) {
      console.error('Error adding tag:', error);
    }
  };

  const handleTagRemove = async (tagId: string) => {
    if (!editingItem) return;
    
    try {
      await removeTagFromItem(editingItem.id, tagId);
      const updatedItems = await getUrlItems(listType, listId);
      setItems(updatedItems);
      const updatedItem = updatedItems.find(item => item.id === editingItem.id);
      if (updatedItem) {
        setEditingItem(updatedItem);
        if (selectedItem?.id === updatedItem.id) {
          setSelectedItem(updatedItem);
        }
      }
    } catch (error) {
      console.error('Error removing tag:', error);
    }
  };

  const handleCreateTag = async (name: string) => {
    try {
      const newTag = await createTag({ name, listId, listType })
      setTags([...tags, newTag])
      return newTag
    } catch (error) {
      console.error('Error creating tag:', error)
      throw error
    }
  }

  const formatDate = (dateStr: string) => {
    const [year, month, day] = dateStr.split('-')
    const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
    return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
  }

  // Sort items by newest first (most recently added at the top)
  const sortedItems = useMemo(() => {
    return [...items].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    )
  }, [items])

  // Filter items by selected tag
  const filteredItems = useMemo(() => {
    if (!selectedTag) return sortedItems
    if (selectedTag === 'untagged') {
      return sortedItems.filter(item => !item.tags?.length)
    }
    return sortedItems.filter(item => 
      item.tags?.some(tag => tag.name === selectedTag)
    )
  }, [sortedItems, selectedTag])

  const visibleItems = filteredItems.filter(item => !item.archived)

  return (
    <FeatureErrorBoundary featureName="URL List">
      <div>
        <div className="mx-auto w-full max-w-md space-y-4 pb-32 md:max-w-2xl lg:max-w-4xl">
          {/* Tag Filter: one sideways-scrolling row on phones (a wall of
              wrapped chips pushes every card below the fold), wrapping on
              wider screens. Hidden when there's nothing to filter. */}
          {(isFetching || hasUnarchivedItems) && (
          <div className="-mx-4 flex gap-2 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
            {[null, 'untagged', ...filterChips].map((tag) => {
              const label = tag === null ? 'All' : tag === 'untagged' ? 'Untagged' : tag
              return (
              <button
                key={tag ?? '__all__'}
                onClick={() => setSelectedTag(tag)}
                title={label}
                className={`flex min-h-[36px] max-w-[16rem] shrink-0 items-center gap-1 rounded-full py-1 pl-2 pr-2.5 text-sm transition-colors duration-150 ${
                  selectedTag === tag
                    ? 'bg-hue-strong font-semibold text-on-hue'
                    : 'border border-line bg-surface font-medium text-ink-soft hover:text-ink'
                }`}
              >
                <TagIcon className="size-3 shrink-0" />
                <span className="truncate whitespace-nowrap">{label}</span>
              </button>
              )
            })}
          </div>
          )}

          {isFetching && (
            // Same box as a real card: 16:9 image, p-3, a text-sm title line
            // (20px line box) and a text-xs tag pill (20px)
            <div
              className="grid grid-cols-2 gap-3 lg:grid-cols-4"
              role="status"
              aria-live="polite"
              aria-label={listType === 'local' ? 'Loading spots' : 'Loading shares'}
            >
              {[...Array(6)].map((_, i) => (
                <div key={i} className="card flex animate-pulse flex-col overflow-hidden">
                  <div className="w-full bg-surface-2" style={{ aspectRatio: '16/9' }} />
                  <div className="flex flex-1 flex-col gap-2 p-3">
                    <div className="flex h-5 items-center">
                      <div className="h-3.5 w-4/5 rounded-full bg-surface-2" />
                    </div>
                    <div className="h-5 w-16 rounded-full bg-surface-2" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {mounted && !isFetching && visibleItems.length === 0 && (
            <div className="flex flex-col items-center gap-4 py-20 text-center">
              <div className="flex size-16 items-center justify-center rounded-full bg-tint">
                {listType === 'local' ? (
                  <MapPin className="size-7 text-tint-ink" />
                ) : (
                  <Link className="size-7 text-tint-ink" />
                )}
              </div>
              <div className="space-y-1">
                <p className="font-display text-lg font-semibold text-ink">
                  {listType === 'local' ? 'No spots saved yet' : 'Nothing shared yet'}
                </p>
                <p className="text-sm text-ink-soft">
                  {selectedTag
                    ? 'Nothing matches this tag.'
                    : listType === 'local'
                      ? 'Save the places you two want to check out.'
                      : 'Drop links, movies, and posts for each other here.'}
                </p>
              </div>
            </div>
          )}

          {/* Mount after the first fetch so cards already in the list render in
              place; only items added or removed later animate (no page-load
              choreography, per DESIGN.md) */}
          {!isFetching && (
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <AnimatePresence mode="popLayout" initial={false}>
                {visibleItems.map(item => (
                  <motion.div
                    key={item.id}
                    variants={itemVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    whileTap="tap"
                    layout
                    transition={layoutTransition}
                    className={`card flex cursor-pointer flex-col overflow-hidden transition-shadow duration-150 hover:shadow-pop ${selectedItem?.id === item.id ? 'pointer-events-none opacity-0' : ''}`}
                    layoutId={`card-${item.id}`}
                    onClick={() => handleCardClick(item)}
                    style={{ originX: 0.5, originY: 0.5 }}
                  >
                    <motion.div
                      className="relative w-full overflow-hidden bg-surface-2"
                      layoutId={`image-${item.id}`}
                      transition={layoutTransition}
                      style={{ aspectRatio: '16/9' }}
                    >
                      <CardImage src={item.imageUrl} alt={itemTitle(item)} />
                    </motion.div>
                    <div className="p-3 flex-1 flex flex-col gap-2">
                      {/* Clamped so one SEO-length og:title can't stretch the row;
                          the full title is in the tooltip and the detail view.
                          overflow-wrap: anywhere lets a raw-URL title wrap. */}
                      <motion.h3
                        className="line-clamp-3 text-sm font-semibold text-ink text-balance [overflow-wrap:anywhere]"
                        layoutId={`title-${item.id}`}
                        transition={layoutTransition}
                        title={itemTitle(item)}
                        dir="auto"
                      >
                        {itemTitle(item)}
                      </motion.h3>
                      <motion.div
                        className="flex flex-wrap gap-1"
                        layoutId={`tags-${item.id}`}
                        transition={layoutTransition}
                      >
                        {item.tags?.length ? (
                          <>
                            {item.tags.slice(0, 2).map(tag => (
                              <span
                                key={tag.id}
                                title={tag.name}
                                className="inline-flex max-w-full items-center gap-1 rounded-full bg-tint py-0.5 pl-1.5 pr-2 text-xs font-medium text-tint-ink"
                              >
                                <TagIcon className="size-3 shrink-0" />
                                <span className="truncate">{tag.name}</span>
                              </span>
                            ))}
                            {item.tags.length > 2 && (
                              <span
                                title={item.tags.slice(2).map(t => t.name).join(', ')}
                                className="inline-flex items-center rounded-full bg-tint px-2 py-0.5 text-xs font-medium tabular-nums text-tint-ink"
                              >
                                +{item.tags.length - 2}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 py-0.5 pl-1.5 pr-2 text-xs text-ink-faint">
                            <TagIcon className="size-3 shrink-0" />
                            Untagged
                          </span>
                        )}
                      </motion.div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </section>
          )}
        </div>

      {process.env.NODE_ENV !== 'production' && (
        <DevDataToggle mode={dataMode} onChange={setDataMode} />
      )}

      {/* Add Item Button */}
      <motion.button
        onClick={() => setIsModalOpen(true)}
        whileTap={shouldReduceMotion ? undefined : { scale: 0.92 }}
        aria-label="Add new item"
        className="fixed bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] right-4 z-30 flex size-14 items-center justify-center rounded-full bg-hue-strong text-on-hue shadow-pop md:bottom-8 md:right-8"
      >
        <Plus className="size-6" />
      </motion.button>

      {/* Item Detail Modal */}
      <AnimatePresence>
        {selectedItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={handleCloseModal}
          >
            <motion.div
              layout
              transition={layoutTransition}
              className="mx-auto flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-surface shadow-pop"
              layoutId={`card-${selectedItem.id}`}
              style={{ width: '100%', maxWidth: '56rem', height: '90dvh', originX: 0.5, originY: 0.5 }}
              onClick={(e) => e.stopPropagation()}
            >
              {editingItem && editingItem.id === selectedItem.id ? (
                <div className="flex flex-col h-full">
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    <div>
                      <label className="field-label">
                        Image URL
                      </label>
                      <input
                        type="url"
                        value={editingItem.imageUrl}
                        onChange={(e) => setEditingItem({ ...editingItem, imageUrl: e.target.value })}
                        className="field"
                        placeholder="Image URL"
                      />
                    </div>

                    <div>
                      <label className="field-label">
                        Title
                      </label>
                      <input
                        type="text"
                        value={editingItem.title}
                        onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })}
                        className="field"
                        placeholder="Title"
                      />
                    </div>

                    <div>
                      <label className="field-label">
                        Description
                      </label>
                      <input
                        type="text"
                        value={editingItem.description}
                        onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                        className="field"
                        placeholder="Description"
                      />
                    </div>

                    <div>
                      <label className="field-label">Tags</label>
                      <TagInput
                        existingTags={tags}
                        selectedTags={editingItem.tags}
                        onTagSelect={handleTagSelect}
                        onTagRemove={handleTagRemove}
                        onCreateTag={handleCreateTag}
                        listType={listType}
                        listId={listId}
                      />
                    </div>

                    <div>
                      <label className="field-label">
                        Notes
                      </label>
                      <textarea
                        value={editingItem.notes || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, notes: e.target.value })}
                        className="field"
                        rows={3}
                        placeholder="Notes (optional)"
                      />
                    </div>

                    <div className="flex gap-2 pt-4">
                      <button onClick={handleSaveEdit} className="btn-primary flex-1 text-sm">
                        Save
                      </button>
                      <button onClick={handleCloseModal} className="btn-quiet flex-1 text-sm">
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col h-full">
                  {/* Scrollable content area */}
                  <div className="flex-1 overflow-y-auto">
                    {/* Image with overlaid close button */}
                    <div className="relative">
                      {selectedItem.imageUrl ? (
                        <motion.div
                          className="relative w-full overflow-hidden bg-surface-2"
                          style={{ aspectRatio: '16/9' }}
                          layoutId={`image-${selectedItem.id}`}
                          transition={layoutTransition}
                        >
                          <Image
                            src={selectedItem.imageUrl}
                            alt={itemTitle(selectedItem)}
                            fill
                            className="object-cover ring-1 ring-inset ring-black/10"
                            sizes="(max-width: 768px) 100vw, 56rem"
                          />
                        </motion.div>
                      ) : (
                        <motion.div
                          className="relative w-full overflow-hidden bg-surface-2"
                          style={{ aspectRatio: '16/9' }}
                          layoutId={`image-${selectedItem.id}`}
                          transition={layoutTransition}
                        >
                          <div className="absolute inset-0 flex items-center justify-center text-ink-faint/50">
                            <ImageIcon className="size-12" />
                          </div>
                        </motion.div>
                      )}
                    </div>

                    <div className="p-6 space-y-4 pb-20">
                      {/* Title */}
                      <motion.h2
                        className="font-display text-2xl font-semibold text-ink text-balance"
                        layoutId={`title-${selectedItem.id}`}
                        transition={layoutTransition}
                      >
                        {itemTitle(selectedItem)}
                      </motion.h2>

                      <div className="space-y-4">
                        {selectedItem.description && (
                          <p className="text-sm text-ink-soft text-pretty break-words overflow-wrap-anywhere">{selectedItem.description}</p>
                        )}

                        <motion.div
                          className="flex flex-wrap gap-1.5"
                          layoutId={`tags-${selectedItem.id}`}
                          transition={layoutTransition}
                        >
                          {selectedItem.tags && selectedItem.tags.length > 0 ? (
                            selectedItem.tags.map(tag => (
                              <span
                                key={tag.id}
                                className="inline-flex items-center gap-1 rounded-full bg-tint py-0.5 pl-1.5 pr-2 text-xs font-medium text-tint-ink"
                              >
                                <TagIcon className="size-3" />
                                {tag.name}
                              </span>
                            ))
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 py-0.5 pl-1.5 pr-2 text-xs text-ink-faint">
                              <TagIcon className="size-3" />
                              Untagged
                            </span>
                          )}
                        </motion.div>

                        {selectedItem.notes && (
                          <div className="space-y-1">
                            <h3 className="text-xs font-bold uppercase tracking-wide text-hue">Notes</h3>
                            <p className="rounded-xl bg-wash p-3 text-sm text-ink-soft text-pretty break-words overflow-wrap-anywhere">
                              {selectedItem.notes}
                            </p>
                          </div>
                        )}

                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-sm text-ink-faint">
                            <Calendar className="size-4 shrink-0" />
                            <span className="tabular-nums">
                              Added {formatDate(selectedItem.createdAt.toISOString().split('T')[0])}
                            </span>
                          </div>

                          {selectedItem.url && (
                            <a
                              href={selectedItem.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-2 text-sm font-medium text-hue hover:underline"
                            >
                              <Link className="size-4 shrink-0" />
                              Visit website
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footer navigation - always visible */}
                  <nav className="flex shrink-0 items-center justify-between rounded-b-3xl border-t border-line-soft bg-surface-2/60 p-3">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteItem(e, selectedItem.id);
                      }}
                      aria-label="Delete item"
                      className="flex size-11 items-center justify-center rounded-full text-ink-faint hover:bg-surface-2 hover:text-red-600"
                    >
                      <Trash2 className="size-4" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        startEdit(e, selectedItem);
                      }}
                      aria-label="Edit item"
                      className="flex size-11 items-center justify-center rounded-full text-ink-faint hover:bg-surface-2 hover:text-ink"
                    >
                      <Edit2 className="size-4" />
                    </button>
                    {selectedItem.url && (
                      <a
                        href={selectedItem.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Visit website"
                        className="flex size-11 items-center justify-center rounded-full text-hue hover:bg-surface-2"
                      >
                        <Link className="size-4" />
                      </a>
                    )}
                    <button
                      onClick={handleCloseModal}
                      aria-label="Close modal"
                      className="flex size-11 items-center justify-center rounded-full text-ink-faint hover:bg-surface-2 hover:text-ink"
                    >
                      <X className="size-4" />
                    </button>
                  </nav>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add flow: search or paste, then confirm */}
      <AnimatePresence>
        {isModalOpen && (
          <AddItemSheet
            listType={listType}
            listId={listId}
            tags={tags}
            onCreateTag={handleCreateTag}
            onCreated={async () => setItems(await getUrlItems(listType, listId))}
            onClose={() => setIsModalOpen(false)}
          />
        )}
      </AnimatePresence>
      </div>
    </FeatureErrorBoundary>
  )
}

/**
 * Card image with a fallback: an og:image whose signed URL expired, or a
 * host that's gone, shows the same placeholder as "no image" instead of the
 * browser's broken-image icon and alt text.
 */
function CardImage({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])

  if (!src || failed) {
    return (
      <div className="absolute inset-0 flex items-center justify-center text-ink-faint/50">
        <ImageIcon className="size-8" />
      </div>
    )
  }
  return (
    <Image
      src={src}
      alt={alt}
      fill
      onError={() => setFailed(true)}
      className="object-cover ring-1 ring-inset ring-black/10"
      sizes="(max-width: 768px) 50vw, (max-width: 1280px) 25vw, 20vw"
    />
  )
}
