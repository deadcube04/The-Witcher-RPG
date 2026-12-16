package encyclopedia

import "strings"

func ruleSource() string {
	parts := []string{`SELECT 'supplement:'||a.id::text,a.name,a.rule_text,NULL::text,a.supplement_id::text,a.source_page_start,a.source_page_end,NULL::text,jsonb_build_object('family','supplement','optional',a.is_optional),'[]'::jsonb FROM ordem.supplement_rule a JOIN core.rpg_supplement s ON s.id=a.supplement_id WHERE ` + system("s") + ` AND ` + visible("a", "rule")}
	type ruleSpec struct {
		family, table, key, name, text, filter string
		fields                                 []string
	}
	specs := []ruleSpec{
		{"action", "core.action_definition a LEFT JOIN ordem.combat_action_rule r ON r.action_id=a.id", "a.slug", "a.name", "a.description", system("a"), []string{"Tipo de ação", "a.action_type", "Exige treinamento", "r.requires_training", "Modificador de dados de ataque", "r.attack_dice_modifier", "Modificador de ataque", "r.attack_flat_modifier", "Modificador de defesa", "r.defense_modifier", "Multiplicador de movimento", "r.movement_multiplier", "Movimento mínimo (m)", "r.minimum_movement_m", "Exige ataque corpo a corpo", "r.requires_melee_attack", "Exige ataque à distância", "r.requires_ranged_attack", "Exige alvo visível", "r.requires_visible_target"}},
		{"maneuver", "ordem.combat_maneuver a", "a.slug", "a.name", "a.description", "true", []string{"Movimento no sucesso (m)", "a.movement_on_success_m", "Efeito adicional por margem", "a.extra_effect_per_margin", "Regra de tamanho", "a.size_rule"}},
		{"situation", "ordem.combat_situation_modifier a", "a.slug", "a.name", "a.description", "true", []string{"Aplicabilidade", "a.applies_to", "Modificador de dados de ataque", "a.attack_dice_modifier", "Modificador de defesa", "a.defense_modifier", "Chance de falha (%)", "a.failure_chance_percent", "Impede ataque", "a.prevents_attack", "Apenas corpo a corpo", "a.melee_only", "Apenas à distância", "a.ranged_only"}},
		{"reaction", "ordem.defensive_reaction_rule a", "a.slug", "a.name", "a.effect_text", "true", []string{"Gatilho", "a.trigger_text", "Grupo por rodada", "a.once_per_round_group"}},
		{"movement", "ordem.movement_rule a", "a.slug", "a.name", "a.description", "true", []string{"Multiplicador", "a.multiplier", "Modificador (m)", "a.flat_modifier_m"}},
		{"rest", "ordem.rest_condition a", "a.slug", "a.name", "a.description", "true", []string{"Multiplicador de recuperação", "a.recovery_multiplier"}},
		{"condition", "core.condition_definition a LEFT JOIN ordem.condition_rule r ON r.condition_id=a.id", "a.slug", "a.name", "a.description", system("a"), []string{"Categoria", "a.category", "Movimento", "r.movement_effect", "Defesa", "r.defense_effect", "Ação", "r.action_effect", "Ataque", "r.attack_effect", "Perícias", "r.skill_effect", "Recuperação", "r.recovery_text", "Término padrão", "r.default_end", "Acumula", "r.stacks"}},
		{"downtime", "core.downtime_action_definition a LEFT JOIN ordem.interlude_action_rule r ON r.action_id=a.id", "a.slug", "a.name", "a.description", system("a"), []string{"Efeito", "r.effect_summary", "Máximo de usos", "r.max_uses_per_interlude", "Repetível", "r.repeatable", "Recurso", "r.base_resource", "Recuperação", "r.recovery_basis", "Bônus de teste", "r.test_bonus_expression", "Limite de atributo", "r.bonus_attribute_limit"}},
		{"meal", "ordem.interlude_meal_option a", "a.slug", "a.name", "a.effect_summary", "true", []string{"Ação relacionada", "a.related_action_slug"}},
		{"curse", "ordem.curse_definition a LEFT JOIN ordem.element e ON e.id=a.element_id", "a.slug", "a.name", "a.effect_summary", "true", []string{"Aplicabilidade", "a.applies_to", "Elemento", "e.name", "Elemento variável", "a.variable_element"}},
		{"curse-price", "ordem.curse_price_rule a JOIN ordem.element e ON e.id=a.element_id", "e.slug", "e.name", "a.rule_summary", "true", []string{"Atributos de gatilho", "array_to_string(a.trigger_attribute_slugs, ', ')", "Perda de sanidade por maldição", "a.sanity_loss_per_curse", "Preço especial", "a.custom_price"}},
		{"turn", "ordem.combat_turn_rule a", "a.id::text", "'Turno de combate'", "NULL::text", "true", []string{"Ações padrão", "a.standard_actions", "Ações de movimento", "a.movement_actions", "Padrão pode ser movimento", "a.can_standard_be_movement", "Movimento pode ser padrão", "a.can_movement_be_standard", "Completa substitui padrão", "a.full_replaces_standard", "Completa substitui movimento", "a.full_replaces_movement", "Ações livres ilimitadas", "a.free_actions_unbounded", "Reações ilimitadas", "a.reactions_unbounded", "Duração da rodada (s)", "a.round_duration_seconds"}},
		{"interlude", "ordem.interlude_rule a", "a.id::text", "'Interlúdio'", "a.description", "true", []string{"Máximo de ações por personagem", "a.max_actions_per_character", "Duração fixa", "a.fixed_duration", "Exige local seguro", "a.requires_safe_place"}},
		{"cursed-items", "ordem.cursed_item_rule a", "a.id::text", "'Regras de itens amaldiçoados'", "a.rule_summary", "true", []string{"Aumento da primeira maldição", "a.first_curse_category_increase", "Aumento das demais maldições", "a.subsequent_curse_category_increase", "PV por maldição", "a.hp_bonus_per_curse", "RD por maldição", "a.rd_bonus_per_curse", "Bônus de resistência por maldição", "a.resistance_test_bonus_per_curse", "Patente mínima", "a.minimum_patent_slug", "Mesma maldição acumula", "a.same_curse_stacks", "Bônus de itens acumulam", "a.cursed_item_bonuses_stack"}},
	}
	for _, s := range specs {
		dataAlias := ""
		switch s.family {
		case "action", "condition", "downtime":
			dataAlias = "r"
		case "maneuver", "situation", "reaction", "movement", "meal", "interlude":
			dataAlias = "a"
		}
		if dataAlias != "" {
			s.fields = append(s.fields, structuredFields(dataAlias)...)
		}
		switch s.family {
		case "action", "reaction":
			alias := "a"
			if s.family == "action" {
				alias = "r"
			}
			s.fields = append(s.fields, "Perícia exigida", `(SELECT sk.name FROM core.skill_definition sk WHERE sk.id=`+alias+`.required_skill_id AND `+system("sk")+`)`)
		case "maneuver":
			s.fields = append(s.fields, "Perícia base", `(SELECT sk.name FROM core.skill_definition sk WHERE sk.id=a.base_skill_id AND `+system("sk")+`)`, "Perícia oposta", `(SELECT sk.name FROM core.skill_definition sk WHERE sk.id=a.opposed_skill_id AND `+system("sk")+`)`, "Ação", `(SELECT ac.name FROM core.action_definition ac WHERE ac.id=a.action_id AND `+system("ac")+`)`, "Condição resultante", `(SELECT co.name FROM core.condition_definition co WHERE co.id=a.effect_condition_id AND `+system("co")+`)`)
		}
		parts = append(parts, `SELECT '`+s.family+`:'||`+s.key+`,`+s.name+`,`+s.text+`,NULL::text,NULL::text,NULL::integer,NULL::integer,a.source_ref,jsonb_build_object('family','`+s.family+`'),`+props(s.fields...)+` FROM `+s.table+` WHERE `+s.filter)
	}
	parts = append(parts, `SELECT 'nex:series','NEX e limite de PE',NULL::text,NULL::text,NULL::text,NULL::integer,NULL::integer,NULL::text,jsonb_build_object('family','nex'),jsonb_agg(jsonb_build_object('label','NEX '||nex||'% — limite de PE','value',pe_limit) ORDER BY nex) FROM ordem.nex_rule HAVING count(*)>0`)
	parts = append(parts, `SELECT 'patent:series','Patentes e limites de equipamento',NULL::text,NULL::text,NULL::text,NULL::integer,NULL::integer,NULL::text,jsonb_build_object('family','patent'),jsonb_agg(jsonb_build_object('label',t.name,'value','Crédito: '||a.credit_limit||'; categoria I: '||a.category_i_limit||'; categoria II: '||a.category_ii_limit||'; categoria III: '||a.category_iii_limit||'; categoria IV: '||a.category_iv_limit) ORDER BY t.required_value,t.sort_order,t.name) FROM ordem.patent_rule a JOIN core.progression_tier t ON t.id=a.progression_tier_id WHERE `+system("t")+` HAVING count(*)>0`)
	return strings.Join(parts, " UNION ALL ")
}
