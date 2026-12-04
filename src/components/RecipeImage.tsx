import { UtensilsCrossed } from 'lucide-react'

/**
 * Recipe photos arrive in mixed shapes, mostly portrait stills from cooking
 * videos. The frame crops to fill, centered, where the dish usually is. Give
 * it an aspect ratio via className.
 */
export function RecipeImage({
  src,
  alt,
  className = '',
}: {
  src?: string | null
  alt: string
  className?: string
}) {
  return (
    <div className={`relative overflow-hidden bg-tint ${className}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-tint-ink opacity-40">
          <UtensilsCrossed className="size-10" />
        </div>
      )}
    </div>
  )
}
