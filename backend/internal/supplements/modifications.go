package supplements

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"strings"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/equipment"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type Modification struct {
	ID               string          `json:"id"`
	Name             string          `json:"name"`
	Slug             string          `json:"-"`
	EffectSummary    string          `json:"effectSummary"`
	CategoryIncrease int             `json:"categoryIncrease"`
	SourcePage       int             `json:"sourcePage"`
	Target           string          `json:"-"`
	AppliesTo        []string        `json:"appliesTo" gorm:"-"`
	Selected         bool            `json:"selected"`
	Applicable       bool            `json:"applicable"`
	Curse            bool            `json:"curse"`
	Element          string          `json:"element"`
	Before           equipment.Stats `json:"before" gorm:"-"`
	After            equipment.Stats `json:"after" gorm:"-"`
}

type equipmentItem struct {
	TypeSlug, WeaponKind, Name string
	Automatic                  bool
	Damage, RangeText          string
	Threshold                  int
}

func (s *Service) Modifications(ctx context.Context, characterID, entryID, supplementID string, enabled bool) ([]Modification, error) {
	sources := []string{}
	if enabled && supplementID != "" {
		sources = append(sources, supplementID)
	}
	return s.ModificationsForSources(ctx, characterID, entryID, sources)
}
func (s *Service) ModificationsForSources(ctx context.Context, characterID, entryID string, sources []string) ([]Modification, error) {
	var item equipmentItem
	err := s.db.WithContext(ctx).Table("core.character_item ci").Select(`t.slug AS type_slug,w.weapon_kind,d.name,w.automatic,
 coalesce(a.damage_expression,w.damage,'') AS damage, coalesce(a.range_text,w.range_text,'') AS range_text,
 coalesce(a.critical_threshold,substring(w.critical from '^[0-9]+')::int,20) AS threshold`).
		Joins("JOIN core.character_sheet sh ON sh.character_id=ci.character_id").
		Joins("JOIN core.item_definition d ON d.id=ci.item_id").
		Joins("LEFT JOIN core.item_type t ON t.id=d.item_type_id").
		Joins("LEFT JOIN ordem.weapon w ON w.item_id=d.id").
		Joins("LEFT JOIN ordem.attack_definition a ON a.source_item_id=d.id").
		Where("ci.id=? AND ci.character_id=? AND sh.owner_user_id=?", entryID, characterID, s.userID).Take(&item).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, apperr.ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("load equipment: %w", err)
	}
	var rows []Modification
	err = s.db.WithContext(ctx).Raw(`SELECT m.id,m.slug,m.name,m.effect_summary,m.category_increase,m.supplement_page_start AS source_page,
 m.applies_to AS target,false AS curse,'' AS element,x.id IS NOT NULL AS selected
 FROM ordem.item_modification m LEFT JOIN ordem.character_item_effect x ON x.id=m.id AND x.inventory_entry_id=?
 WHERE m.supplement_id IS NULL OR m.supplement_id IN ? OR x.id IS NOT NULL
 UNION ALL
 SELECT c.id,c.slug,c.name,c.effect_summary,1,0,c.applies_to,true,coalesce(e.name,''),x.id IS NOT NULL
 FROM ordem.curse_definition c LEFT JOIN ordem.element e ON e.id=c.element_id
 LEFT JOIN ordem.character_item_effect x ON x.id=c.id AND x.inventory_entry_id=?
 ORDER BY curse,name`, entryID, sources, entryID).Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("load modifications: %w", err)
	}
	hidden, err := s.HiddenTargetsForSources(ctx, sources, []string{"modification"})
	if err != nil {
		return nil, err
	}
	return item.options(rows, hidden), nil
}

func (item equipmentItem) options(rows []Modification, hidden map[string]bool) []Modification {
	active := equipment.Effects{}
	elements := map[string]bool{}
	curses := 0
	for _, r := range rows {
		if !r.Selected {
			continue
		}
		active[r.Slug] = true
		if r.Curse {
			elements[r.Element] = true
			curses++
		}
	}
	base := equipment.Stats{Damage: item.Damage, Threshold: item.Threshold, RangeText: item.RangeText}
	before := active.Apply(base)
	out := []Modification{}
	for _, r := range rows {
		if !r.Selected && (hidden[r.ID] || !item.accepts(r, active) || opposed(r.Element, elements)) {
			continue
		}
		if r.Curse && (curses == 0 || (r.Selected && curses == 1)) {
			r.CategoryIncrease = 2
		}
		r.Applicable = true
		r.AppliesTo = []string{r.Target}
		next := maps.Clone(active)
		next[r.Slug] = !r.Selected
		r.Before = before
		r.After = next.Apply(base)
		out = append(out, r)
	}
	return out
}

func opposed(element string, chosen map[string]bool) bool {
	switch element {
	case "Sangue", "Energia":
		return chosen["Morte"] || chosen["Conhecimento"]
	case "Morte", "Conhecimento":
		return chosen["Sangue"] || chosen["Energia"]
	}
	return false
}

func (item equipmentItem) accepts(r Modification, active equipment.Effects) bool {
	name := strings.ToLower(item.Name)
	automatic := item.Automatic || active["ferrolho-automatico"]
	switch r.Slug {
	case "carregador-rapido-sah":
		return item.WeaponKind == "FIREARM" || (item.WeaponKind == "PROJECTILE" && (name == "besta" || name == "balestra"))
	case "bateria-potente-sah":
		return name == "celular" || name == "notebook" || name == "taser" || strings.HasPrefix(name, "lanterna")
	case "lente-de-revelacao-sah":
		return name == "câmera de aura paranormal"
	}
	switch r.Target {
	case "WEAPON":
		return item.WeaponKind != "" && (r.Slug != "arma-empuxo" || item.WeaponKind == "MELEE")
	case "FIREARM":
		return item.WeaponKind == "FIREARM" && (r.Slug != "compensador" || automatic) && (r.Slug != "ferrolho-automatico" || !automatic)
	case "MELEE_PROJECTILE":
		return item.WeaponKind == "MELEE" || item.WeaponKind == "PROJECTILE" || item.WeaponKind == "THROWN"
	case "ACCESSORY":
		return item.TypeSlug == "acessorio"
	case "AMMUNITION":
		return item.TypeSlug == "municao" && (name == "balas curtas" || name == "balas longas")
	case "PROTECTION":
		if item.TypeSlug != "protecao" {
			return false
		}
		switch r.Slug {
		case "antibombas", "blindada":
			return name == "proteção pesada"
		case "discreta-protecao":
			return name == "proteção leve" && !active["reforcada"]
		case "reforcada":
			return !active["discreta-protecao"]
		}
		return true
	}
	return false
}
func (s *Service) SetModification(ctx context.Context, characterID, entryID, supplementID string, enabled bool, modificationID string, selected bool) error {
	sources := []string{}
	if enabled && supplementID != "" {
		sources = append(sources, supplementID)
	}
	return s.SetModificationForSources(ctx, characterID, entryID, sources, modificationID, selected)
}
func (s *Service) SetModificationForSources(ctx context.Context, characterID, entryID string, sources []string, modificationID string, selected bool) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var locked struct{ ID string }
		err := tx.Table("core.character_item").Select("id").Clauses(clause.Locking{Strength: "UPDATE"}).Where("id=? AND character_id=?", entryID, characterID).Take(&locked).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return apperr.ErrNotFound
		}
		if err != nil {
			return fmt.Errorf("lock equipment: %w", err)
		}
		opts, err := NewService(tx, s.userID).ModificationsForSources(ctx, characterID, entryID, sources)
		if err != nil {
			return err
		}
		for _, r := range opts {
			if r.ID != modificationID {
				continue
			}
			if r.Selected == selected {
				return nil
			}
			if r.Slug == "ferrolho-automatico" && !selected {
				for _, other := range opts {
					if other.Selected && other.Slug == "compensador" {
						return apperr.ErrConflict
					}
				}
			}
			return saveEffect(ctx, tx, entryID, r)
		}
		return apperr.ErrCampaignRestriction
	})
}

func saveEffect(ctx context.Context, tx *gorm.DB, entryID string, r Modification) error {
	db := tx.WithContext(ctx)
	query := "INSERT INTO ordem.character_item_modification(inventory_entry_id,modification_id) VALUES (?,?)"
	if r.Curse {
		query = "INSERT INTO ordem.character_item_curse(inventory_entry_id,curse_id) VALUES (?,?)"
	}
	if r.Selected {
		query = "DELETE FROM ordem.character_item_modification WHERE inventory_entry_id=? AND modification_id=?"
		if r.Curse {
			query = "DELETE FROM ordem.character_item_curse WHERE inventory_entry_id=? AND curse_id=?"
		}
	}
	result := db.Exec(query, entryID, r.ID)
	if result.Error != nil {
		return fmt.Errorf("save effect: %w", result.Error)
	}
	if result.RowsAffected != 1 {
		return apperr.ErrConflict
	}
	if r.Before == r.After {
		return nil
	}
	return db.Table("core.character_attack").Where("source_inventory_entry_id=?", entryID).Updates(map[string]any{
		"damage_expression": r.After.Damage, "attack_bonus": r.After.Bonus, "critical_threshold": r.After.Threshold, "range_text": r.After.RangeText, "updated_at": gorm.Expr("now()"),
	}).Error
}
