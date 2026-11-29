package postgres

import (
	"context"
	"database/sql"

	"lembah-kopi/core-system/internal/domain"
)

type landmarkRepository struct {
	db *sql.DB
}

func NewLandmarkRepository(db *sql.DB) domain.LandmarkRepository {
	return &landmarkRepository{db: db}
}

const landmarkColumns = `id_patokan, nama, kategori, latitude, longitude, keterangan, created_at, updated_at`

func scanLandmark(row rowScanner) (domain.Landmark, error) {
	var landmark domain.Landmark
	err := row.Scan(
		&landmark.ID, &landmark.Name, &landmark.Category, &landmark.Latitude, &landmark.Longitude,
		&landmark.Description, &landmark.CreatedAt, &landmark.UpdatedAt,
	)
	return landmark, err
}

// List mengurutkan pin utama lebih dulu, lalu menurut nama.
func (r *landmarkRepository) List(ctx context.Context) ([]domain.Landmark, error) {
	rows, err := r.db.QueryContext(ctx, `
		SELECT `+landmarkColumns+` FROM titik_patokan
		ORDER BY (kategori = 'UTAMA') DESC, nama, id_patokan`)
	if err != nil {
		return nil, translateDatabaseError(err)
	}
	defer rows.Close()
	items := make([]domain.Landmark, 0)
	for rows.Next() {
		landmark, err := scanLandmark(rows)
		if err != nil {
			return nil, translateDatabaseError(err)
		}
		items = append(items, landmark)
	}
	return items, translateDatabaseError(rows.Err())
}

func (r *landmarkRepository) Get(ctx context.Context, id string) (*domain.Landmark, error) {
	landmark, err := scanLandmark(r.db.QueryRowContext(ctx,
		`SELECT `+landmarkColumns+` FROM titik_patokan WHERE id_patokan = $1`, id))
	if err != nil {
		return nil, translateDatabaseError(err)
	}
	return &landmark, nil
}

func (r *landmarkRepository) Create(ctx context.Context, landmark *domain.Landmark) error {
	err := r.db.QueryRowContext(ctx, `
		INSERT INTO titik_patokan (id_patokan, nama, kategori, latitude, longitude, keterangan)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING created_at, updated_at`,
		landmark.ID, landmark.Name, landmark.Category, landmark.Latitude, landmark.Longitude, landmark.Description,
	).Scan(&landmark.CreatedAt, &landmark.UpdatedAt)
	return translateDatabaseError(err)
}

func (r *landmarkRepository) Update(ctx context.Context, landmark *domain.Landmark) error {
	result, err := r.db.ExecContext(ctx, `
		UPDATE titik_patokan
		SET nama = $1, kategori = $2, latitude = $3, longitude = $4, keterangan = $5, updated_at = CURRENT_TIMESTAMP
		WHERE id_patokan = $6`,
		landmark.Name, landmark.Category, landmark.Latitude, landmark.Longitude, landmark.Description, landmark.ID)
	if err != nil {
		return translateDatabaseError(err)
	}
	return ensureOneRow(result)
}

func (r *landmarkRepository) Delete(ctx context.Context, id string) error {
	result, err := r.db.ExecContext(ctx, `DELETE FROM titik_patokan WHERE id_patokan = $1`, id)
	if err != nil {
		return translateDatabaseError(err)
	}
	return ensureOneRow(result)
}
