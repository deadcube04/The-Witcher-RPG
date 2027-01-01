package encyclopedia

import (
	"regexp"
	"strings"
)

var uuid = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)
var slugKey = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,179}$`)

func validIdentity(category, id string) bool {
	if category != "rules" {
		return uuid.MatchString(id)
	}
	parts := strings.SplitN(id, ":", 2)
	if len(parts) != 2 {
		return false
	}
	switch parts[0] {
	case "supplement":
		return uuid.MatchString(parts[1])
	case "nex", "patent":
		return parts[1] == "series"
	case "turn", "interlude", "cursed-items":
		return parts[1] == "1"
	case "action", "maneuver", "situation", "reaction", "movement", "rest", "condition", "downtime", "meal", "curse", "curse-price":
		return slugKey.MatchString(parts[1])
	default:
		return false
	}
}

// Every SQL fragment here is chosen from this closed set, never from request input.
func visible(alias string, kinds ...string) string {
	quoted := make([]string, len(kinds))
	for i, k := range kinds {
		quoted[i] = "'" + k + "'"
	}
	return `NOT EXISTS (SELECT 1 FROM ordem.supplement_review_target vt JOIN ordem.supplement_review_issue vi ON vi.id=vt.issue_id WHERE vi.resolved=false AND vi.supplement_id=` + alias + `.supplement_id AND vt.target_id::text=` + alias + `.id::text AND vt.target_kind IN (` + strings.Join(quoted, ",") + `))`
}
func visibleID(supplement, id string, kinds ...string) string {
	v := visible("VIS", kinds...)
	v = strings.ReplaceAll(v, "VIS.supplement_id", supplement)
	return strings.ReplaceAll(v, "VIS.id::text", id+"::text")
}
func system(alias string) string {
	return alias + `.rpg_system_id=(SELECT id FROM core.rpg_system WHERE slug='ordem-paranormal')`
}
func owner(alias string) string {
	return `(` + alias + `.owner_user_id IS NULL OR ` + alias + `.owner_user_id=(SELECT user_id FROM identity))`
}

// props omits SQL NULL and retains explicit false/zero values.
func props(fields ...string) string {
	entries := []string{}
	for i := 0; i < len(fields); i += 2 {
		entries = append(entries, `jsonb_build_object('label','`+fields[i]+`','value',`+fields[i+1]+`)`)
	}
	if len(entries) == 0 {
		return `'[]'::jsonb`
	}
	return `(SELECT COALESCE(jsonb_agg(p),'[]'::jsonb) FROM jsonb_array_elements(jsonb_build_array(` + strings.Join(entries, ",") + `)) p WHERE p->'value'<>'null'::jsonb)`
}
func base(alias, description, attributes, properties string) string {
	return alias + `.id::text AS id, ` + alias + `.name, ` + description + ` AS description, ` + alias + `.owner_user_id::text AS owner_id, ` + alias + `.supplement_id::text AS supplement_id, ` + alias + `.supplement_page_start AS page_start, ` + alias + `.supplement_page_end AS page_end, ` + alias + `.source_ref, ` + attributes + ` AS attributes, ` + properties + ` AS properties`
}
func officialBase(alias, description, attributes, properties string, hasSupplement bool) string {
	var supp string
	if hasSupplement {
		supp = alias + `.supplement_id::text, ` + alias + `.supplement_page_start, ` + alias + `.supplement_page_end`
	} else {
		supp = `NULL::text, NULL::integer, NULL::integer`
	}
	return alias + `.id::text AS id, ` + alias + `.name, ` + description + ` AS description, NULL::text AS owner_id, ` + supp + `, ` + alias + `.source_ref, ` + attributes + ` AS attributes, ` + properties + ` AS properties`
}
func source(category string) string {
	switch category {
	case "elements":
		return `SELECT ` + officialBase("a", "a.description", `jsonb_build_object('guidePhrase',a.guide_phrase)`, props(), false) + ` FROM ordem.element a`
	case "weapons", "equipment", "cursed-items":
		return itemSource(category)
	case "rituals":
		description := `COALESCE(a.description,(SELECT v.effect_text FROM ordem.supplement_ritual_version v WHERE v.ability_id=a.id AND v.version='normal' AND ` + visibleID("v.supplement_id", "v.ability_id", "ability", "ability_detail", "ritual") + `),(SELECT t.effect FROM ordem.ritual_tier t WHERE t.ability_id=a.id AND t.tier='normal'))`
		return `SELECT ` + base("a", description, `jsonb_build_object('element',concat_ws(' + ',e.name,(SELECT string_agg(ee.name,' + ' ORDER BY ee.name) FROM ordem.ritual_additional_element re JOIN ordem.element ee ON ee.id=re.element_id WHERE re.ability_id=a.id)),'circle',r.circle,'execution',r.execution,'range',r.range_text)`, props("Execução", "r.execution", "Alcance", "r.range_text", "Alvo", "r.target_text", "Área", "r.area_text", "Duração", "r.duration_text", "Resistência", "r.resistance_text", "Custo de PE", "r.pe_cost")) + ` FROM core.ability_definition a JOIN ordem.ritual r ON r.ability_id=a.id JOIN ordem.element e ON e.id=r.element_id WHERE ` + system("a") + ` AND ` + owner("a") + ` AND ` + visible("a", "ability", "ability_detail", "ritual")
	case "powers":
		return powerSource()
	case "origins":
		return `SELECT ` + officialBase("a", "a.description", `'{}'::jsonb`, props(), true) + ` FROM core.origin_definition a WHERE ` + system("a") + ` AND ` + visible("a", "origin")
	case "trails":
		return trailSource()
	case "classes":
		return classSource()
	case "modifications":
		return `SELECT ` + officialBase("a", "a.effect_summary", `jsonb_build_object('appliesTo',COALESCE((SELECT jsonb_agg(x.applies_to ORDER BY x.applies_to) FROM ordem.supplement_modification_applicability x WHERE x.modification_id=a.id),jsonb_build_array(a.applies_to)),'categoryIncrease',a.category_increase)`, props("Efeito", "a.effect_summary", "Aplicabilidade", "a.applies_to", "Aumento de categoria", "a.category_increase"), true) + ` FROM ordem.item_modification a WHERE (a.supplement_id IS NULL OR EXISTS(SELECT 1 FROM core.rpg_supplement s WHERE s.id=a.supplement_id AND ` + system("s") + `)) AND ` + visible("a", "modification")
	case "rules":
		return ruleSource()
	default:
		return ""
	}
}
func itemSource(category string) string {
	weapon := `(w.item_id IS NOT NULL OR t.slug='arma')`
	cursed := `(ci.item_id IS NOT NULL OR t.slug='item-amaldicoado-especial')`
	condition := weapon
	if category == "cursed-items" {
		condition = cursed
	}
	if category == "equipment" {
		condition = `NOT ` + weapon + ` AND NOT ` + cursed
	}
	attrs := `jsonb_build_object('itemType',t.name,'inventoryCategory',ir.inventory_category,'spaces',COALESCE(sd.exact_spaces,ir.spaces))`
	if category == "weapons" {
		attrs = `jsonb_build_object('inventoryCategory',ir.inventory_category,'damage',w.damage,'critical',w.critical,'range',w.range_text)`
	}
	p := props("Tipo", "t.name", "Categoria", "ir.inventory_category", "Categoria impressa", "sd.printed_category", "Espaços", "COALESCE(sd.exact_spaces,ir.spaces)", "Regra de espaços", "ir.special_spaces_rule", "Tipo de arma", "w.weapon_kind", "Empunhadura", "w.grip", "Dano", "concat_ws(' + ',w.damage,(SELECT string_agg(wd.expression||' '||wd.damage_type,' + ' ORDER BY wd.position) FROM ordem.weapon_additional_damage wd WHERE wd.item_id=w.item_id))", "Crítico", "w.critical", "Alcance", "w.range_text", "Tipo de dano", "w.damage_type", "Ágil", "w.agile", "Automática", "w.automatic", "Capacidade", "sd.ammunition_capacity", "Regra especial", "sd.special_rule", "Grupo", "sd.item_group", "Grupo de variantes", "sd.variant_group", "Elemento", "e.name", "Número de maldições", "ci.curse_count", "Item único", "ci.unique_item", "Efeito", "ci.effect_summary", "Bônus de defesa", "pr.defense_bonus", "Resistência a dano", "pr.rd_text", "Penalidade de carga", "pr.load_penalty_value", "Duração da munição", "am.duration_text", "Proficiência", "pf.name")
	return `SELECT ` + base("a", "COALESCE(a.description,ci.effect_summary,sd.special_rule)", attrs, p) + ` FROM core.item_definition a LEFT JOIN core.item_type t ON t.id=a.item_type_id LEFT JOIN ordem.weapon w ON w.item_id=a.id LEFT JOIN ordem.item_rule ir ON ir.item_id=a.id LEFT JOIN ordem.supplement_item_detail sd ON sd.item_id=a.id LEFT JOIN ordem.special_cursed_item ci ON ci.item_id=a.id LEFT JOIN ordem.element e ON e.id=ci.element_id LEFT JOIN ordem.protection pr ON pr.item_id=a.id LEFT JOIN ordem.ammunition am ON am.item_id=a.id LEFT JOIN core.proficiency_definition pf ON pf.id=COALESCE(w.proficiency_id,pr.proficiency_id) WHERE ` + system("a") + ` AND ` + owner("a") + ` AND ` + visible("a", "item", "item_detail") + ` AND ` + condition
}
func powerSource() string {
	classification := `(SELECT string_agg(DISTINCT ac.classification,', ' ORDER BY ac.classification) FROM ordem.supplement_ability_classification ac JOIN core.rpg_supplement sp ON sp.id=ac.supplement_id WHERE ac.ability_id=a.id AND ` + system("sp") + ` AND ` + visibleID("ac.supplement_id", "ac.ability_id", "ability", "ability_detail") + `)`
	p := props("Tipo de poder", "a.ability_type", "Elemento", "e.name", "Efeito", "ad.effect_text", "Pré-requisitos", "ad.prerequisite_text", "Afinidade", "ad.affinity_effect", "Classificações adicionais", classification)
	return `SELECT ` + base("a", "COALESCE(ad.effect_text,a.description)", `jsonb_build_object('abilityType',a.ability_type,'element',e.name)`, p) + ` FROM core.ability_definition a LEFT JOIN ordem.supplement_ability_detail ad ON ad.ability_id=a.id AND ` + visibleID("ad.supplement_id", "ad.ability_id", "ability", "ability_detail") + ` LEFT JOIN ordem.element e ON e.id=ad.element_id WHERE ` + system("a") + ` AND ` + owner("a") + ` AND ` + visible("a", "ability", "ability_detail") + ` AND (a.ability_type IN ('GENERAL_POWER','TRAIL_ABILITY','CLASS_POWER','CLASS_POWER_SHARED','PARANORMAL_POWER') OR ` + classification + ` IS NOT NULL)`
}
func trailSource() string {
	return `SELECT ` + officialBase("a", "a.description", `jsonb_build_object('classId',c.id,'className',c.name)`, props(), true) + ` FROM core.archetype_definition a LEFT JOIN core.class_definition c ON c.id=a.class_id WHERE ` + system("a") + ` AND ` + visible("a", "trail") + ` UNION ALL SELECT a.id::text,a.name,to_jsonb(a)->>'description',NULL::text,a.supplement_id::text,a.source_page,a.source_page,NULL::text,jsonb_build_object('classId',c.id,'className',c.name),'[]'::jsonb FROM ordem.supplement_survivor_trail a JOIN ordem.supplement_survivor_class c ON c.id=a.class_id WHERE ` + system("c") + ` AND ` + visible("a", "trail")
}
func classSource() string {
	p := props("PV iniciais", "r.initial_pv_base", "Atributo de PV iniciais", "r.initial_pv_attribute", "PE iniciais", "r.initial_pe_base", "Atributo de PE iniciais", "r.initial_pe_attribute", "SAN inicial", "r.initial_san", "PV por NEX", "r.pv_per_nex_base", "Atributo de PV por NEX", "r.pv_per_nex_attribute", "PE por NEX", "r.pe_per_nex_base", "Atributo de PE por NEX", "r.pe_per_nex_attribute", "SAN por NEX", "r.san_per_nex", "Treinamento", "r.trained_skills_rule")
	return `SELECT ` + officialBase("a", "a.description", `jsonb_build_object('slug',a.slug,'initialPv',r.initial_pv_base,'initialPe',r.initial_pe_base,'initialSan',r.initial_san)`, p, false) + ` FROM core.class_definition a LEFT JOIN ordem.class_rule r ON r.class_id=a.id WHERE ` + system("a") + ` UNION ALL SELECT a.id::text,a.name,to_jsonb(a)->>'description',NULL::text,a.supplement_id::text,a.source_page,a.source_page,NULL::text,jsonb_build_object('slug',a.slug,'initialPv',a.initial_pv,'initialPe',a.initial_pe,'initialSan',a.initial_san),` + props("Criação", "to_jsonb(a)->>'creation_rule'", "PV iniciais", "a.initial_pv", "Atributo de PV iniciais", "'VIG'::text", "PE iniciais", "a.initial_pe", "Atributo de PE iniciais", "'PRE'::text", "SAN inicial", "a.initial_san", "PV por estágio", "a.pv_per_stage", "PE por estágio", "a.pe_per_stage", "SAN por estágio", "a.san_per_stage", "Treinamento", "a.trained_skills_rule", "Proficiência", "a.proficiency_rule") + ` FROM ordem.supplement_survivor_class a WHERE ` + system("a")
}
