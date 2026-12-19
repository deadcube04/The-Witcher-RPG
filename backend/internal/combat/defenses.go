package combat

import (
	"context"
	"regexp"
	"strconv"
	"strings"
)

// Keep the defenses used by each unit at entry. Only parse literal damage
// types and numeric reductions. Conditional prose remains in the bestiary.
type trait struct {
	ThreatID, TraitType, Name string
	ValueText                 *string
}

var fixedReduction = regexp.MustCompile("^(.+) ([0-9]{1,8})$")

func (r *Repository) defenses(ctx context.Context, ids []string) (map[string]map[string]Defense, error) {
	out := make(map[string]map[string]Defense)
	if len(ids) == 0 {
		return out, nil
	}
	var rows []trait
	if err := r.db.WithContext(ctx).Table("ordem.threat_defense_trait").Select("threat_id,trait_type,name,value_text").Where("threat_id IN ?", ids).Order("sort_order,id").Scan(&rows).Error; err != nil {
		return nil, err
	}
	for _, row := range rows {
		if out[row.ThreatID] == nil {
			out[row.ThreatID] = make(map[string]Defense)
		}
		if err := row.fill(out[row.ThreatID]); err != nil {
			return nil, err
		}
	}
	return out, nil
}
func (t trait) fill(out map[string]Defense) error {
	text := strings.ToLower(strings.TrimSpace(t.Name))
	if t.ValueText != nil && *t.ValueText != "" {
		text += " " + strings.TrimSpace(*t.ValueText)
	}
	groups := strings.Split(strings.ReplaceAll(text, " e ", ","), ",")
	reduction := 0
	for i := len(groups) - 1; i >= 0; i-- {
		name := strings.TrimSpace(groups[i])
		if match := fixedReduction.FindStringSubmatch(name); match != nil && t.TraitType == "RESISTANCE" {
			value, err := strconv.Atoi(match[2])
			if err != nil {
				return err
			}
			reduction = value
			name = match[1]
		}
		switch name {
		case "sangue", "morte", "conhecimento", "energia", "medo", "corte", "impacto", "perfuração", "balístico", "fogo", "frio", "eletricidade", "químico", "mental", "dano":
		default:
			reduction = 0
			continue
		}
		d := out[name]
		switch t.TraitType {
		case "IMMUNITY":
			d.Immune = true
		case "VULNERABILITY":
			d.Vulnerable = true
		case "RESISTANCE":
			if reduction > 0 {
				d.Reduction = reduction
			} else {
				d.Resistant = true
			}
		default:
			continue
		}
		out[name] = d
	}
	return nil
}
func (p *Participant) defense(kind string) Defense {
	if d, ok := p.Defenses[strings.TrimSpace(strings.ToLower(kind))]; ok {
		return d
	}
	return p.Defenses["dano"]
}
