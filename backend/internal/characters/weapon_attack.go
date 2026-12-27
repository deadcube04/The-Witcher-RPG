package characters

import (
	"RPG-manager/backend/internal/apperr"
	"context"
	"fmt"

	"gorm.io/gorm"
)

// The inventory row is locked by the caller. Reuse an independent attack if
// the player prepared the weapon before adding it to their inventory.
func ensureWeaponAttack(ctx context.Context, tx *gorm.DB, characterID, entryID, itemID string) error {
	db := tx.WithContext(ctx)
	if err := db.Exec(`INSERT INTO ordem.attack_definition
 (rpg_system_id,owner_user_id,source_item_id,skill_id,name,description,damage_expression,damage_type,critical_threshold,critical_multiplier,range_text,special)
 SELECT i.rpg_system_id,i.owner_user_id,i.id,s.id,i.name,coalesce(i.description,''),w.damage,coalesce(w.damage_type,''),
 coalesce(substring(w.critical from '^[0-9]+')::int,20),coalesce(substring(w.critical from 'x([0-9]+)$')::int,2),coalesce(w.range_text,''),''
 FROM core.item_definition i JOIN ordem.weapon w ON w.item_id=i.id
 JOIN core.skill_definition s ON s.rpg_system_id=i.rpg_system_id AND s.slug=CASE WHEN w.weapon_kind='MELEE' THEN 'luta' ELSE 'pontaria' END
 WHERE i.id=? ON CONFLICT (rpg_system_id,source_item_id) DO NOTHING`, itemID).Error; err != nil {
		return fmt.Errorf("prepare weapon definition: %w", err)
	}
	var definitionID string
	if err := db.Table("ordem.attack_definition").Select("id").Where("source_item_id=?", itemID).Take(&definitionID).Error; err != nil {
		return fmt.Errorf("find weapon attack: %w", err)
	}
	var linked int64
	if err := db.Table("core.character_attack").Where("character_id=? AND source_inventory_entry_id=?", characterID, entryID).Count(&linked).Error; err != nil {
		return err
	}
	if linked > 0 {
		return nil
	}
	result := db.Table("core.character_attack").Where("character_id=? AND definition_id=? AND source_inventory_entry_id IS NULL", characterID, definitionID).Updates(map[string]any{"source_inventory_entry_id": entryID, "updated_at": gorm.Expr("now()")})
	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected > 0 {
		return nil
	}
	result = db.Exec(`INSERT INTO core.character_attack(character_id,definition_id,source_item_id,source_inventory_entry_id,skill_id,name,test_expression,damage_expression,damage_type,critical_threshold,critical_multiplier,range_text,special,rpg_system_id)
 SELECT ?,id,source_item_id,?,skill_id,name,test_expression,damage_expression,damage_type,critical_threshold,critical_multiplier,range_text,special,rpg_system_id
 FROM ordem.attack_definition WHERE id=?`, characterID, entryID, definitionID)
	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected != 1 {
		return apperr.ErrConflict
	}
	return nil
}
