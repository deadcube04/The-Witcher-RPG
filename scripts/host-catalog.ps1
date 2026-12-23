# Never execute the data dump. Accept only COPY data for the original reference catalog.
function Export-HostCatalog($Schema,$Source,$OutputPath) {
    if ((Get-FileHash -LiteralPath $Source).Hash -ne '306E26F30E6F1E591F8C449EA9468E2820523BC7FA8948B1C43822F9F070DC00') { throw 'Catalog source not approved' }
    $tables = @(
        'ability_definition action_definition archetype_ability_unlock archetype_definition attribute_definition class_ability_unlock class_definition class_proficiency condition_definition downtime_action_definition item_definition item_type origin_ability origin_definition proficiency_definition progression_definition progression_tier resistance_definition resource_definition rpg_system rpg_character search_synonym skill_definition skill_training_level stat_definition'.Split(' ') | ForEach-Object { "core.$_" }
        'ammunition being_type class_rule combat_action_rule combat_maneuver combat_situation_modifier combat_turn_rule condition_relation condition_rule curse_definition curse_price_rule cursed_item_rule defensive_reaction_rule element interlude_action_rule interlude_meal_option interlude_rule item_modification item_rule movement_rule nex_rule origin_skill_grant patent_rule protection rest_condition ritual skill_rule special_cursed_item threat threat_ability threat_action threat_defense_trait threat_descriptor threat_element threat_size threat_skill weapon'.Split(' ') | ForEach-Object { "ordem.$_" }
    )
    $utf8 = [Text.UTF8Encoding]::new($false,$true)
    $ddl = [IO.File]::ReadAllText($Schema,$utf8)
    $split = $ddl.IndexOf('-- Name: ability_definition ability_definition_pkey; Type: CONSTRAINT;')
    if ($split -lt 0 -or $ddl -match '(?m)^COPY ') { throw 'Unexpected schema revision' }
    $sql = [Text.StringBuilder]::new()
    [void]$sql.AppendLine($ddl.Substring(0,$split))
    $seen = @{}
    $block = $false
    foreach ($line in [IO.File]::ReadLines($Source,$utf8)) {
        if (!$block) {
            if ($line -cnotmatch '^COPY ((?:core|ordem)\.[a-z_]+) \(([a-z0-9_]+(?:, [a-z0-9_]+)*)\) FROM stdin;$') { continue }
            $table = $Matches[1]
            if ($table -cnotin $tables) { continue }
            if ($seen[$table] -or $Matches[2] -match 'user_id|owner_id|campaign_id') { throw "Unsafe catalog table $table" }
            $seen[$table] = $true
            $block = $true
        } elseif ($line -ceq '\.') {
            $block = $false
        }
        [void]$sql.AppendLine($line)
    }
    if ($block -or $seen.Count -ne $tables.Count) { throw 'Incomplete catalog' }
    [void]$sql.AppendLine($ddl.Substring($split))
    [void]$sql.AppendLine("DO 'BEGIN IF EXISTS (SELECT FROM core.users) OR EXISTS (SELECT FROM core.rpg_character WHERE character_type <> ''THREAT'') OR (SELECT count(*) FROM ordem.threat) <> 67 OR (SELECT count(*) FROM core.rpg_system WHERE slug=''ordem-paranormal'') <> 1 THEN RAISE EXCEPTION ''Invalid catalog''; END IF; END';")
    [IO.File]::WriteAllText($OutputPath,$sql.ToString(),$utf8)
}
