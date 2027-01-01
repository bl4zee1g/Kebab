package handlers

import (
	"net/http"

	"github.com/gabehf/koito/internal/db"
	"github.com/gabehf/koito/internal/logger"
	"github.com/gabehf/koito/internal/models"
	"github.com/gabehf/koito/internal/utils"
)

// GetUnidentifiedTracksHandler lists tracks missing a MusicBrainz recording ID,
// sorted by listen count descending.
func GetUnidentifiedTracksHandler(store db.TrackStore) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		l := logger.FromContext(ctx)

		limit, page := parseWebPage(r, 50, 500)
		offset := (page - 1) * limit
		tracks, total, err := store.GetUnidentifiedTracks(ctx, limit, offset)
		if err != nil {
			l.Err(err).Msg("GetUnidentifiedTracksHandler: Failed to get unidentified tracks")
			utils.WriteError(w, "failed to get unidentified tracks", http.StatusInternalServerError)
			return
		}

		utils.WriteJSON(w, http.StatusOK, db.PaginatedResponse[*models.Track]{
			Items:        tracks,
			TotalCount:   total,
			ItemsPerPage: int32(limit),
			HasNextPage:  int64(offset+len(tracks)) < total,
			CurrentPage:  int32(page),
		})
	}
}
