package encyclopedia

// This closed vocabulary projects registered structured values without exposing
// arbitrary metadata or internal identifiers.
var structuredRuleFields = []string{
	"automatic_critical", "Crítico automático",
	"can_free_overrun", "Permite atropelar como ação livre",
	"cannot_overrun_and_attack_same_target", "Impede atropelar e atacar o mesmo alvo",
	"default_movement_m", "Deslocamento padrão (m)",
	"default_word_limit", "Limite padrão de palavras",
	"diagonal_multiplier", "Multiplicador diagonal",
	"dt_from", "Fonte da dificuldade",
	"during_movement", "Durante o movimento",
	"eligible_attributes", "Atributos elegíveis",
	"expires", "Expiração",
	"forbidden_in_difficult_terrain", "Proibido em terreno difícil",
	"free_during_charge", "Livre durante investida",
	"group_bonus_san_per_participant", "Bônus de SAN por participante",
	"instant_death_chance_pc_or_important_npc", "Chance de morte imediata — personagem ou NPC importante",
	"instant_death_chance_secondary_npc", "Chance de morte imediata — NPC secundário",
	"kind", "Modalidade",
	"minimum_initiative_expression", "Iniciativa mínima",
	"movement_cost_multiplier", "Multiplicador do custo de movimento",
	"one_bonus_per_test", "Um bônus por teste",
	"opposed_skill", "Perícia oposta",
	"prepared_action_becomes", "Ação preparada se torna",
	"range", "Alcance cadastrado",
	"removes_engaged_target_penalty", "Remove penalidade de alvo engajado",
	"repeatable_same_interlude", "Repetível no mesmo interlúdio",
	"requires_available_meal", "Exige refeição disponível",
	"resources", "Recursos",
	"result_condition", "Condição resultante",
	"ritual_execution", "Execução de ritual",
	"square_cost_multiplier", "Multiplicador do custo por quadrado",
	"square_m", "Tamanho do quadrado (m)",
	"straight_line", "Exige linha reta",
	"uses_rest_condition", "Usa condição de descanso",
	"uses_skill_rule", "Usa regra de perícia",
	"allows_coup_de_grace", "Permite golpe de misericórdia",
	"breath_rounds", "Rodadas de fôlego",
	"d10_fail_results", "Resultados de falha no d10",
	"damage_reduces_remaining_rounds", "Dano reduz rodadas restantes",
	"damage_resistance", "Resistência a dano",
	"damage_type", "Tipo de dano",
	"death_after_rounds", "Morte após rodadas",
	"dt", "Dificuldade do teste",
	"effect", "Efeito estruturado",
	"ends_on", "Resultado que encerra o efeito",
	"extra_distance_m_per_margin", "Distância adicional por margem (m)",
	"failure_hp_loss", "Perda de PV na falha",
	"forced_interludes_may_increase_urgency", "Interlúdios forçados podem aumentar a urgência",
	"grabber_movement_multiplier", "Multiplicador de movimento de quem agarra",
	"hp_equals", "PV definidos como",
	"ledge_reflex_dt", "Dificuldade de Reflexos na borda",
	"master_controls_availability", "Disponibilidade controlada pelo mestre",
	"may_follow_with_movement_action", "Permite ação de movimento em seguida",
	"melee_only", "Somente corpo a corpo",
	"not_against_blind_target", "Não se aplica contra alvo cego",
	"on_last_round", "Na última rodada",
	"outdoor_without_camp", "Ao ar livre sem acampamento",
	"pe_cost_increase", "Aumento de custo de PE",
	"pe_recovery_multiplier_bonus", "Bônus no multiplicador de recuperação de PE",
	"pv_recovery_multiplier_bonus", "Bônus no multiplicador de recuperação de PV",
	"ranged_attack_wrong_target_chance_percent", "Chance de atingir alvo errado à distância (%)",
	"ranged_wrong_target_chance_percent", "Chance de alvo errado à distância (%)",
	"recurrent_damage_stacks", "Dano recorrente acumula",
	"requires_unarmed_attack", "Exige ataque desarmado",
	"ritual_casting_condition", "Condição de conjuração",
	"rounds_need_not_be_consecutive", "Rodadas podem ser não consecutivas",
	"san_bonus", "Bônus de SAN",
	"san_bonus_if_action", "Ação para bônus de SAN",
	"start_turn_damage", "Dano no início do turno",
	"start_turn_test", "Teste no início do turno",
	"targets_have_total_concealment", "Alvos têm camuflagem total",
	"targets_held_object", "Afeta objeto empunhado",
	"test_bonus", "Bônus de teste",
	"test_bonus_if_action", "Ação para bônus de teste",
	"threshold", "Limiar",
	"trigger_requires_miss", "Gatilho exige erro no ataque",
	"turn_roll", "Rolagem por turno",
}

func structuredFields(alias string) []string {
	fields := make([]string, 0, len(structuredRuleFields))
	for i := 0; i < len(structuredRuleFields); i += 2 {
		key, label := structuredRuleFields[i], structuredRuleFields[i+1]
		value := alias + `.rule_data->'` + key + `'`
		// Arrays are read as their recorded scalar values, in their original order.
		expr := `CASE WHEN jsonb_typeof(` + value + `)='array' THEN to_jsonb((SELECT string_agg(value,', ' ORDER BY ordinal) FROM jsonb_array_elements_text(` + value + `) WITH ORDINALITY x(value,ordinal))) WHEN jsonb_typeof(` + value + `) IN ('string','number','boolean') THEN ` + value + ` ELSE NULL::jsonb END`
		fields = append(fields, label, expr)
	}
	return fields
}
