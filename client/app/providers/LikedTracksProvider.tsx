import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { PaginatedResponse, Track } from "api/api";
import { useAppContext } from "./AppProvider";

interface LikedTracksContextType {
  likedTracks: Track[];
  likedIds: Set<number>;
  loading: boolean;
  refresh: () => Promise<void>;
  isLiked: (trackId: number) => boolean;
  toggleLike: (trackId: number) => Promise<void>;
}

const LikedTracksContext = createContext<LikedTracksContextType | undefined>(
  undefined,
);

export const useLikedTracks = () => {
  const context = useContext(LikedTracksContext);
  if (context === undefined) {
    throw new Error("useLikedTracks must be used within a LikedTracksProvider");
  }
  return context;
};

export const LikedTracksProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const { user } = useAppContext();
  const [likedTracks, setLikedTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try {
      const res = await fetch("/apis/web/v1/liked/tracks?limit=1000");
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as PaginatedResponse<Track>;
      setLikedTracks(data.items ?? []);
    } catch (err) {
      console.error("Failed to load liked tracks:", err);
      setLikedTracks([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, [user?.id]);

  const likedIds = useMemo(
    () => new Set(likedTracks.map((track) => track.id)),
    [likedTracks],
  );

  const toggleLike = async (trackId: number) => {
    if (!user) return;
    const nextLiked = !likedIds.has(trackId);
    const res = await fetch(`/apis/web/v1/track/${trackId}/like`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ liked: nextLiked }),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    await refresh();
  };

  const value: LikedTracksContextType = {
    likedTracks,
    likedIds,
    loading,
    refresh,
    isLiked: (trackId: number) => likedIds.has(trackId),
    toggleLike,
  };

  return (
    <LikedTracksContext.Provider value={value}>
      {children}
    </LikedTracksContext.Provider>
  );
};
