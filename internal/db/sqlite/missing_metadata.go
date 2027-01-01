package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	"github.com/gabehf/koito/internal/db"
	"github.com/gabehf/koito/internal/models"
)

// GetMissingMetadataTracks returns the most played tracks matching a missing
// metadata category, along with flags describing which other metadata is missing.
func (s *Sqlite) GetMissingMetadataTracks(ctx context.Context, category db.MissingMetadataCategory, limit, offset int) ([]*models.Track, int64, error) {
	if limit <= 0 {
		limit = defaultItemsPerPage
	}
	if category != db.MissingTracksMBID {
		return nil, 0, fmt.Errorf("GetMissingMetadataTracks: unsupported category %q", category)
	}

	var total int64
	if err := s.db.QueryRowContext(ctx, `
		SELECT COUNT(*) FROM (
			SELECT t.id FROM tracks t
			JOIN listens l ON l.track_id = t.id
			WHERE t.musicbrainz_id IS NULL
			GROUP BY t.id
		)`).Scan(&total); err != nil {
		return nil, 0, fmt.Errorf("GetMissingMetadataTracks: %w", err)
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
		return nil, 0, fmt.Errorf("GetMissingMetadataTracks: %w", err)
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
			return nil, 0, fmt.Errorf("GetMissingMetadataTracks: %w", err)
		}
		raw = append(raw, r)
	}
	if err := rows.Close(); err != nil {
		return nil, 0, fmt.Errorf("GetMissingMetadataTracks: %w", err)
	}
	if err := rows.Err(); err != nil {
		return nil, 0, fmt.Errorf("GetMissingMetadataTracks: %w", err)
	}

	tracks := make([]*models.Track, 0, len(raw))
	for _, r := range raw {
		track, err := s.GetTrack(ctx, db.GetTrackOpts{ID: r.id})
		if errors.Is(err, db.ErrNotFound) {
			continue
		}
		if err != nil {
			return nil, 0, fmt.Errorf("GetMissingMetadataTracks: %w", err)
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

// GetMissingMetadataReleases returns the most played releases matching a
// missing metadata category.
func (s *Sqlite) GetMissingMetadataReleases(ctx context.Context, category db.MissingMetadataCategory, limit, offset int) ([]*models.Album, int64, error) {
	if limit <= 0 {
		limit = defaultItemsPerPage
	}

	var where string
	switch category {
	case db.MissingReleasesMBID:
		where = "r.musicbrainz_id IS NULL"
	case db.MissingReleasesCover:
		where = "r.image IS NULL"
	default:
		return nil, 0, fmt.Errorf("GetMissingMetadataReleases: unsupported category %q", category)
	}

	base := `
		FROM releases r
		JOIN releases_with_title rwt ON rwt.id = r.id
		JOIN tracks t ON t.release_id = r.id
		JOIN listens l ON l.track_id = t.id
		WHERE ` + where

	var total int64
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM (SELECT r.id `+base+` GROUP BY r.id)`).Scan(&total); err != nil {
		return nil, 0, fmt.Errorf("GetMissingMetadataReleases: %w", err)
	}

	rows, err := s.db.QueryContext(ctx, `
		SELECT r.id `+base+`
		GROUP BY r.id
		ORDER BY COUNT(l.listened_at) DESC, r.id ASC
		LIMIT ? OFFSET ?`,
		limit, offset,
	)
	if err != nil {
		return nil, 0, fmt.Errorf("GetMissingMetadataReleases: %w", err)
	}
	var ids []int32
	for rows.Next() {
		var id int32
		if err := rows.Scan(&id); err != nil {
			rows.Close()
			return nil, 0, fmt.Errorf("GetMissingMetadataReleases: %w", err)
		}
		ids = append(ids, id)
	}
	if err := rows.Close(); err != nil {
		return nil, 0, fmt.Errorf("GetMissingMetadataReleases: %w", err)
	}
	if err := rows.Err(); err != nil {
		return nil, 0, fmt.Errorf("GetMissingMetadataReleases: %w", err)
	}

	albums := make([]*models.Album, 0, len(ids))
	for _, id := range ids {
		album, err := s.getAlbumByID(ctx, id)
		if errors.Is(err, db.ErrNotFound) {
			continue
		}
		if err != nil {
			return nil, 0, fmt.Errorf("GetMissingMetadataReleases: %w", err)
		}
		albums = append(albums, album)
	}
	return albums, total, nil
}

// GetMissingMetadataArtists returns the most played artists matching a
// missing metadata category.
func (s *Sqlite) GetMissingMetadataArtists(ctx context.Context, category db.MissingMetadataCategory, limit, offset int) ([]*models.Artist, int64, error) {
	if limit <= 0 {
		limit = defaultItemsPerPage
	}

	var where string
	switch category {
	case db.MissingArtistsMBID:
		where = "a.musicbrainz_id IS NULL"
	case db.MissingArtistsImage:
		where = "a.image IS NULL"
	default:
		return nil, 0, fmt.Errorf("GetMissingMetadataArtists: unsupported category %q", category)
	}

	base := `
		FROM artists a
		JOIN artists_with_name awn ON awn.id = a.id
		JOIN artist_tracks at2 ON at2.artist_id = a.id
		JOIN listens l ON l.track_id = at2.track_id
		WHERE ` + where

	var total int64
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM (SELECT a.id `+base+` GROUP BY a.id)`).Scan(&total); err != nil {
		return nil, 0, fmt.Errorf("GetMissingMetadataArtists: %w", err)
	}

	rows, err := s.db.QueryContext(ctx, `
		SELECT a.id `+base+`
		GROUP BY a.id
		ORDER BY COUNT(l.listened_at) DESC, a.id ASC
		LIMIT ? OFFSET ?`,
		limit, offset,
	)
	if err != nil {
		return nil, 0, fmt.Errorf("GetMissingMetadataArtists: %w", err)
	}
	var ids []int32
	for rows.Next() {
		var id int32
		if err := rows.Scan(&id); err != nil {
			rows.Close()
			return nil, 0, fmt.Errorf("GetMissingMetadataArtists: %w", err)
		}
		ids = append(ids, id)
	}
	if err := rows.Close(); err != nil {
		return nil, 0, fmt.Errorf("GetMissingMetadataArtists: %w", err)
	}
	if err := rows.Err(); err != nil {
		return nil, 0, fmt.Errorf("GetMissingMetadataArtists: %w", err)
	}

	artists := make([]*models.Artist, 0, len(ids))
	for _, id := range ids {
		artist, err := s.GetArtist(ctx, db.GetArtistOpts{ID: id})
		if errors.Is(err, db.ErrNotFound) {
			continue
		}
		if err != nil {
			return nil, 0, fmt.Errorf("GetMissingMetadataArtists: %w", err)
		}
		artists = append(artists, artist)
	}
	return artists, total, nil
}
