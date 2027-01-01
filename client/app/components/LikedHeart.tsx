import { Heart } from "lucide-react";
import { useAppContext } from "~/providers/AppProvider";
import { useLikedTracks } from "~/providers/LikedTracksProvider";

interface Props {
  trackId: number;
  size?: number;
  className?: string;
  interactive?: boolean;
}

export default function LikedHeart({
  trackId,
  size = 14,
  className = "",
  interactive = false,
}: Props) {
  const { isLiked, toggleLike } = useLikedTracks();
  const { user } = useAppContext();
  const liked = isLiked(trackId);

  if (!liked && !(interactive && user)) {
    return null;
  }

  const classes = `inline-flex items-center align-middle ${
    liked
      ? "text-(--color-error)"
      : "text-(--color-fg-tertiary) hover:text-(--color-error)"
  } ${className}`;

  if (interactive && user) {
    return (
      <button
        type="button"
        title={liked ? "Unlike track" : "Like track"}
        aria-label={liked ? "Unlike track" : "Like track"}
        className={`${classes} hover:cursor-pointer`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleLike(trackId).catch((err) =>
            console.error("Failed to update like:", err),
          );
        }}
      >
        <Heart
          size={size}
          fill={liked ? "currentColor" : "none"}
          strokeWidth={2}
        />
      </button>
    );
  }

  return (
    <span title="Liked" aria-label="Liked" className={classes}>
      <Heart size={size} fill="currentColor" strokeWidth={2} />
    </span>
  );
}
