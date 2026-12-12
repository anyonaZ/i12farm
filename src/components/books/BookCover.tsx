import { CATEGORY_ICON, Icon } from '@/components/Icon';

// Drawn covers for books without an uploaded one: a calm brand colour per
// shelf, the shelf's icon and the title.
const TINTS = ['bg-forest text-surface', 'bg-sprout-deep text-surface', 'bg-mint text-forest', 'bg-lime/60 text-forest'];

export function BookCover({
  title,
  cover,
  shelf,
  className = '',
  compact = false,
}: {
  title: string;
  cover: string | null;
  shelf: string | null;
  className?: string;
  /** Thumbnail size: the icon only. */
  compact?: boolean;
}) {
  if (cover) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={cover}
        alt=""
        loading="lazy"
        className={`aspect-[2/3] w-full rounded-xl border border-line bg-mint object-cover shadow-sm ${className}`}
      />
    );
  }
  const tint = TINTS[[...(shelf ?? title)].reduce((n, c) => n + c.charCodeAt(0), 0) % TINTS.length];
  return (
    <div
      aria-hidden="true"
      className={`flex aspect-[2/3] w-full flex-col justify-between overflow-hidden rounded-xl shadow-sm ${compact ? 'items-center justify-center rounded-md p-1' : 'p-2.5'} ${tint} ${className}`}
    >
      {compact ? (
        <Icon name={(shelf && CATEGORY_ICON[shelf]) || 'book'} size={20} />
      ) : (
        <>
          <Icon name={(shelf && CATEGORY_ICON[shelf]) || 'book'} size={22} />
          <span className="line-clamp-4 text-sm font-extrabold leading-tight">{title}</span>
          <span className="text-[10px] font-bold uppercase tracking-wide opacity-80">i12farm</span>
        </>
      )}
    </div>
  );
}
