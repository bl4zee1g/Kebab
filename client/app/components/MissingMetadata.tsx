import { useEffect, useState, type ChangeEvent } from "react";
import { ExternalLink, Music, Search } from "lucide-react";
import {
  getMissingMetadata,
  replaceImage,
  updateMbzId,
  type Album,
  type PaginatedResponse,
  type Track,
  type Artist,
} from "api/api";
import ArtistLinks from "./ArtistLinks";
import Image from "./primitives/Image";
import { Link } from "react-router";

type Category =
  | "tracks-missing-mbid"
  | "releases-missing-mbid"
  | "releases-missing-cover"
  | "artists-missing-mbid"
  | "artists-missing-image";

type CategoryInfo = {
  key: Category;
  tab: string;
  description: string;
  noun: string;
};

const CATEGORIES: CategoryInfo[] = [
  {
    key: "tracks-missing-mbid",
    tab: "Track MBIDs",
    description:
      "Most played tracks missing a MusicBrainz recording ID. Add the matching recording ID to identify them.",
    noun: "tracks",
  },
  {
    key: "releases-missing-mbid",
    tab: "Release MBIDs",
    description:
      "Most played releases missing a MusicBrainz release ID. Add the matching release ID to identify them.",
    noun: "releases",
  },
  {
    key: "releases-missing-cover",
    tab: "Release covers",
    description:
      "Most played releases without cover art. Set a cover from an image URL or upload a file.",
    noun: "releases",
  },
  {
    key: "artists-missing-mbid",
    tab: "Artist MBIDs",
    description:
      "Most played artists missing a MusicBrainz artist ID. Add the matching artist ID to identify them.",
    noun: "artists",
  },
  {
    key: "artists-missing-image",
    tab: "Artist images",
    description:
      "Most played artists without an image. Set an image from a URL or upload a file.",
    noun: "artists",
  },
];

const FLAG_LABELS: Record<string, string> = {
  recording_mbid: "No recording MBID",
  release_mbid: "No release MBID",
  artist_mbid: "No artist MBID",
  duration: "No duration",
  artwork: "No cover",
};

function MusicBrainzCell({
  type,
  id,
  label,
  placeholder,
  searchQuery,
  searchType,
  onSaved,
}: {
  type: "track" | "album" | "artist";
  id: number;
  label: string;
  placeholder: string;
  searchQuery: string;
  searchType: "recording" | "release" | "artist";
  onSaved: (id: number) => void;
}) {
  const [mbid, setMbid] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [success, setSuccess] = useState(false);

  const searchUrl = `https://musicbrainz.org/search?query=${encodeURIComponent(
    searchQuery.trim(),
  )}&type=${searchType}&method=indexed`;

  const save = async () => {
    const value = mbid.trim();
    if (!value) {
      setError(`Enter a MusicBrainz ${searchType} ID first`);
      return;
    }
    setLoading(true);
    setError(undefined);
    setSuccess(false);
    try {
      const res = await updateMbzId(type, id, value);
      if (!res.ok) {
        let message = `HTTP ${res.status}`;
        try {
          const body = await res.json();
          if (body?.error) message = body.error;
        } catch {}
        throw new Error(message);
      }
      setSuccess(true);
      onSaved(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save MBID");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 min-w-0 md:min-w-[230px]">
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={mbid}
          onChange={(e) => setMbid(e.target.value)}
          placeholder={placeholder}
          aria-label={`${placeholder} for ${label}`}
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
  );
}

function CoverThumb({
  src,
  alt,
  to,
}: {
  src: string;
  alt: string;
  to: string;
}) {
  if (!src) {
    return (
      <Link
        to={to}
        className="shrink-0 flex items-center justify-center bg-(--color-bg-tertiary) color-fg-secondary rounded-(--border-radius) border"
        style={{ width: 48, height: 48 }}
      >
        <Music size={18} />
      </Link>
    );
  }
  return (
    <Link to={to} className="shrink-0">
      <Image src={src} size={48} alt={alt} lazy />
    </Link>
  );
}

function ImageCell({
  type,
  id,
  onSaved,
}: {
  type: "album" | "artist";
  id: number;
  onSaved: (id: number) => void;
}) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [success, setSuccess] = useState(false);

  const apply = async (form: FormData) => {
    setLoading(true);
    setError(undefined);
    setSuccess(false);
    try {
      const res = await replaceImage(type, String(id), form);
      if (!res.ok) {
        let message = `HTTP ${res.status}`;
        try {
          const body = await res.json();
          if (body?.error) message = body.error;
        } catch {}
        throw new Error(message);
      }
      setSuccess(true);
      onSaved(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to set image");
    } finally {
      setLoading(false);
    }
  };

  const setFromUrl = () => {
    if (!url.trim()) {
      setError("Enter an image URL first");
      return;
    }
    const form = new FormData();
    form.set("image_url", url.trim());
    apply(form);
  };

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.set("image", file);
    apply(form);
  };

  return (
    <div className="flex flex-col gap-2 min-w-0 md:min-w-[250px]">
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Image URL"
          aria-label="Image URL"
          className="fg bg rounded-md p-2 flex-1 min-w-0 text-sm"
        />
        <button
          type="button"
          className="large-button px-3! py-2! text-sm"
          onClick={setFromUrl}
          disabled={loading}
        >
          {loading ? "..." : "Set"}
        </button>
      </div>
      <div className="flex items-center gap-3 text-xs">
        <label className="inline-flex items-center gap-1 link-underline color-fg-secondary cursor-pointer">
          Upload image
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onFile}
            disabled={loading}
          />
        </label>
        {success && <span className="success">Saved</span>}
        {error && <span className="error">{error}</span>}
      </div>
    </div>
  );
}

function TrackRow({
  track,
  onSaved,
}: {
  track: Track;
  onSaved: (id: number) => void;
}) {
  const artists = track.artists.map((artist) => artist.name).join(", ");
  return (
    <tr className="block border-b border-(--color-bg-tertiary) py-3 last:border-b-0 md:table-row md:py-0">
      <td className="block align-top md:table-cell md:py-3 md:pr-3">
        <div className="flex items-center gap-3">
          <CoverThumb
            src={track.image.small}
            alt={track.title}
            to={`/track/${track.id}`}
          />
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
      <td className="mt-2 block align-top text-sm color-fg-secondary md:mt-0 md:table-cell md:py-3 md:pr-3 md:text-end md:whitespace-nowrap">
        {track.listen_count} plays
      </td>
      <td className="mt-3 block align-top md:mt-0 md:table-cell md:py-3">
        <MusicBrainzCell
          type="track"
          id={track.id}
          label={track.title}
          placeholder="MusicBrainz recording ID"
          searchQuery={`${artists} ${track.title}`}
          searchType="recording"
          onSaved={onSaved}
        />
      </td>
    </tr>
  );
}

function ReleaseRow({
  album,
  needMbid,
  onSaved,
}: {
  album: Album;
  needMbid: boolean;
  onSaved: (id: number) => void;
}) {
  const artists = album.artists.map((artist) => artist.name).join(", ");
  return (
    <tr className="block border-b border-(--color-bg-tertiary) py-3 last:border-b-0 md:table-row md:py-0">
      <td className="block align-top md:table-cell md:py-3 md:pr-3">
        <div className="flex items-center gap-3">
          <CoverThumb
            src={album.image.small}
            alt={album.title}
            to={`/album/${album.id}`}
          />
          <div className="min-w-0">
            <Link
              to={`/album/${album.id}`}
              className="font-medium hover:text-(--color-fg-secondary) wrap-anywhere"
            >
              {album.title}
            </Link>
            <div className="text-sm color-fg-secondary wrap-anywhere">
              {album.artists.length > 0 ? (
                <ArtistLinks artists={album.artists} />
              ) : (
                "Unknown artist"
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {!album.musicbrainz_id && (
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-(--color-bg-tertiary) color-fg-secondary">
                  No release MBID
                </span>
              )}
              {!album.image.small && (
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-(--color-bg-tertiary) color-fg-secondary">
                  No cover
                </span>
              )}
            </div>
          </div>
        </div>
      </td>
      <td className="mt-2 block align-top text-sm color-fg-secondary md:mt-0 md:table-cell md:py-3 md:pr-3 md:text-end md:whitespace-nowrap">
        {album.listen_count} plays
      </td>
      <td className="mt-3 block align-top md:mt-0 md:table-cell md:py-3">
        {needMbid ? (
          <MusicBrainzCell
            type="album"
            id={album.id}
            label={album.title}
            placeholder="MusicBrainz release ID"
            searchQuery={`${artists} ${album.title}`}
            searchType="release"
            onSaved={onSaved}
          />
        ) : (
          <ImageCell type="album" id={album.id} onSaved={onSaved} />
        )}
      </td>
    </tr>
  );
}

function ArtistRow({
  artist,
  needMbid,
  onSaved,
}: {
  artist: Artist;
  needMbid: boolean;
  onSaved: (id: number) => void;
}) {
  return (
    <tr className="block border-b border-(--color-bg-tertiary) py-3 last:border-b-0 md:table-row md:py-0">
      <td className="block align-top md:table-cell md:py-3 md:pr-3">
        <div className="flex items-center gap-3">
          <CoverThumb
            src={artist.image.small}
            alt={artist.name}
            to={`/artist/${artist.id}`}
          />
          <div className="min-w-0">
            <Link
              to={`/artist/${artist.id}`}
              className="font-medium hover:text-(--color-fg-secondary) wrap-anywhere"
            >
              {artist.name}
            </Link>
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {!artist.musicbrainz_id && (
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-(--color-bg-tertiary) color-fg-secondary">
                  No artist MBID
                </span>
              )}
              {!artist.image.small && (
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-(--color-bg-tertiary) color-fg-secondary">
                  No image
                </span>
              )}
            </div>
          </div>
        </div>
      </td>
      <td className="mt-2 block align-top text-sm color-fg-secondary md:mt-0 md:table-cell md:py-3 md:pr-3 md:text-end md:whitespace-nowrap">
        {artist.listen_count} plays
      </td>
      <td className="mt-3 block align-top md:mt-0 md:table-cell md:py-3">
        {needMbid ? (
          <MusicBrainzCell
            type="artist"
            id={artist.id}
            label={artist.name}
            placeholder="MusicBrainz artist ID"
            searchQuery={artist.name}
            searchType="artist"
            onSaved={onSaved}
          />
        ) : (
          <ImageCell type="artist" id={artist.id} onSaved={onSaved} />
        )}
      </td>
    </tr>
  );
}

export default function MissingMetadata() {
  const [category, setCategory] = useState<Category>("tracks-missing-mbid");
  const [items, setItems] = useState<Array<Track | Album | Artist>>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();

  const config = CATEGORIES.find((c) => c.key === category)!;

  const load = async (cat: Category, nextPage: number) => {
    setLoading(true);
    setError(undefined);
    try {
      const data = await getMissingMetadata<Track | Album | Artist>(
        cat,
        50,
        nextPage,
      );
      setItems(data.items ?? []);
      setTotal(data.total_record_count ?? 0);
      setHasNext(Boolean(data.has_next_page));
      setPage(nextPage);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load items");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(category, 1);
  }, [category]);

  const removeItem = (id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    setTotal((prev) => Math.max(0, prev - 1));
  };

  const isTrack = category === "tracks-missing-mbid";
  const isRelease = category.startsWith("releases-");
  const needMbid = category.endsWith("-missing-mbid");

  return (
    <div className="card p-4 sm:p-8 w-full min-w-0 max-w-[1100px]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
        <div>
          <h5 className="text-2xl font-semibold">Missing metadata</h5>
          <p className="text-sm color-fg-secondary mt-1">
            {config.description}
          </p>
        </div>
        <span className="text-sm color-fg-secondary whitespace-nowrap">
          {total.toLocaleString()}{" "}
          {total === 1 ? config.noun.replace(/s$/, "") : config.noun}
        </span>
      </div>

      <div className="flex flex-wrap gap-2 mb-5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            type="button"
            className={`px-3 py-2 rounded-(--border-radius) border text-sm ${
              cat.key === category
                ? "bg-(--color-bg-tertiary) color-fg"
                : "border-(--color-bg-tertiary) color-fg-secondary hover:bg-(--color-bg-tertiary)"
            }`}
            onClick={() => setCategory(cat.key)}
          >
            {cat.tab}
          </button>
        ))}
      </div>

      {error && <p className="error mb-3">{error}</p>}
      {loading ? (
        <p className="color-fg-secondary">Loading...</p>
      ) : items.length === 0 ? (
        <p className="color-fg-secondary">
          Nothing missing metadata in this tab.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="block w-full border-collapse text-sm sm:text-[15px] md:table">
            <thead className="hidden md:table-header-group">
              <tr className="text-left color-fg-secondary border-b border-(--color-bg-tertiary)">
                <th className="font-normal pb-2 pr-3">
                  {isTrack ? "Track" : isRelease ? "Release" : "Artist"}
                </th>
                <th className="font-normal pb-2 pr-3 text-end">Plays</th>
                <th className="font-normal pb-2">
                  {isTrack
                    ? "MusicBrainz recording ID"
                    : isRelease
                      ? needMbid
                        ? "MusicBrainz release ID"
                        : "Cover image"
                      : needMbid
                        ? "MusicBrainz artist ID"
                        : "Artist image"}
                </th>
              </tr>
            </thead>
            <tbody className="block md:table-row-group">
              {items.map((item) =>
                isTrack ? (
                  <TrackRow
                    key={`track-${item.id}`}
                    track={item as Track}
                    onSaved={removeItem}
                  />
                ) : isRelease ? (
                  <ReleaseRow
                    key={`release-${item.id}`}
                    album={item as Album}
                    needMbid={needMbid}
                    onSaved={removeItem}
                  />
                ) : (
                  <ArtistRow
                    key={`artist-${item.id}`}
                    artist={item as Artist}
                    needMbid={needMbid}
                    onSaved={removeItem}
                  />
                ),
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between mt-5">
        <button
          className="default"
          onClick={() => load(category, page - 1)}
          disabled={page <= 1 || loading}
        >
          Prev
        </button>
        <span className="text-sm color-fg-secondary">Page {page}</span>
        <button
          className="default"
          onClick={() => load(category, page + 1)}
          disabled={!hasNext || loading}
        >
          Next
        </button>
      </div>
    </div>
  );
}
