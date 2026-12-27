package combat

import (
	"RPG-manager/backend/internal/apperr"
	"fmt"
	"regexp"
	"strconv"
	"strings"
)

var diceExpression = regexp.MustCompile("(?i)^([1-9][0-9]{0,3})d([1-9][0-9]{0,4})(?: *[+-] *[0-9]+)?$")

func rawPart(v Part) (int, string, error) {
	if strings.TrimSpace(v.Type) == "" || len(v.Type) > 100 || len(v.Formula) > 180 || (v.Total == nil) == (v.Dice == nil) || v.Bonus < -maxValue || v.Bonus > maxValue {
		return 0, "", apperr.ErrInvalid
	}
	raw := 0
	if v.Total != nil {
		raw = *v.Total
	} else {
		if len(v.Dice) == 0 {
			return 0, "", apperr.ErrInvalid
		}
		for _, d := range v.Dice {
			if d < 0 || d > maxValue-raw {
				return 0, "", apperr.ErrInvalid
			}
			raw += d
		}
	}
	if raw < 0 || raw > maxValue {
		return 0, "", apperr.ErrInvalid
	}
	match := diceExpression.FindStringSubmatch(strings.TrimSpace(v.Formula))
	if match == nil {
		return raw, v.Type + " · entrada manual, sem fórmula reconhecida", nil
	}
	count, err := strconv.Atoi(match[1])
	if err != nil {
		return 0, "", err
	}
	faces, err := strconv.Atoi(match[2])
	if err != nil {
		return 0, "", err
	}
	outside := raw < count || raw > count*faces || v.Dice != nil && len(v.Dice) != count
	for _, d := range v.Dice {
		outside = outside || d < 1 || d > faces
	}
	if outside {
		return raw, fmt.Sprintf("%s · dados fora de %s", v.Type, v.Formula), nil
	}
	return raw, "", nil
}
func applyAction(s *Scene, e *Event) error {
	a := e.Action
	if a.Rolls == nil {
		a.Rolls = []int{}
	}
	if a.Parts == nil {
		a.Parts = []Part{}
	}
	author := s.find(a.AuthorID)
	if author == nil || author.Withdrawn || strings.TrimSpace(a.Name) == "" || len(a.Name) > 240 || len(a.Targets) == 0 || len(a.Targets) > len(s.Participants) || len(a.Parts) > 100 {
		return apperr.ErrInvalid
	}
	for i, t := range a.Targets {
		if t.Defenses == nil {
			a.Targets[i].Defenses = make([]Defense, len(a.Parts))
			if target := s.find(t.ID); target != nil && a.Outcome == "hit" {
				for j, part := range a.Parts {
					a.Targets[i].Defenses[j] = target.defense(part.Type)
				}
			}
		}
	}
	e.AuthorID = author.ID
	e.Author = author.Name
	if a.Type != "attack" && a.Type != "ritual" && a.Type != "ability" {
		return apperr.ErrInvalid
	}
	if a.Type == "attack" && a.Outcome != "hit" && a.Outcome != "miss" {
		return apperr.ErrInvalid
	}
	switch a.Outcome {
	case "hit", "heal":
		if len(a.Parts) == 0 {
			return apperr.ErrInvalid
		}
	case "miss", "none":
		if len(a.Parts) != 0 {
			return apperr.ErrInvalid
		}
	default:
		return apperr.ErrInvalid
	}
	factor := 1
	if a.Type == "attack" {
		if a.Threshold < 2 || a.Threshold > 20 || a.Multiplier < 1 || a.Multiplier > 100 || a.DiceCount < 1 || a.DiceCount > 9999 || a.Bonus < -maxValue || a.Bonus > maxValue || len(a.Rolls) == 0 {
			return apperr.ErrInvalid
		}
		chosen := false
		for _, d := range a.Rolls {
			if d < 0 || d > maxValue {
				return apperr.ErrInvalid
			}
			if d == a.Natural {
				chosen = true
			}
			if d < 1 || d > 20 {
				e.Warnings = append(e.Warnings, "Resultado fora de 1d20")
			}
		}
		if !chosen {
			return apperr.ErrInvalid
		}
		if len(a.Rolls) != a.DiceCount {
			e.Warnings = append(e.Warnings, "Quantidade de d20 diferente da indicada")
		}
		if a.Natural >= a.Threshold && a.Outcome == "hit" {
			factor = a.Multiplier
		}
	}
	values := make([]int, len(a.Parts))
	for i, v := range a.Parts {
		raw, warning, err := rawPart(v)
		if err != nil {
			return err
		}
		if warning != "" {
			e.Warnings = append(e.Warnings, warning)
		}
		values[i] = raw
	}
	seen := map[string]bool{}
	for _, t := range a.Targets {
		p := s.find(t.ID)
		if p == nil || p.Withdrawn || seen[t.ID] || len(t.Defenses) != len(values) {
			return apperr.ErrInvalid
		}
		seen[t.ID] = true
		res := baseline(p, "PV")
		total := 0
		for i, v := range a.Parts {
			d := t.Defenses[i]
			suggestion := p.defense(v.Type)
			if a.Outcome == "heal" {
				suggestion = Defense{}
				d = Defense{}
			}
			if d.Reduction < 0 || d.Reduction > maxValue {
				return apperr.ErrInvalid
			}
			mult := factor
			if d.Vulnerable {
				mult *= 2
			}
			value := max(0, (int64(values[i])+int64(v.Bonus))*int64(mult))
			if d.Resistant {
				value /= 2
			}
			value = max(0, value-int64(d.Reduction))
			if d.Immune {
				value = 0
			}
			if value > int64(maxValue-total) {
				return apperr.ErrInvalid
			}
			total += int(value)
			res.Parts = append(res.Parts, Calculation{BonusMultiplied: true, Type: v.Type, Raw: values[i], Multiplier: mult, Bonus: v.Bonus, Defense: d, Value: int(value), Suggested: suggestion})
		}
		switch t.Outcome {
		case "full":
		case "half":
			total /= 2
		case "zero":
			total = 0
		default:
			return apperr.ErrInvalid
		}
		if a.Outcome == "hit" || a.Outcome == "heal" {
			op, credit := "damage", author.ID
			if a.Outcome == "heal" {
				op, credit = "heal", ""
			} else if t.Outcome == "zero" {
				credit = ""
			}
			if err := applyResource(p, &res, op, total, credit); err != nil {
				return err
			}
		}
		e.Results = append(e.Results, res)
	}
	return nil
}
