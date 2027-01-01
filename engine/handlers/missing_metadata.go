package handlers

import (
	"net/http"

	"github.com/gabehf/koito/internal/db"
	"github.com/gabehf/koito/internal/logger"
	"github.com/gabehf/koito/internal/utils"
)

type missingMetadataResponse struct {
	Items        any   `json:"items"`
	TotalCount   int64 `json:"total_record_count"`
	ItemsPerPage int32 `json:"items_per_page"`
	HasNextPage  bool  `json:"has_next_page"`
	CurrentPage  int32 `json:"current_page"`
}

// GetMissingMetadataHandler lists items missing metadata, sorted by listen count.
func GetMissingMetadataHandler(store db.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		l := logger.FromContext(ctx)

		rawCategory := r.URL.Query().Get("category")
		category := db.MissingMetadataCategory(rawCategory)
		if rawCategory == "" {
			category = db.DefaultMissingCategory
		}
		if !category.Valid() {
			utils.WriteError(w, "invalid category", http.StatusBadRequest)
			return
		}

		limit, page := parseWebPage(r, 50, 500)
		offset := (page - 1) * limit

		var (
			items any
			total int64
			err   error
		)
		switch category {
		case db.MissingTracksMBID:
			items, total, err = store.GetMissingMetadataTracks(ctx, category, limit, offset)
		case db.MissingReleasesMBID, db.MissingReleasesCover:
			items, total, err = store.GetMissingMetadataReleases(ctx, category, limit, offset)
		case db.MissingArtistsMBID, db.MissingArtistsImage:
			items, total, err = store.GetMissingMetadataArtists(ctx, category, limit, offset)
		}
		if err != nil {
			l.Err(err).Str("category", string(category)).Msg("GetMissingMetadataHandler: Failed to get missing metadata items")
			utils.WriteError(w, "failed to get missing metadata", http.StatusInternalServerError)
			return
		}

		utils.WriteJSON(w, http.StatusOK, missingMetadataResponse{
			Items:        items,
			TotalCount:   total,
			ItemsPerPage: int32(limit),
			HasNextPage:  int64(offset+limit) < total,
			CurrentPage:  int32(page),
		})
	}
}
