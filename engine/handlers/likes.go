package handlers

import (
	"net/http"
	"strconv"

	"github.com/gabehf/koito/engine/middleware"
	"github.com/gabehf/koito/internal/db"
	"github.com/gabehf/koito/internal/live"
	"github.com/gabehf/koito/internal/logger"
	"github.com/gabehf/koito/internal/models"
	"github.com/gabehf/koito/internal/utils"
)

func parseWebPage(r *http.Request, defaultLimit, maxLimit int) (limit, page int) {
	limit = defaultLimit
	page = 1
	if n, err := strconv.Atoi(r.URL.Query().Get("limit")); err == nil && n > 0 {
		limit = min(n, maxLimit)
	}
	if n, err := strconv.Atoi(r.URL.Query().Get("page")); err == nil && n > 1 {
		page = n
	}
	return limit, page
}

// GetLikedTracksHandler returns the user's liked tracks, most recently liked first.
// When the login gate is disabled there is no user in context, so the single
// admin user is used for public reads.
func GetLikedTracksHandler(store db.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		l := logger.FromContext(ctx)

		u := middleware.GetUserFromContext(ctx)
		if u == nil {
			var err error
			u, err = store.GetAdminUser(ctx)
			if err != nil {
				l.Err(err).Msg("GetLikedTracksHandler: Failed to get admin user")
				utils.WriteError(w, "failed to get liked tracks", http.StatusInternalServerError)
				return
			}
			if u == nil {
				utils.WriteError(w, "unauthorized", http.StatusUnauthorized)
				return
			}
		}

		limit, page := parseWebPage(r, 100, 1000)
		offset := (page - 1) * limit
		tracks, total, err := store.GetLikedTracks(ctx, u.ID, limit, offset)
		if err != nil {
			l.Err(err).Msg("GetLikedTracksHandler: Failed to get liked tracks")
			utils.WriteError(w, "failed to get liked tracks", http.StatusInternalServerError)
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

// SetTrackLikeHandler sets or clears the current user's like on a track.
func SetTrackLikeHandler(store db.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		l := logger.FromContext(ctx)

		u := middleware.GetUserFromContext(ctx)
		if u == nil {
			utils.WriteError(w, "unauthorized", http.StatusUnauthorized)
			return
		}

		trackID, err := utils.ParseIDParam(r, "id")
		if err != nil {
			utils.WriteError(w, "invalid track id", http.StatusBadRequest)
			return
		}

		body, err := utils.DecodeBody[struct {
			Liked *bool `json:"liked"`
		}](r)
		if err != nil || body.Liked == nil {
			utils.WriteError(w, "liked must be provided", http.StatusBadRequest)
			return
		}

		if _, err := store.GetTrack(ctx, db.GetTrackOpts{ID: trackID}); err != nil {
			utils.WriteError(w, "track with specified id could not be found", http.StatusNotFound)
			return
		}

		score := 0
		if *body.Liked {
			score = 1
		}
		if err := store.SaveTrackFeedback(ctx, db.SaveTrackFeedbackOpts{
			UserID:  u.ID,
			TrackID: trackID,
			Score:   score,
		}); err != nil {
			l.Err(err).Msg("SetTrackLikeHandler: Failed to save feedback")
			utils.WriteError(w, "failed to save like", http.StatusInternalServerError)
			return
		}
		live.PublishLike(u.ID, trackID, *body.Liked)

		utils.WriteJSON(w, http.StatusOK, map[string]bool{"liked": *body.Liked})
	}
}
