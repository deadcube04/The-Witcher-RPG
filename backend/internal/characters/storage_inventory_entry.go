package characters

import (
	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/equipment"
	"context"
	"errors"
	"fmt"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type InventoryEntry struct {
	ID           string    `json:"id"`
	CharacterID  string    `json:"characterId"`
	DefinitionID string    `json:"definitionId"`
	Quantity     int       `json:"quantity"`
	Equipped     bool      `json:"equipped"`
	Notes        string    `json:"notes"`
	CreatedAt    time.Time `json:"createdAt"`
	UpdatedAt    time.Time `json:"updatedAt"`
}
type InventoryItem struct {
	Entry             InventoryEntry      `json:"entry"`
	Definition        InventoryDefinition `json:"definition"`
	EffectiveCategory *int                `json:"effectiveCategory"`
	LinkedAttackCount int                 `json:"linkedAttackCount"`
}

func (s *Repository) InventoryEntries(ctx context.Context, characterID string) ([]InventoryItem, error) {
	c, err := s.Character(ctx, characterID)
	if err != nil {
		return nil, err
	}
	var rows []struct {
		ID                string
		CharacterID       string
		DefinitionID      string
		Quantity          int
		Equipped          bool
		Notes             *string
		CreatedAt         time.Time
		UpdatedAt         time.Time
		LinkedAttackCount int
	}
	err = s.DB.WithContext(ctx).Table("core.character_item AS ci").Select(`ci.id,ci.character_id,ci.item_id AS definition_id,ci.quantity,ci.equipped,ci.notes,ci.created_at,ci.updated_at,
		(SELECT count(*) FROM core.character_attack ca WHERE ca.source_inventory_entry_id=ci.id)::int AS linked_attack_count`).Where("ci.character_id=?", characterID).Order("ci.created_at,ci.id").Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("list inventory: %w", err)
	}
	defs, err := s.InventoryCatalog(ctx, c.SystemID, "", "")
	if err != nil {
		return nil, err
	}
	byID := make(map[string]InventoryDefinition, len(defs))
	for _, d := range defs {
		byID[d.ID] = d
	}
	applied, err := equipment.Load(ctx, s.DB, characterID)
	if err != nil {
		return nil, err
	}
	out := make([]InventoryItem, 0, len(rows))
	for _, r := range rows {
		d, ok := byID[r.DefinitionID]
		if !ok {
			continue
		}
		var effectiveCategory *int
		if d.Category != nil {
			value := *d.Category + applied[r.ID].Increase
			effectiveCategory = &value
		}
		out = append(out, InventoryItem{Entry: InventoryEntry{ID: r.ID, CharacterID: r.CharacterID, DefinitionID: r.DefinitionID, Quantity: r.Quantity, Equipped: r.Equipped, Notes: deref(r.Notes), CreatedAt: utcTime(r.CreatedAt), UpdatedAt: utcTime(r.UpdatedAt)}, Definition: d, EffectiveCategory: effectiveCategory, LinkedAttackCount: r.LinkedAttackCount})
	}
	return out, nil
}

func (s *Repository) InventoryEntry(ctx context.Context, characterID, entryID string) (InventoryEntry, error) {
	if _, err := s.Character(ctx, characterID); err != nil {
		return InventoryEntry{}, err
	}
	var row struct {
		ID           string
		CharacterID  string
		DefinitionID string
		Quantity     int
		Equipped     bool
		Notes        *string
		CreatedAt    time.Time
		UpdatedAt    time.Time
	}
	err := s.DB.WithContext(ctx).Table("core.character_item").Select("id,character_id,item_id AS definition_id,quantity,equipped,notes,created_at,updated_at").Where("id=? AND character_id=?", entryID, characterID).Take(&row).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return InventoryEntry{}, apperr.ErrNotFound
	}
	if err != nil {
		return InventoryEntry{}, err
	}
	return InventoryEntry{ID: row.ID, CharacterID: row.CharacterID, DefinitionID: row.DefinitionID, Quantity: row.Quantity, Equipped: row.Equipped, Notes: deref(row.Notes), CreatedAt: utcTime(row.CreatedAt), UpdatedAt: utcTime(row.UpdatedAt)}, nil
}
func (s *Repository) AddInventory(ctx context.Context, characterID, definitionID string, quantity int) (InventoryEntry, error) {
	return s.addInventory(ctx, characterID, definitionID, quantity, true)
}

// ImportInventory preserves the source sheet's attack list. The importer
// remaps linked attack entries separately after resolving inventory IDs.
func (s *Repository) ImportInventory(ctx context.Context, characterID, definitionID string, quantity int) (InventoryEntry, error) {
	return s.addInventory(ctx, characterID, definitionID, quantity, false)
}

func (s *Repository) addInventory(ctx context.Context, characterID, definitionID string, quantity int, prepareAttack bool) (InventoryEntry, error) {
	c, err := s.Character(ctx, characterID)
	if err != nil {
		return InventoryEntry{}, err
	}
	d, err := s.homebrewItem(ctx, definitionID)
	if err != nil {
		return InventoryEntry{}, err
	}
	if d.SystemID != c.SystemID {
		return InventoryEntry{}, apperr.ErrNotFound
	}
	if err := s.SupplementDefinitionAllowed(ctx, c, "core.item_definition", definitionID, "items"); err != nil {
		return InventoryEntry{}, err
	}
	var id string
	err = s.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var existing struct {
			ID       string
			Quantity int
		}
		err := tx.Table("core.character_item").Select("id,quantity").Clauses(clause.Locking{Strength: "UPDATE"}).Where("character_id=? AND item_id=?", characterID, definitionID).Take(&existing).Error
		if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		if existing.ID != "" {
			if existing.Quantity+quantity > 999 {
				return apperr.ErrConflict
			}
			id = existing.ID
			if err := tx.Table("core.character_item").Where("id=?", id).Updates(map[string]any{"quantity": existing.Quantity + quantity, "updated_at": time.Now()}).Error; err != nil {
				return err
			}
		} else if err := tx.Raw(`INSERT INTO core.character_item(character_id,item_id,quantity,rpg_system_id) VALUES (?,?,?,?) RETURNING id`, characterID, definitionID, quantity, c.SystemID).Scan(&id).Error; err != nil {
			return err
		}
		if prepareAttack && d.Kind == "weapon" {
			return ensureWeaponAttack(ctx, tx, characterID, id, definitionID)
		}
		return nil
	})
	if err != nil {
		return InventoryEntry{}, fmt.Errorf("add inventory: %w", err)
	}
	return s.InventoryEntry(ctx, characterID, id)
}
func (s *Repository) UpdateInventoryEntry(ctx context.Context, characterID, entryID string, fields map[string]any) (InventoryEntry, error) {
	c, err := s.Character(ctx, characterID)
	if err != nil {
		return InventoryEntry{}, err
	}
	if id, ok := fields["item_id"]; ok {
		d, err := s.homebrewItem(ctx, id.(string))
		if err != nil {
			return InventoryEntry{}, err
		}
		if d.SystemID != c.SystemID {
			return InventoryEntry{}, apperr.ErrNotFound
		}
		if err := s.SupplementDefinitionAllowed(ctx, c, "core.item_definition", id.(string), "items"); err != nil {
			return InventoryEntry{}, err
		}
	}
	fields["updated_at"] = time.Now()
	result := s.DB.WithContext(ctx).Table("core.character_item").Where("id=? AND character_id=?", entryID, characterID).Updates(fields)
	if result.Error != nil {
		return InventoryEntry{}, fmt.Errorf("update inventory: %w", result.Error)
	}
	if result.RowsAffected == 0 {
		return InventoryEntry{}, apperr.ErrNotFound
	}
	return s.InventoryEntry(ctx, characterID, entryID)
}
func (s *Repository) DeleteInventoryEntry(ctx context.Context, characterID, entryID, policy string) error {
	if _, err := s.Character(ctx, characterID); err != nil {
		return err
	}
	return s.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var count int64
		if err := tx.Table("core.character_item").Where("id=? AND character_id=?", entryID, characterID).Count(&count).Error; err != nil {
			return err
		}
		if count == 0 {
			return apperr.ErrNotFound
		}
		if err := tx.Table("core.character_attack").Where("source_inventory_entry_id=?", entryID).Count(&count).Error; err != nil {
			return err
		}
		if count > 0 {
			switch policy {
			case "detach":
				if err := tx.Table("core.character_attack").Where("source_inventory_entry_id=?", entryID).Update("source_inventory_entry_id", nil).Error; err != nil {
					return err
				}
			case "remove":
				if err := tx.Exec("DELETE FROM core.character_attack WHERE source_inventory_entry_id=?", entryID).Error; err != nil {
					return err
				}
			default:
				return apperr.ErrInUse
			}
		}
		return tx.Exec("DELETE FROM core.character_item WHERE id=? AND character_id=?", entryID, characterID).Error
	})
}
