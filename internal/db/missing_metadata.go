package db

type MissingMetadataCategory string

const (
	MissingTracksMBID      MissingMetadataCategory = "tracks-missing-mbid"
	MissingReleasesMBID    MissingMetadataCategory = "releases-missing-mbid"
	MissingReleasesCover   MissingMetadataCategory = "releases-missing-cover"
	MissingArtistsMBID     MissingMetadataCategory = "artists-missing-mbid"
	MissingArtistsImage    MissingMetadataCategory = "artists-missing-image"
	DefaultMissingCategory MissingMetadataCategory = MissingTracksMBID
)

func (c MissingMetadataCategory) Valid() bool {
	switch c {
	case MissingTracksMBID,
		MissingReleasesMBID,
		MissingReleasesCover,
		MissingArtistsMBID,
		MissingArtistsImage:
		return true
	default:
		return false
	}
}
