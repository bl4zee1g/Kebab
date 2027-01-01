package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	"github.com/gabehf/koito/internal/db"
	"github.com/gabehf/koito/internal/models"
)

// GetUnidentifiedTracks returns the most played tracks that have no MusicBrainz
// recording ID, along with flags describing which other metadata is missing.
func (s *Sqlite) GetUnidentifiedTracks(ctx context.Context, limit, offset int) ([]*models.Track, int64, error) {
	if limit <= 0 {
		limit = defaultItemsPerPage
	}

	var total int64
	if err := s.db.QueryRowContext(ctx, `
		SELECT COUNT(*) FROM (
			SELECT t.id FROM tracks t
			JOIN listens l ON l.track_id = t.id
			WHERE t.musicbrainz_id IS NULL
			GROUP BY t.id
		)`).Scan(&total); err != nil {
		return nil, 0, fmt.Errorf("GetUnidentifiedTracks: %w", err)
	}

	rows, err := s.db.QueryContext(ctx, `
		SELECT t.id, r.musicbrainz_id, r.image,
			EXISTS(
				SELECT 1 FROM artist_tracks at2
				JOIN artists a ON a.id = at2.artist_id
				WHERE at2.track_id = t.id AND a.musicbrainz_id IS NULL
			)
		FROM tracks t
		JOIN releases r ON r.id = t.release_id
		JOIN listens l ON l.track_id = t.id
		WHERE t.musicbrainz_id IS NULL
		GROUP BY t.id
		ORDER BY COUNT(l.listened_at) DESC, t.id ASC
		LIMIT ? OFFSET ?`,
		limit, offset,
	)
	if err != nil {
		return nil, 0, fmt.Errorf("GetUnidentifiedTracks: %w", err)
	}

	type rawTrack struct {
		id            int32
		releaseMbid   sql.NullString
		image         sql.NullString
		missingArtist int
	}
	var raw []rawTrack
	for rows.Next() {
		var r rawTrack
		if err := rows.Scan(&r.id, &r.releaseMbid, &r.image, &r.missingArtist); err != nil {
			rows.Close()
			return nil, 0, fmt.Errorf("GetUnidentifiedTracks: %w", err)
		}
		raw = append(raw, r)
	}
	if err := rows.Close(); err != nil {
		return nil, 0, fmt.Errorf("GetUnidentifiedTracks: %w", err)
	}
	if err := rows.Err(); err != nil {
		return nil, 0, fmt.Errorf("GetUnidentifiedTracks: %w", err)
	}

	tracks := make([]*models.Track, 0, len(raw))
	for _, r := range raw {
		track, err := s.GetTrack(ctx, db.GetTrackOpts{ID: r.id})
		if errors.Is(err, db.ErrNotFound) {
			continue
		}
		if err != nil {
			return nil, 0, fmt.Errorf("GetUnidentifiedTracks: %w", err)
		}
		missing := []string{"recording_mbid"}
		if !r.releaseMbid.Valid || r.releaseMbid.String == "" {
			missing = append(missing, "release_mbid")
		}
		if r.missingArtist != 0 {
			missing = append(missing, "artist_mbid")
		}
		if track.Duration == 0 {
			missing = append(missing, "duration")
		}
		if !r.image.Valid || r.image.String == "" {
			missing = append(missing, "artwork")
		}
		track.Missing = missing
		tracks = append(tracks, track)
	}
	return tracks, total, nil
}
