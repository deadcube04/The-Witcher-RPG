package characters

import (
	"RPG-manager/backend/internal/domain"
	"context"
	"fmt"
)

type DefenseBonus struct {
	Name  string `json:"name"`
	Value int    `json:"value"`
}

type Defense struct {
	Total     int            `json:"total"`
	Equipment []DefenseBonus `json:"equipment"`
	Abilities []DefenseBonus `json:"abilities"`
}

type defenseItem struct {
	ID, Name, Slug string
	Base           int
	Effect         string
}

type defensePower struct{ Slug, Name string }

func (s *InventoryEntries) Defense(ctx context.Context, id string) (Defense, error) {
	c, err := s.repo.Character(ctx, id)
	if err != nil {
		return Defense{}, err
	}
	items, err := s.repo.defenseItems(ctx, id)
	if err != nil {
		return Defense{}, err
	}
	powers, err := s.repo.defensePowers(ctx, id)
	if err != nil {
		return Defense{}, err
	}
	return calculateDefense(c.SystemData, items, powers), nil
}

func (s *Repository) defenseItems(ctx context.Context, id string) ([]defenseItem, error) {
	var items []defenseItem
	err := s.DB.WithContext(ctx).Table("core.character_item ci").
		Select("ci.id,d.name,d.slug,coalesce(p.defense_bonus,0) AS base,coalesce(e.slug,'') AS effect").
		Joins("JOIN core.item_definition d ON d.id=ci.item_id").
		Joins("LEFT JOIN ordem.protection p ON p.item_id=d.id").
		Joins("LEFT JOIN ordem.character_item_effect e ON e.inventory_entry_id=ci.id").
		Where("ci.character_id=? AND ci.equipped AND (p.item_id IS NOT NULL OR e.id IS NOT NULL)", id).
		Order("ci.id,e.slug").Scan(&items).Error
	if err != nil {
		return nil, fmt.Errorf("load equipped defense: %w", err)
	}
	return items, nil
}

func (s *Repository) defensePowers(ctx context.Context, id string) ([]defensePower, error) {
	var powers []defensePower
	err := s.DB.WithContext(ctx).Raw(`SELECT a.name,a.slug FROM core.ability_definition a
 WHERE a.owner_user_id IS NULL AND a.id IN (
 SELECT ability_id FROM core.character_ability WHERE character_id=?
 UNION SELECT oa.ability_id FROM core.character_origin co JOIN core.origin_ability oa ON oa.origin_id=co.origin_id WHERE co.character_id=?
 ) ORDER BY a.slug`, id, id).Scan(&powers).Error
	if err != nil {
		return nil, fmt.Errorf("load defense abilities: %w", err)
	}
	return powers, nil
}

func calculateDefense(data domain.OrdemData, items []defenseItem, powers []defensePower) Defense {
	d := Defense{Total: 10 + data.Attributes.Agility + data.DefenseAbilities + data.DefenseConditions, Equipment: []DefenseBonus{}, Abilities: []DefenseBonus{}}
	best := strongestArmor(items)
	heavy := false
	seen := map[string]bool{}
	for _, item := range items {
		if item.Base > 0 && item.Slug != "escudo" && item.ID != best {
			continue
		}
		if item.Slug == "protecao-pesada" {
			heavy = true
		}
		if item.Base > 0 && !seen[item.ID] {
			d.Equipment = append(d.Equipment, DefenseBonus{item.Name, item.Base})
			seen[item.ID] = true
		}
		bonus := effectDefense(item.Effect)
		if bonus.Value == 0 || seen[item.Effect] {
			continue
		}
		if item.Effect != "reforcada" {
			seen[item.Effect] = true
		}
		bonus.Name = item.Name + " · " + bonus.Name
		d.Equipment = append(d.Equipment, bonus)
	}
	for _, power := range powers {
		value := 0
		switch power.Slug {
		case "patrulha", "reflexos-defensivos", "poder-paranormal-precognicao":
			value = 2
		case "tanque-de-guerra":
			if heavy {
				value = 2
			}
		case "inquebravel":
			if data.Resources.Health.Maximum > 0 && data.Resources.Health.Current*2 <= data.Resources.Health.Maximum {
				value = 5
			}
		}
		if value != 0 {
			d.Abilities = append(d.Abilities, DefenseBonus{power.Name, value})
		}
	}
	for _, bonus := range d.Equipment {
		d.Total += bonus.Value
	}
	for _, bonus := range d.Abilities {
		d.Total += bonus.Value
	}
	return d
}

// A shield stacks with body armor. Compare the complete bonuses of worn
// armors, counting each base once even when the item has several effects.
func strongestArmor(items []defenseItem) string {
	scores := make(map[string]int)
	best := ""
	for _, item := range items {
		if item.Base <= 0 || item.Slug == "escudo" {
			continue
		}
		if _, ok := scores[item.ID]; !ok {
			scores[item.ID] = item.Base
		}
		scores[item.ID] += effectDefense(item.Effect).Value
		if scores[item.ID] > scores[best] || (scores[item.ID] == scores[best] && item.Slug == "protecao-pesada") {
			best = item.ID
		}
	}
	return best
}

func effectDefense(slug string) DefenseBonus {
	switch slug {
	case "reforcada":
		return DefenseBonus{"Reforçada", 2}
	case "arma-repulsora":
		return DefenseBonus{"Repulsora", 2}
	case "protecao-letargica":
		return DefenseBonus{"Letárgica", 2}
	case "protecao-cinetica":
		return DefenseBonus{"Cinética", 2}
	case "acessorio-defesa":
		return DefenseBonus{"Defesa", 5}
	case "acessorio-destreza":
		return DefenseBonus{"Destreza (Agilidade)", 1}
	}
	return DefenseBonus{}
}
