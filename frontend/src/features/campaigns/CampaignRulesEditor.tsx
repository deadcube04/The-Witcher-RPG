import { AssistedLevelUpSettings } from "@/features/campaigns/AssistedLevelUpSettings";
import {
	assistedMode,
	normalizeAssistedSettings,
} from "@/features/campaigns/assisted-level-up-config";
import { enabledSupplements } from "@/shared/contracts/campaign";
import { NexusEncyclopediaIcon } from "@/components/primitives/NexusFieldIcon";
import { NotificationAction } from "@/shared/lib/notification-messages";
import {
	campaignPanel,
	campaignSectionLabel,
} from "@/features/campaigns/campaign-visuals";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RpgButton } from "@/components/primitives/RpgControls";
import {
	MutationFeedback,
	RpgErrorState,
	RpgSkeleton,
} from "@/components/feedback/RemoteState";
import { campaignApi } from "@/shared/api/domains";
import { keys, queries, useDomainMutation } from "@/shared/api/queries";
import type { Campaign, CampaignSelection } from "@/shared/contracts/campaign";
import { AllowedOptions } from "@/features/campaigns/CampaignSettingsStep";
import { SupplementSettingsPanel } from "@/features/campaigns/SupplementSettingsPanel";

export function CampaignRulesEditor({ campaign }: { campaign: Campaign }) {
	const [editing, setEditing] = useState(false);
	const [settings, setSettings] = useState(campaign.settings);
	const options = useQuery({ ...queries.characterOptions, enabled: editing });
	const supplements = useQuery({ ...queries.supplements, enabled: editing });
	const mutation = useDomainMutation(
		(input: Campaign["settings"]) =>
			campaignApi.updateSettings(campaign.id, input),
		[keys.campaign(campaign.id), keys.campaigns, keys.characters],
		NotificationAction.CampaignRulesSave,
	);
	if (!editing)
		return (
			<section className="space-y-3 border-y border-(--edge) py-3">
				<h2 className={`border-b border-(--edge) pb-2 ${campaignSectionLabel}`}>
					Regras da campanha
				</h2>
				<div
					className={`flex flex-wrap items-center justify-between gap-3 ${campaignPanel}`}
				>
					<div>
						<NexusEncyclopediaIcon
							aria-hidden="true"
							className="size-8 text-(--muted)"
						/>
						<p className="mt-2 font-serif text-xl text-(--ink)">
							{enabledSupplements(campaign.settings).length
								? `${enabledSupplements(campaign.settings).length} suplemento(s) ativo(s)`
								: "Nenhum suplemento ativo"}
						</p>
					</div>
					<RpgButton
						secondary
						onClick={() => {
							setSettings(campaign.settings);
							setEditing(true);
						}}
					>
						Editar escolhas
					</RpgButton>
				</div>
			</section>
		);
	if (options.isPending || supplements.isPending) return <RpgSkeleton />;
	if (options.error || supplements.error)
		return (
			<RpgErrorState
				error={
					options.error ??
					supplements.error ??
					new Error("Não foi possível carregar as regras.")
				}
				retry={() => {
					void options.refetch();
					void supplements.refetch();
				}}
			/>
		);
	const updateSelection = (
		key: "classes" | "origins",
		value: CampaignSelection,
	) => setSettings({ ...settings, [key]: value });
	return (
		<section
			aria-label="Editar regras da campanha"
			className="space-y-4 border-y border-(--edge) py-3"
		>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h2 className={campaignSectionLabel}>Regras da campanha</h2>
					<p className="mt-1 text-sm text-(--muted)">
						As fichas existentes precisam continuar compatíveis com as escolhas.
					</p>
				</div>
				<RpgButton secondary onClick={() => setEditing(false)}>
					Cancelar
				</RpgButton>
			</div>
			<AssistedLevelUpSettings
				value={settings.assistedLevelUp}
				mode={assistedMode(enabledSupplements(settings), supplements.data)}
				onChange={(assistedLevelUp) =>
					setSettings({ ...settings, assistedLevelUp })
				}
			/>
			<AllowedOptions
				title="Classes disponíveis"
				options={options.data.classes}
				selection={settings.classes}
				onChange={(value) => updateSelection("classes", value)}
			/>
			<AllowedOptions
				title="Origens disponíveis"
				options={options.data.origins.filter(
					(option) =>
						!option.supplementId ||
						enabledSupplements(settings).some(
							(entry) => entry.id === option.supplementId,
						),
				)}
				selection={settings.origins}
				onChange={(value) => updateSelection("origins", value)}
			/>
			<SupplementSettingsPanel
				supplements={supplements.data}
				systemId={campaign.systemId}
				value={enabledSupplements(settings)}
				onChange={(supplements) =>
					setSettings({
						...settings,
						supplement: supplements[0] ?? null,
						supplements,
						origins:
							settings.origins.mode === "selected"
								? {
										...settings.origins,
										allowedIds: settings.origins.allowedIds.filter((id) =>
											options.data.origins.some(
												(option) =>
													option.id === id &&
													(!option.supplementId ||
														supplements.some(
															(entry) => entry.id === option.supplementId,
														)),
											),
										),
									}
								: settings.origins,
					})
				}
			/>
			<MutationFeedback error={mutation.error} success={mutation.isSuccess} />
			<RpgButton
				loading={mutation.isPending}
				onClick={() => {
					void mutation
						.mutateAsync({
							...settings,
							assistedLevelUp: normalizeAssistedSettings(
								settings.assistedLevelUp,
								assistedMode(
									enabledSupplements(settings),
									supplements.data ?? [],
								),
							),
						})
						.then(() => setEditing(false))
						.catch(() => undefined);
				}}
			>
				Salvar regras
			</RpgButton>
		</section>
	);
}
