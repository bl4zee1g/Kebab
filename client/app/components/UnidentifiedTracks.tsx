import { useEffect, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { updateMbzId, type PaginatedResponse, type Track } from "api/api";
import ArtistLinks from "./ArtistLinks";
import Image from "./primitives/Image";
import { Link } from "react-router";

type UnidentifiedTrack = Track & { musicbrainz_id: string | null };

const FLAG_LABELS: Record<string, string> = {
  recording_mbid: "No recording MBID",
  release_mbid: "No release MBID",
  artist_mbid: "No artist MBID",
  duration: "No duration",
  artwork: "No cover",
};

function UnidentifiedRow({
  track,
  onSaved,
}: {
  track: UnidentifiedTrack;
  onSaved: (id: number) => void;
}) {
  const [mbid, setMbid] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [success, setSuccess] = useState(false);

  const artists = track.artists.map((artist) => artist.name).join(", ");
  const searchUrl = `https://musicbrainz.org/search?query=${encodeURIComponent(
    `${artists} ${track.title}`.trim(),
  )}&type=recording&method=indexed`;

  const save = async () => {
    const value = mbid.trim();
    if (!value) {
      setError("Enter a MusicBrainz recording ID first");
      return;
    }
    setLoading(true);
    setError(undefined);
    setSuccess(false);
    try {
      const res = await updateMbzId("track", track.id, value);
      if (!res.ok) {
        let message = `HTTP ${res.status}`;
        try {
          const body = await res.json();
          if (body?.error) message = body.error;
        } catch {}
        throw new Error(message);
      }
      setSuccess(true);
      onSaved(track.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save MBID");
    } finally {
      setLoading(false);
    }
  };

  return (
    <tr className="border-b border-(--color-bg-tertiary) last:border-b-0">
      <td className="py-3 pr-3 align-top">
        <div className="flex items-center gap-3">
          <Link to={`/track/${track.id}`} className="shrink-0">
            <Image
              src={track.image.small}
              size={48}
              alt={track.title}
              lazy
            />
          </Link>
          <div className="min-w-0">
            <Link
              to={`/track/${track.id}`}
              className="font-medium hover:text-(--color-fg-secondary) wrap-anywhere"
            >
              {track.title}
            </Link>
            <div className="text-sm color-fg-secondary wrap-anywhere">
              {track.artists.length > 0 ? (
                <ArtistLinks artists={track.artists} />
              ) : (
                "Unknown artist"
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {(track.missing ?? []).map((flag) => (
                <span
                  key={flag}
                  className="text-[11px] px-1.5 py-0.5 rounded bg-(--color-bg-tertiary) color-fg-secondary"
                >
                  {FLAG_LABELS[flag] ?? flag}
                </span>
              ))}
            </div>
          </div>
        </div>
      </td>
      <td className="py-3 pr-3 align-top text-end whitespace-nowrap color-fg-secondary">
        {track.listen_count} plays
      </td>
      <td className="py-3 align-top">
        <div className="flex flex-col gap-2 min-w-[230px]">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={mbid}
              onChange={(e) => setMbid(e.target.value)}
              placeholder="MusicBrainz recording ID"
              aria-label={`MusicBrainz recording ID for ${track.title}`}
              className="fg bg rounded-md p-2 flex-1 min-w-0 text-sm"
            />
            <button
              type="button"
              className="large-button px-3! py-2! text-sm"
              onClick={save}
              disabled={loading}
            >
              {loading ? "..." : "Save"}
            </button>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <a
              href={searchUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 link-underline color-fg-secondary"
            >
              <Search size={12} /> Search MusicBrainz
              <ExternalLink size={10} />
            </a>
            {success && <span className="success">Saved</span>}
            {error && <span className="error">{error}</span>}
          </div>
        </div>
      </td>
    </tr>
  );
}

export default function UnidentifiedTracks() {
  const [items, setItems] = useState<UnidentifiedTrack[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();

  const load = async (nextPage: number) => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await fetch(
        `/apis/web/v1/unidentified/tracks?limit=50&page=${nextPage}`,
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as PaginatedResponse<UnidentifiedTrack>;
      setItems(data.items ?? []);
      setTotal(data.total_record_count ?? 0);
      setHasNext(Boolean(data.has_next_page));
      setPage(nextPage);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tracks");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(1);
  }, []);

  const removeTrack = (id: number) => {
    setItems((prev) => prev.filter((track) => track.id !== id));
    setTotal((prev) => Math.max(0, prev - 1));
  };

  return (
    <div className="card p-5 sm:p-8 w-full min-w-[350px] max-w-[1100px]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
        <div>
          <h5 className="text-2xl font-semibold">Unidentified tracks</h5>
          <p className="text-sm color-fg-secondary mt-1">
            Most played tracks missing a MusicBrainz recording ID. Add the
            matching recording ID to identify them.
          </p>
        </div>
        <span className="text-sm color-fg-secondary whitespace-nowrap">
          {total.toLocaleString()} tracks
        </span>
      </div>

      {error && <p className="error mb-3">{error}</p>}
      {loading ? (
        <p className="color-fg-secondary">Loading...</p>
      ) : items.length === 0 ? (
        <p className="color-fg-secondary">
          Nothing unidentified on this page.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm sm:text-[15px]">
            <thead>
              <tr className="text-left color-fg-secondary border-b border-(--color-bg-tertiary)">
                <th className="font-normal pb-2 pr-3">Track</th>
                <th className="font-normal pb-2 pr-3 text-end">Plays</th>
                <th className="font-normal pb-2">MusicBrainz recording ID</th>
              </tr>
            </thead>
            <tbody>
              {items.map((track) => (
                <UnidentifiedRow
                  key={track.id}
                  track={track}
                  onSaved={removeTrack}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between mt-5">
        <button
          className="default"
          onClick={() => load(page - 1)}
          disabled={page <= 1 || loading}
        >
          Prev
        </button>
        <span className="text-sm color-fg-secondary">Page {page}</span>
        <button
          className="default"
          onClick={() => load(page + 1)}
          disabled={!hasNext || loading}
        >
          Next
        </button>
      </div>
    </div>
  );
}
