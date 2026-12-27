export enum NotificationAction {
	CampaignCreate = "CampaignCreate",
	CampaignDelete = "CampaignDelete",
	CampaignRulesSave = "CampaignRulesSave",
	CharacterCreate = "CharacterCreate",
	CharacterSave = "CharacterSave",
	CharacterDelete = "CharacterDelete",
	SystemSelect = "SystemSelect",
	ProfileSave = "ProfileSave",
	SidebarSave = "SidebarSave",
	ThemeSave = "ThemeSave",
	InviteValidate = "InviteValidate",
	ProfilePhotoUpload = "ProfilePhotoUpload",
	CharacterPhotoUpload = "CharacterPhotoUpload",
	AccountCreate = "AccountCreate",
	AccountSave = "AccountSave",
	PermissionsSave = "PermissionsSave",
	Logout = "Logout",
	RetentionSave = "RetentionSave",
	ErrorOccurrencesDelete = "ErrorOccurrencesDelete",
	ErrorExpirySave = "ErrorExpirySave",
	ErrorGroupResolve = "ErrorGroupResolve",
	ErrorGroupReopen = "ErrorGroupReopen",
	SupplementResolve = "SupplementResolve",
	SupplementLink = "SupplementLink",
	PowerAdd = "PowerAdd",
	PowerRemove = "PowerRemove",
	ModificationAdd = "ModificationAdd",
	ModificationRemove = "ModificationRemove",
	ItemAdd = "ItemAdd",
	ItemSave = "ItemSave",
	ItemRemove = "ItemRemove",
	ItemHomebrewCreate = "ItemHomebrewCreate",
	ItemHomebrewSave = "ItemHomebrewSave",
	ItemHomebrewDelete = "ItemHomebrewDelete",
	RitualAdd = "RitualAdd",
	RitualSave = "RitualSave",
	RitualRemove = "RitualRemove",
	RitualHomebrewCreate = "RitualHomebrewCreate",
	RitualHomebrewSave = "RitualHomebrewSave",
	RitualHomebrewDelete = "RitualHomebrewDelete",
	AttackAdd = "AttackAdd",
	AttackSave = "AttackSave",
	AttackRemove = "AttackRemove",
	AttackHomebrewCreate = "AttackHomebrewCreate",
	AttackHomebrewSave = "AttackHomebrewSave",
	AttackHomebrewDelete = "AttackHomebrewDelete",
	CombatStart = "CombatStart",
	CombatAction = "CombatAction",
	CombatResource = "CombatResource",
	CombatHeal = "CombatHeal",
	CombatDeath = "CombatDeath",
	CombatCorrect = "CombatCorrect",
	CombatAdd = "CombatAdd",
	CombatWithdraw = "CombatWithdraw",
	CombatTurn = "CombatTurn",
	CombatReorder = "CombatReorder",
	CombatAdvance = "CombatAdvance",
	CombatEnd = "CombatEnd",
	CombatEffectApply = "CombatEffectApply",
	CombatEffectChange = "CombatEffectChange",
	CombatEffectRemove = "CombatEffectRemove",
}

export enum NotificationKind {
	Success = "success",
	Error = "error",
}

type ActionMessages = {
	title: string;
	errorTitle: string;
	success: string;
	error: string;
};

export const notificationMessages: Record<NotificationAction, ActionMessages> =
	{
		[NotificationAction.CampaignCreate]: {
			title: "Campanha criada",
			success: "A campanha está pronta para receber fichas e jogadores.",
			errorTitle: "Erro ao criar a campanha",
			error:
				"Não foi possível criar a campanha. Confira os dados e tente novamente.",
		},
		[NotificationAction.CampaignDelete]: {
			title: "Campanha excluída",
			success: "As fichas da campanha foram preservadas como avulsas.",
			errorTitle: "Erro ao excluir a campanha",
			error: "Não foi possível excluir a campanha. Ela continua disponível.",
		},
		[NotificationAction.CampaignRulesSave]: {
			title: "Regras da campanha salvas",
			success:
				"As fichas vinculadas devem seguir a configuração atualizada da campanha.",
			errorTitle: "Erro ao salvar as regras da campanha",
			error:
				"Não foi possível salvar as regras da campanha. Revise as opções escolhidas.",
		},
		[NotificationAction.CharacterCreate]: {
			title: "Ficha criada",
			success: "Seu personagem foi salvo com as escolhas de criação.",
			errorTitle: "Erro ao criar a ficha",
			error:
				"Não foi possível criar a ficha. Revise os dados e as regras da campanha.",
		},
		[NotificationAction.CharacterSave]: {
			title: "Ficha atualizada",
			success: "As alterações do personagem foram salvas.",
			errorTitle: "Erro ao atualizar a ficha",
			error:
				"Não foi possível atualizar a ficha. Seu rascunho permanece disponível.",
		},
		[NotificationAction.CharacterDelete]: {
			title: "Ficha excluída",
			success: "O personagem e os dados da ficha foram removidos.",
			errorTitle: "Erro ao excluir a ficha",
			error:
				"Não foi possível excluir a ficha. O personagem permanece disponível.",
		},
		[NotificationAction.SystemSelect]: {
			title: "Sistema selecionado",
			success:
				"O sistema escolhido será usado como contexto dos novos registros.",
			errorTitle: "Erro ao selecionar o sistema",
			error:
				"Não foi possível selecionar o sistema. Escolha um sistema ativo e disponível.",
		},
		[NotificationAction.ProfileSave]: {
			title: "Perfil atualizado",
			success: "Seu nome, usuário e foto de perfil foram salvos.",
			errorTitle: "Erro ao salvar o perfil",
			error: "Não foi possível salvar o perfil. Confira os dados informados.",
		},
		[NotificationAction.SidebarSave]: {
			title: "Menu lateral atualizado",
			success: "Sua preferência de exibição do menu foi salva.",
			errorTitle: "Erro ao salvar a exibição do menu lateral",
			error: "Não foi possível salvar a exibição do menu lateral.",
		},
		[NotificationAction.ThemeSave]: {
			title: "Aparência atualizada",
			success: "Suas preferências de tema e cores foram salvas.",
			errorTitle: "Erro ao alterar a aparência",
			error:
				"Não foi possível alterar a aparência. A configuração anterior foi restaurada.",
		},
		[NotificationAction.InviteValidate]: {
			title: "Convite validado",
			success:
				"A campanha foi encontrada. Você pode continuar a criação da ficha vinculada.",
			errorTitle: "Erro ao validar o convite",
			error:
				"Não foi possível validar o convite. Confira o código com o mestre.",
		},
		[NotificationAction.ProfilePhotoUpload]: {
			title: "Foto de perfil enviada",
			success:
				"A imagem foi carregada. Salve o perfil para confirmar a alteração.",
			errorTitle: "Erro ao enviar a foto de perfil",
			error:
				"Não foi possível enviar a foto de perfil. Verifique o arquivo e tente novamente.",
		},
		[NotificationAction.CharacterPhotoUpload]: {
			title: "Retrato enviado",
			success: "A imagem do personagem foi carregada para a ficha.",
			errorTitle: "Erro ao enviar o retrato do personagem",
			error:
				"Não foi possível enviar o retrato do personagem. Tente outra imagem.",
		},
		[NotificationAction.AccountCreate]: {
			title: "Conta criada",
			success: "O novo usuário foi cadastrado com o acesso configurado.",
			errorTitle: "Erro ao cadastrar a conta",
			error: "Não foi possível cadastrar a conta. Confira os dados do usuário.",
		},
		[NotificationAction.AccountSave]: {
			title: "Conta atualizada",
			success: "Os dados e as configurações de acesso do usuário foram salvos.",
			errorTitle: "Erro ao atualizar a conta do usuário",
			error: "Não foi possível atualizar a conta do usuário.",
		},
		[NotificationAction.PermissionsSave]: {
			title: "Permissões salvas",
			success:
				"A matriz de acesso foi atualizada com as alterações selecionadas.",
			errorTitle: "Erro ao salvar as permissões",
			error:
				"Não foi possível salvar as permissões. Suas alterações continuam no formulário.",
		},
		[NotificationAction.Logout]: {
			title: "Sessão encerrada",
			success: "Você saiu da sua conta neste navegador.",
			errorTitle: "Erro ao encerrar a sessão",
			error: "Não foi possível encerrar a sessão. Tente sair novamente.",
		},
		[NotificationAction.RetentionSave]: {
			title: "Retenção atualizada",
			success: "Os novos prazos serão usados nos próximos registros de erro.",
			errorTitle: "Erro ao salvar os prazos de retenção",
			error: "Não foi possível salvar os prazos de retenção.",
		},
		[NotificationAction.ErrorOccurrencesDelete]: {
			title: "Ocorrências excluídas",
			success: "Os registros de erro selecionados foram removidos.",
			errorTitle: "Erro ao excluir as ocorrências selecionadas",
			error: "Não foi possível excluir as ocorrências selecionadas.",
		},
		[NotificationAction.ErrorExpirySave]: {
			title: "Prazos das ocorrências atualizados",
			success: "A expiração dos registros selecionados foi alterada.",
			errorTitle: "Erro ao alterar os prazos das ocorrências selecionadas",
			error: "Não foi possível alterar os prazos das ocorrências selecionadas.",
		},
		[NotificationAction.ErrorGroupResolve]: {
			title: "Grupo resolvido",
			success: "O grupo de erros foi marcado como resolvido.",
			errorTitle: "Erro ao marcar o grupo como resolvido",
			error: "Não foi possível marcar o grupo como resolvido.",
		},
		[NotificationAction.ErrorGroupReopen]: {
			title: "Grupo reaberto",
			success: "O grupo de erros voltou à lista de pendências.",
			errorTitle: "Erro ao reabrir o grupo de erros",
			error: "Não foi possível reabrir o grupo de erros.",
		},
		[NotificationAction.SupplementResolve]: {
			title: "Correção do suplemento salva",
			success: "O conteúdo foi atualizado e a pendência foi resolvida.",
			errorTitle: "Erro ao salvar a correção do suplemento",
			error:
				"Não foi possível salvar a correção do suplemento. Confira o conteúdo e a justificativa.",
		},
		[NotificationAction.SupplementLink]: {
			title: "Conteúdo vinculado",
			success: "A pendência do suplemento foi vinculada ao registro escolhido.",
			errorTitle: "Erro ao vincular o registro à pendência do suplemento",
			error: "Não foi possível vincular o registro à pendência do suplemento.",
		},
		[NotificationAction.PowerAdd]: {
			title: "Poder adicionado",
			success: "O poder selecionado foi incluído no personagem.",
			errorTitle: "Erro ao adicionar o poder à ficha",
			error: "Não foi possível adicionar o poder à ficha.",
		},
		[NotificationAction.PowerRemove]: {
			title: "Poder removido",
			success: "O poder selecionado foi retirado do personagem.",
			errorTitle: "Erro ao remover o poder da ficha",
			error: "Não foi possível remover o poder da ficha.",
		},
		[NotificationAction.ModificationAdd]: {
			title: "Modificação aplicada",
			success: "A modificação selecionada foi aplicada ao item.",
			errorTitle: "Erro ao aplicar a modificação ao item",
			error: "Não foi possível aplicar a modificação ao item.",
		},
		[NotificationAction.ModificationRemove]: {
			title: "Modificação removida",
			success: "A modificação foi retirada do item do inventário.",
			errorTitle: "Erro ao retirar a modificação do item",
			error: "Não foi possível retirar a modificação do item.",
		},
		[NotificationAction.ItemAdd]: {
			title: "Item adicionado",
			success: "O item foi incluído no inventário da ficha.",
			errorTitle: "Erro ao adicionar o item à ficha",
			error: "Não foi possível adicionar o item à ficha.",
		},
		[NotificationAction.ItemSave]: {
			title: "Item atualizado",
			success: "As alterações do item da ficha foram salvas.",
			errorTitle: "Erro ao atualizar o item da ficha",
			error: "Não foi possível atualizar o item da ficha.",
		},
		[NotificationAction.ItemRemove]: {
			title: "Item removido",
			success: "O item foi retirado da ficha.",
			errorTitle: "Erro ao remover o item da ficha",
			error: "Não foi possível remover o item da ficha.",
		},
		[NotificationAction.ItemHomebrewCreate]: {
			title: "Item personalizado criado",
			success: "O novo item está disponível no seu catálogo personalizado.",
			errorTitle: "Erro ao criar o item personalizado",
			error:
				"Não foi possível criar o item personalizado. Revise os dados informados.",
		},
		[NotificationAction.ItemHomebrewSave]: {
			title: "Item personalizado atualizado",
			success: "As alterações do item foram salvas no catálogo personalizado.",
			errorTitle: "Erro ao atualizar o item personalizado",
			error: "Não foi possível atualizar o item personalizado.",
		},
		[NotificationAction.ItemHomebrewDelete]: {
			title: "Item personalizado excluído",
			success: "O item foi removido do seu catálogo personalizado.",
			errorTitle: "Erro ao excluir o item personalizado",
			error:
				"Não foi possível excluir o item personalizado. Verifique se está em uso.",
		},
		[NotificationAction.RitualAdd]: {
			title: "Ritual adicionado",
			success: "O ritual foi incluído no grimório da ficha.",
			errorTitle: "Erro ao adicionar o ritual à ficha",
			error: "Não foi possível adicionar o ritual à ficha.",
		},
		[NotificationAction.RitualSave]: {
			title: "Ritual atualizado",
			success: "As alterações do ritual da ficha foram salvas.",
			errorTitle: "Erro ao atualizar o ritual da ficha",
			error: "Não foi possível atualizar o ritual da ficha.",
		},
		[NotificationAction.RitualRemove]: {
			title: "Ritual removido",
			success: "O ritual foi retirado da ficha.",
			errorTitle: "Erro ao remover o ritual da ficha",
			error: "Não foi possível remover o ritual da ficha.",
		},
		[NotificationAction.RitualHomebrewCreate]: {
			title: "Ritual personalizado criado",
			success: "O novo ritual está disponível no seu catálogo personalizado.",
			errorTitle: "Erro ao criar o ritual personalizado",
			error:
				"Não foi possível criar o ritual personalizado. Revise os dados informados.",
		},
		[NotificationAction.RitualHomebrewSave]: {
			title: "Ritual personalizado atualizado",
			success:
				"As alterações do ritual foram salvas no catálogo personalizado.",
			errorTitle: "Erro ao atualizar o ritual personalizado",
			error: "Não foi possível atualizar o ritual personalizado.",
		},
		[NotificationAction.RitualHomebrewDelete]: {
			title: "Ritual personalizado excluído",
			success: "O ritual foi removido do seu catálogo personalizado.",
			errorTitle: "Erro ao excluir o ritual personalizado",
			error:
				"Não foi possível excluir o ritual personalizado. Verifique se está em uso.",
		},
		[NotificationAction.AttackAdd]: {
			title: "Ataque adicionado",
			success: "O ataque foi incluído na lista de ataques da ficha.",
			errorTitle: "Erro ao adicionar o ataque à ficha",
			error: "Não foi possível adicionar o ataque à ficha.",
		},
		[NotificationAction.AttackSave]: {
			title: "Ataque atualizado",
			success: "As alterações do ataque da ficha foram salvas.",
			errorTitle: "Erro ao atualizar o ataque da ficha",
			error: "Não foi possível atualizar o ataque da ficha.",
		},
		[NotificationAction.AttackRemove]: {
			title: "Ataque removido",
			success: "O ataque foi retirado da ficha.",
			errorTitle: "Erro ao remover o ataque da ficha",
			error: "Não foi possível remover o ataque da ficha.",
		},
		[NotificationAction.AttackHomebrewCreate]: {
			title: "Ataque personalizado criado",
			success: "O novo ataque está disponível no seu catálogo personalizado.",
			errorTitle: "Erro ao criar o ataque personalizado",
			error:
				"Não foi possível criar o ataque personalizado. Revise os dados informados.",
		},
		[NotificationAction.AttackHomebrewSave]: {
			title: "Ataque personalizado atualizado",
			success:
				"As alterações do ataque foram salvas no catálogo personalizado.",
			errorTitle: "Erro ao atualizar o ataque personalizado",
			error: "Não foi possível atualizar o ataque personalizado.",
		},
		[NotificationAction.AttackHomebrewDelete]: {
			title: "Ataque personalizado excluído",
			success: "O ataque foi removido do seu catálogo personalizado.",
			errorTitle: "Erro ao excluir o ataque personalizado",
			error:
				"Não foi possível excluir o ataque personalizado. Verifique se está em uso.",
		},
		[NotificationAction.CombatStart]: {
			title: "Combate iniciado",
			success:
				"A cena foi aberta com os participantes e iniciativas definidos.",
			errorTitle: "Erro ao iniciar o combate",
			error: "Não foi possível iniciar o combate. Confira os participantes.",
		},
		[NotificationAction.CombatAction]: {
			title: "Ação de combate resolvida",
			success: "O resultado da ação foi registrado na cena.",
			errorTitle: "Erro ao confirmar a ação de combate",
			error:
				"Não foi possível confirmar a ação de combate. Atualize a cena e tente novamente.",
		},
		[NotificationAction.CombatResource]: {
			title: "Recurso ajustado",
			success: "O ajuste de recurso foi registrado no combate.",
			errorTitle: "Erro ao ajustar o recurso do participante",
			error: "Não foi possível ajustar o recurso do participante.",
		},
		[NotificationAction.CombatHeal]: {
			title: "Cura registrada",
			success: "A recuperação do participante foi aplicada à cena.",
			errorTitle: "Erro ao aplicar a cura ao participante",
			error: "Não foi possível aplicar a cura ao participante.",
		},
		[NotificationAction.CombatDeath]: {
			title: "Resultado de morte registrado",
			success:
				"O estado do participante foi atualizado com o resultado informado.",
			errorTitle: "Erro ao registrar o resultado de morte",
			error: "Não foi possível registrar o resultado de morte.",
		},
		[NotificationAction.CombatCorrect]: {
			title: "Evento corrigido",
			success: "A correção e sua justificativa foram registradas no histórico.",
			errorTitle: "Erro ao corrigir o evento de combate",
			error: "Não foi possível corrigir o evento de combate.",
		},
		[NotificationAction.CombatAdd]: {
			title: "Participante adicionado",
			success: "O participante foi incluído na cena de combate.",
			errorTitle: "Erro ao incluir o participante no combate",
			error: "Não foi possível incluir o participante no combate.",
		},
		[NotificationAction.CombatWithdraw]: {
			title: "Participante retirado",
			success: "O participante foi retirado da cena de combate.",
			errorTitle: "Erro ao retirar o participante do combate",
			error: "Não foi possível retirar o participante do combate.",
		},
		[NotificationAction.CombatTurn]: {
			title: "Turno selecionado",
			success: "O participante escolhido passou a ser o turno atual.",
			errorTitle: "Erro ao selecionar o turno do participante",
			error: "Não foi possível selecionar o turno do participante.",
		},
		[NotificationAction.CombatReorder]: {
			title: "Iniciativa reorganizada",
			success: "A ordem dos participantes foi atualizada.",
			errorTitle: "Erro ao reorganizar a iniciativa do combate",
			error: "Não foi possível reorganizar a iniciativa do combate.",
		},
		[NotificationAction.CombatAdvance]: {
			title: "Turno avançado",
			success: "O combate avançou para o próximo turno.",
			errorTitle: "Erro ao avançar o turno",
			error: "Não foi possível avançar o turno. Atualize a cena.",
		},
		[NotificationAction.CombatEnd]: {
			title: "Combate encerrado",
			success: "A cena foi encerrada e preservada no histórico.",
			errorTitle: "Erro ao encerrar o combate",
			error: "Não foi possível encerrar o combate.",
		},
		[NotificationAction.CombatEffectApply]: {
			title: "Efeito aplicado",
			success: "O efeito foi aplicado ao participante escolhido.",
			errorTitle: "Erro ao aplicar o efeito ao participante",
			error: "Não foi possível aplicar o efeito ao participante.",
		},
		[NotificationAction.CombatEffectChange]: {
			title: "Efeito atualizado",
			success: "A configuração do efeito no participante foi alterada.",
			errorTitle: "Erro ao alterar o efeito do participante",
			error: "Não foi possível alterar o efeito do participante.",
		},
		[NotificationAction.CombatEffectRemove]: {
			title: "Efeito removido",
			success: "O efeito foi retirado do participante escolhido.",
			errorTitle: "Erro ao remover o efeito do participante",
			error: "Não foi possível remover o efeito do participante.",
		},
	};

export function isNotificationAction(
	value: unknown,
): value is NotificationAction {
	return Object.values(NotificationAction).some((action) => action === value);
}

const combatActions: Record<string, NotificationAction> = {
	resolveAction: NotificationAction.CombatAction,
	adjustResource: NotificationAction.CombatResource,
	heal: NotificationAction.CombatHeal,
	deathResult: NotificationAction.CombatDeath,
	correctEvent: NotificationAction.CombatCorrect,
	addParticipant: NotificationAction.CombatAdd,
	withdraw: NotificationAction.CombatWithdraw,
	selectTurn: NotificationAction.CombatTurn,
	reorder: NotificationAction.CombatReorder,
	advance: NotificationAction.CombatAdvance,
	end: NotificationAction.CombatEnd,
	applyEffect: NotificationAction.CombatEffectApply,
	changeEffect: NotificationAction.CombatEffectChange,
	removeEffect: NotificationAction.CombatEffectRemove,
};

export function resolveNotificationAction(
	action: NotificationAction,
	variables: unknown,
): NotificationAction {
	if (typeof variables !== "object" || variables === null) return action;
	if (
		action === NotificationAction.PowerAdd &&
		"selected" in variables &&
		variables.selected === false
	)
		return NotificationAction.PowerRemove;
	if (
		action === NotificationAction.ModificationAdd &&
		"selected" in variables &&
		variables.selected === false
	)
		return NotificationAction.ModificationRemove;
	if (
		action === NotificationAction.AccountSave &&
		"id" in variables &&
		!variables.id
	)
		return NotificationAction.AccountCreate;
	if (
		action === NotificationAction.ErrorOccurrencesDelete &&
		"type" in variables &&
		variables.type === "expiry"
	)
		return NotificationAction.ErrorExpirySave;
	if (
		action === NotificationAction.ErrorGroupResolve &&
		"next" in variables &&
		variables.next === "open"
	)
		return NotificationAction.ErrorGroupReopen;
	if (action === NotificationAction.CombatAction) {
		if ("start" in variables) return NotificationAction.CombatStart;
		if (
			"command" in variables &&
			typeof variables.command === "object" &&
			variables.command !== null &&
			"kind" in variables.command &&
			typeof variables.command.kind === "string"
		) {
			return combatActions[variables.command.kind] ?? action;
		}
	}
	return action;
}
