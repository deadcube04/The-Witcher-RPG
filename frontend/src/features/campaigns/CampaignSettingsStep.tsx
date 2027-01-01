import { AssistedLevelUpSettings } from "@/features/campaigns/AssistedLevelUpSettings";
import { assistedMode } from "@/features/campaigns/assisted-level-up-config";
import { enabledSupplements } from "@/shared/contracts/campaign";
import { RpgForm } from "@/components/forms/RpgForm";
import { RpgButton, RpgCheckbox } from "@/components/primitives/RpgControls";
import { MutationFeedback } from "@/components/feedback/RemoteState";
import type { CharacterOptions } from "@/shared/contracts/character-options";
import type { CampaignSelection } from "@/shared/contracts/campaign";
import {
	campaignPanel,
	campaignSectionLabel,
} from "@/features/campaigns/campaign-visuals";
import { CampaignPreview } from "@/features/campaigns/CampaignPreview";
import { SupplementSettingsPanel } from "@/features/campaigns/SupplementSettingsPanel";
import type { Supplement } from "@/shared/contracts/supplement";
import type { CampaignDraft } from "@/features/campaigns/campaign-draft";
import type { RpgSystem } from "@/shared/contracts/rpg-system";

type Option = CharacterOptions["classes"][number];

function toggleOption(
	selection: CampaignSelection,
	options: Option[],
	id: string,
): CampaignSelection {
	const selected =
		selection.mode === "all"
			? options.map((option) => option.id)
			: selection.allowedIds;
	const next = selected.includes(id)
		? selected.filter((item) => item !== id)
		: [...selected, id];
	return next.length === options.length
		? { mode: "all", allowedIds: [] }
		: { mode: "selected", allowedIds: next };
}

export function AllowedOptions({
	title,
	options,
	selection,
	onChange,
}: {
	title: string;
	options: Option[];
	selection: CampaignSelection;
	onChange: (selection: CampaignSelection) => void;
}) {
	const count =
		selection.mode === "all" ? options.length : selection.allowedIds.length;
	return (
		<section className={`space-y-3 md:p-5 ${campaignPanel}`}>
			<div className="flex items-center justify-between gap-3 border-b border-(--edge) pb-2">
				<h3 className="font-serif text-2xl font-semibold">{title}</h3>
				<span className="font-mono text-xs text-(--muted)">
					{count} de {options.length}
				</span>
			</div>
			<p className="text-sm text-(--muted)">
				Desmarque as opções que não estarão disponíveis nesta campanha.
			</p>
			<div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
				{options.map((option) => (
					<RpgCheckbox
						key={option.id}
						label={option.name}
						checked={
							selection.mode === "all" ||
							selection.allowedIds.includes(option.id)
						}
						onChange={() =>
							onChange(toggleOption(selection, options, option.id))
						}
					/>
				))}
			</div>
		</section>
	);
}

export function CampaignSettingsStep({
	draft,
	system,
	options,
	supplements,
	coverUrl,
	pending,
	error,
	onDraft,
	onBack,
	onCreate,
}: {
	draft: CampaignDraft;
	system: RpgSystem;
	options: CharacterOptions;
	supplements: Supplement[];
	coverUrl: string;
	pending: boolean;
	error: Error | null;
	onDraft: (draft: CampaignDraft) => void;
	onBack: () => void;
	onCreate: () => Promise<void>;
}) {
	const classCount =
		draft.classes.mode === "all"
			? options.classes.length
			: draft.classes.allowedIds.length;
	const visibleOrigins = options.origins.filter(
		(option) =>
			!option.supplementId ||
			enabledSupplements(draft).some(
				(entry) => entry.id === option.supplementId,
			),
	);
	const originCount =
		draft.origins.mode === "all"
			? visibleOrigins.length
			: draft.origins.allowedIds.length;
	return (
		<div className="grid gap-5 @min-[48rem]:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)] xl:items-start">
			<RpgForm onSubmit={onCreate}>
				<div className="space-y-6">
					<p className={campaignSectionLabel}>02 / Detalhes de {system.name}</p>
					<AllowedOptions
						title="Classes disponíveis"
						options={options.classes}
						selection={draft.classes}
						onChange={(classes) => onDraft({ ...draft, classes })}
					/>
					<AllowedOptions
						title="Origens disponíveis"
						options={visibleOrigins}
						selection={draft.origins}
						onChange={(origins) => onDraft({ ...draft, origins })}
					/>
					<SupplementSettingsPanel
						supplements={supplements}
						systemId={system.id}
						value={enabledSupplements(draft)}
						onChange={(supplements) =>
							onDraft({
								...draft,
								supplement: supplements[0] ?? null,
								supplements,
								origins:
									draft.origins.mode === "selected"
										? {
												...draft.origins,
												allowedIds: draft.origins.allowedIds.filter((id) =>
													options.origins.some(
														(option) =>
															option.id === id &&
															(!option.supplementId ||
																supplements.some(
																	(entry) => entry.id === option.supplementId,
																)),
													),
												),
											}
										: draft.origins,
							})
						}
					/>
					<AssistedLevelUpSettings
						value={draft.assistedLevelUp}
						mode={assistedMode(enabledSupplements(draft), supplements)}
						onChange={(assistedLevelUp) =>
							onDraft({ ...draft, assistedLevelUp })
						}
					/>
					{classCount === 0 && (
						<p
							role="status"
							className="rounded-xl border border-(--danger) p-4 text-sm text-(--danger)"
						>
							Nenhuma classe está liberada. Novas fichas precisarão usar o modo
							sobrevivente ou aguardar a liberação de uma classe na campanha.
						</p>
					)}
					<MutationFeedback error={error} success={false} />
					<div className="flex flex-wrap gap-3">
						<RpgButton secondary disabled={pending} onClick={onBack}>
							Voltar aos dados básicos
						</RpgButton>
						<RpgButton submit loading={pending}>
							Criar campanha
						</RpgButton>
					</div>
				</div>
			</RpgForm>
			<aside className="space-y-4 xl:sticky xl:top-16">
				<CampaignPreview
					name={draft.name}
					description={draft.description}
					system={system}
					coverUrl={coverUrl}
				/>
				<div className={`font-serif text-lg ${campaignPanel}`}>
					<h3 className="border-b border-(--edge) pb-2 font-serif text-2xl font-semibold">
						Resumo da campanha
					</h3>
					<p className="mt-3">
						Classes:{" "}
						{draft.classes.mode === "all"
							? "todas, incluindo futuras"
							: `${classCount} selecionadas`}
					</p>
					<p className="mt-1">
						Origens:{" "}
						{draft.origins.mode === "all"
							? "todas, incluindo futuras"
							: `${originCount} selecionadas`}
					</p>
					<p className="mt-1">Suplemento: {enabledSupplements(draft).length}</p>
				</div>
			</aside>
		</div>
	);
}
