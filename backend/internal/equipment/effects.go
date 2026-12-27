package equipment

import (
	"context"
	"fmt"
	"regexp"
	"strconv"
	"strings"

	"gorm.io/gorm"
)

type Stats struct {
	Damage    string `json:"damage"`
	Threshold int    `json:"threshold"`
	RangeText string `json:"rangeText"`
	Bonus     int    `json:"bonus"`
}

type Effects map[string]bool

func (e Effects) Apply(base Stats) Stats {
	if e["certeira"] || e["alongada"] {
		base.Bonus += 2
	}
	if e["arma-predadora"] {
		base.Threshold = 21 - 2*(21-base.Threshold)
		base.RangeText = longer(base.RangeText)
	}
	if e["mira-laser"] || e["perigosa"] {
		base.Threshold -= 2
	}
	base.Threshold = max(2, base.Threshold)
	if e["mira-telescopica"] {
		base.RangeText = longer(base.RangeText)
	}
	if e["arma-empuxo"] {
		if base.RangeText == "" {
			base.RangeText = "Curto"
		} else {
			base.RangeText = longer(base.RangeText)
		}
	}
	if e["cruel"] || e["calibre-grosso"] || e["arma-lancinante"] || e["arma-erosiva"] {
		parts := strings.Split(base.Damage, "/")
		for i, part := range parts {
			parts[i] = e.damage(part)
		}
		base.Damage = strings.Join(parts, "/")
	}
	return base
}

func longer(value string) string {
	switch strings.ToLower(value) {
	case "curto":
		return "Médio"
	case "médio":
		return "Longo"
	case "longo":
		return "Extremo"
	}
	return value
}

func (e Effects) damage(expression string) string {
	if expression == "" {
		return ""
	}
	pattern := regexp.MustCompile(`(?i)^(\d+)d(\d+)([+-]\d+)?$`)
	parts := pattern.FindStringSubmatch(strings.ReplaceAll(expression, " ", ""))
	if parts != nil {
		count, err := strconv.Atoi(parts[1])
		if err != nil {
			return expression
		}
		bonus := 0
		if parts[3] != "" {
			bonus, err = strconv.Atoi(parts[3])
			if err != nil {
				return expression
			}
		}
		if e["calibre-grosso"] {
			count++
		}
		if e["cruel"] {
			bonus += 2
		}
		expression = fmt.Sprintf("%dd%s", count, parts[2])
		if bonus != 0 {
			expression += fmt.Sprintf("%+d", bonus)
		}
	} else if e["cruel"] {
		expression += "+2"
	}
	if e["arma-lancinante"] || e["arma-erosiva"] {
		expression += "+1d8"
	}
	return expression
}

type Applied struct {
	Effects  Effects
	Increase int
}

func Load(ctx context.Context, db *gorm.DB, characterID string) (map[string]Applied, error) {
	var rows []struct {
		InventoryEntryID, Slug string
		CategoryIncrease       int
		Curse                  bool
	}
	err := db.WithContext(ctx).Table("ordem.character_item_effect e").Select("e.*").
		Joins("JOIN core.character_item i ON i.id=e.inventory_entry_id").Where("i.character_id=?", characterID).Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("load equipment effects: %w", err)
	}
	out := make(map[string]Applied)
	cursed := make(map[string]bool)
	for _, r := range rows {
		id := r.InventoryEntryID
		item := out[id]
		if item.Effects == nil {
			item.Effects = Effects{}
		}
		item.Effects[r.Slug] = true
		item.Increase += r.CategoryIncrease
		if r.Curse && !cursed[id] {
			item.Increase++
			cursed[id] = true
		}
		out[id] = item
	}
	return out, nil
}
