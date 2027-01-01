import { useLikedTracks } from "~/providers/LikedTracksProvider";
import ArtistLinks from "./ArtistLinks";
import LikedHeart from "./LikedHeart";
import MediaItem from "./primitives/MediaItem";
import CardHeader from "./primitives/CardHeader";

export default function LikedTracksCard() {
  const { likedTracks, loading } = useLikedTracks();
  const header = "Liked tracks";
  const items = likedTracks.slice(0, 5);

  if (loading) {
    return (
      <div className="w-[350px]">
        <CardHeader isOffset>{header}</CardHeader>
        <div className="max-w-[350px] card p-6">
          <p className="color-fg-secondary">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <CardHeader isOffset>{header}</CardHeader>
      <div className="max-w-[350px] card p-6">
        {items.length === 0 ? (
          <p className="color-fg-secondary">Nothing liked yet.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {items.map((track) => (
              <MediaItem
                key={track.id}
                image={track.image}
                size="md"
                link={`/track/${track.id}`}
                title={
                  <span className="inline-flex items-center gap-1.5">
                    {track.title}
                    <LikedHeart trackId={track.id} />
                  </span>
                }
                alt={track.title}
                subtitle={<ArtistLinks artists={track.artists} />}
                meta={`${track.listen_count} plays`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
