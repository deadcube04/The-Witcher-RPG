import { useState } from "react";
import { PhotoField } from "@/features/media/PhotoField";
import { useForm } from "@tanstack/react-form";
import { MutationFeedback } from "@/components/feedback/RemoteState";
import { RpgForm } from "@/components/forms/RpgForm";
import { RpgButton, RpgInput } from "@/components/primitives/RpgControls";
import type { Campaign } from "@/shared/contracts/campaign";
import {
	type CharacterInput,
	characterInputSchema,
} from "@/shared/contracts/character-sheet";
import type { RpgSystem } from "@/shared/contracts/rpg-system";
import { fieldError } from "@/shared/lib/form-error";
import { CharacterAssociation } from "@/features/characters/CharacterAssociation";
import { characterSheetRegistry } from "@/features/characters/registry";

const narrativeFields = [
	{ name: "description", label: "Descrição" },
	{ name: "appearance", label: "Aparência" },
	{ name: "personality", label: "Personalidade" },
	{ name: "background", label: "Histórico" },
	{ name: "objective", label: "Objetivo" },
] as const;
export function CharacterForm({
	initial,
	npc = false,
	assistedLevelUp = false,
	revision,
	systems,
	campaigns,
	pending,
	error,
	onSave,
	systemLocked = false,
}: {
	initial: CharacterInput;
	npc?: boolean;
	assistedLevelUp?: boolean;
	revision?: number;
	systems: RpgSystem[];
	campaigns: Campaign[];
	pending: boolean;
	error: Error | null;
	onSave: (input: CharacterInput, revision?: number) => Promise<void>;
	systemLocked?: boolean;
}) {
	const [base, setBase] = useState({ initial, revision });
	const [photoBusy, setPhotoBusy] = useState(false);
	const schema = characterInputSchema
		.refine(
			(input) =>
				input.campaignId === null ||
				(systemLocked && input.campaignId === initial.campaignId) ||
				campaigns.some(
					(campaign) =>
						campaign.id === input.campaignId &&
						campaign.systemId === input.systemId,
				),
			{
				message: "Escolha uma campanha do mesmo sistema.",
				path: ["campaignId"],
			},
		)
		.refine(
			(input) =>
				input.systemData.kind !== "ordem-paranormal" ||
				input.systemData.progressionMode === "survivor" ||
				Boolean(input.systemData.classId),
			{ message: "Escolha uma classe.", path: ["systemData", "classId"] },
		);
	const form = useForm({
		defaultValues: base.initial,
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => onSave(value, base.revision),
	});
	return (
		<RpgForm onSubmit={() => form.handleSubmit()}>
			{revision !== base.revision && (
				<p role="alert">
					Ficha alterada em outro lugar. Seu rascunho foi preservado.{" "}
					<RpgButton
						onClick={() => {
							const value = {
								...form.state.values,
								systemData: initial.systemData,
							};
							setBase({ initial: value, revision });
							form.reset(value);
						}}
					>
						Recarregar dados do sistema e manter narrativa
					</RpgButton>
				</p>
			)}
			<section className="relative isolate space-y-5 border border-(--edge)/80 bg-(--canvas) before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[url('/textures/archive-grain.svg')] before:opacity-[0.13] before:mix-blend-soft-light p-4 md:p-5">
				<h3 className="border-b-2 border-(--edge) pb-3 font-serif text-2xl font-semibold">
					01 / Identidade
				</h3>
				<form.Field name="imageUrl">
					{(field) => (
						<PhotoField
							purpose="character"
							value={field.state.value}
							onChange={field.handleChange}
							disabled={pending}
							onBusyChange={setPhotoBusy}
						/>
					)}
				</form.Field>
				<form.Field name="name">
					{(field) => (
						<RpgInput
							label="Nome do personagem"
							value={field.state.value}
							onChange={field.handleChange}
							onBlur={field.handleBlur}
							disabled={pending}
							error={fieldError(field.state.meta.errors)}
						/>
					)}
				</form.Field>
				<form.Subscribe selector={(state) => state.values}>
					{(values) => (
						<CharacterAssociation
							systemId={values.systemId}
							campaignId={values.campaignId}
							systems={systems}
							campaigns={campaigns}
							disabled={pending || systemLocked}
							systemLocked={systemLocked}
							onCampaignChange={(id) => {
								form.setFieldValue("campaignId", id);
								form.setFieldValue("supplementId", null);
								form.setFieldValue("supplementIds", []);
								form.setFieldValue("supplementRuleIds", []);
								const campaign = campaigns.find((entry) => entry.id === id);
								const data = form.state.values.systemData;
								if (!campaign || data.kind !== "ordem-paranormal") return;
								const classAllowed =
									campaign.settings.classes.mode === "all" ||
									(data.classId !== null &&
										campaign.settings.classes.allowedIds.includes(
											data.classId,
										));
								const originAllowed =
									campaign.settings.origins.mode === "all" ||
									data.originId === null ||
									campaign.settings.origins.allowedIds.includes(data.originId);
								if (
									!classAllowed ||
									!originAllowed ||
									(!campaign.settings.supplement &&
										data.progressionMode !== "nex")
								)
									form.setFieldValue("systemData", {
										...data,
										classId: classAllowed ? data.classId : null,
										originId: originAllowed ? data.originId : null,
										progressionMode: campaign.settings.supplement
											? data.progressionMode
											: "nex",
										level: campaign.settings.supplement ? data.level : null,
										patent: campaign.settings.supplement ? data.patent : null,
										survivorClassId: campaign.settings.supplement
											? data.survivorClassId
											: null,
										survivorStage: campaign.settings.supplement
											? data.survivorStage
											: null,
										survivorTrailId: campaign.settings.supplement
											? data.survivorTrailId
											: null,
									});
							}}
							onSystemChange={(id) => {
								const system = systems.find((entry) => entry.id === id);
								const definition =
									system && characterSheetRegistry.get(system.slug);
								if (!definition) return;
								form.setFieldValue("systemId", id);
								form.setFieldValue("campaignId", null);
								form.setFieldValue("systemData", definition.createData());
							}}
						/>
					)}
				</form.Subscribe>
				<form.Field name="campaignId">
					{(field) =>
						field.state.meta.errors.length ? (
							<p role="alert">{fieldError(field.state.meta.errors)}</p>
						) : null
					}
				</form.Field>
			</section>
			<form.Field name="systemData">
				{(field) => {
					const definition = characterSheetRegistry.get(field.state.value.kind);
					const Editor = definition?.Editor;
					return (
						<>
							<section>
								{Editor ? (
									<form.Subscribe selector={(state) => state.values}>
										{(values) => (
											<Editor
												value={field.state.value}
												onChange={field.handleChange}
												disabled={pending}
												npc={npc}
												assistedLevelUp={assistedLevelUp}
												campaign={
													npc
														? undefined
														: campaigns.find(
																(entry) => entry.id === values.campaignId,
															)
												}
												supplementId={values.supplementId}
												supplementIds={values.supplementIds}
												onSupplementsChange={(
													supplementIds,
													supplementRuleIds,
												) => {
													form.setFieldValue(
														"supplementId",
														supplementIds[0] ?? null,
													);
													form.setFieldValue("supplementIds", supplementIds);
													form.setFieldValue(
														"supplementRuleIds",
														supplementRuleIds,
													);
													if (
														supplementIds.length === 0 &&
														form.state.values.systemData.kind ===
															"ordem-paranormal"
													)
														form.setFieldValue("systemData", {
															...form.state.values.systemData,
															progressionMode: "nex",
															level: null,
															patent: null,
															survivorClassId: null,
															survivorStage: null,
															survivorTrailId: null,
															nex: 5,
															resources: {
																...form.state.values.systemData.resources,
																determination: null,
															},
														});
												}}
												supplementRuleIds={values.supplementRuleIds}
												onSupplementRulesChange={(supplementRuleIds) =>
													form.setFieldValue(
														"supplementRuleIds",
														supplementRuleIds,
													)
												}
											/>
										)}
									</form.Subscribe>
								) : (
									<p className="border border-(--edge) p-5 text-sm">
										Cadastro narrativo disponível. As regras específicas deste
										sistema serão adicionadas em uma próxima edição.
									</p>
								)}
							</section>
							{field.state.meta.errors.length > 0 && (
								<p role="alert">{fieldError(field.state.meta.errors)}</p>
							)}
						</>
					);
				}}
			</form.Field>
			<section className="relative isolate space-y-5 border border-(--edge)/80 bg-(--canvas) before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[url('/textures/archive-grain.svg')] before:opacity-[0.13] before:mix-blend-soft-light p-4 md:p-5">
				<h3 className="border-b-2 border-(--edge) pb-3 font-serif text-2xl font-semibold">
					História do personagem
				</h3>
				<div className="grid gap-5 md:grid-cols-2">
					{narrativeFields.map(({ name, label }) => (
						<form.Field key={name} name={name}>
							{(field) => (
								<RpgInput
									label={label}
									multiline
									value={field.state.value}
									onChange={field.handleChange}
									onBlur={field.handleBlur}
									disabled={pending}
									error={fieldError(field.state.meta.errors)}
								/>
							)}
						</form.Field>
					))}
				</div>
			</section>
			<MutationFeedback error={error} success={false} />
			<form.Subscribe selector={(state) => state.values.systemData}>
				{(data) => {
					const needsClass =
						npc &&
						data.kind === "ordem-paranormal" &&
						data.progressionMode !== "survivor" &&
						!data.classId;
					return (
						<div className="flex flex-wrap items-center gap-3">
							<RpgButton
								submit
								disabled={photoBusy || needsClass}
								loading={pending}
							>
								{npc ? "Criar NPC" : "Salvar ficha"}
							</RpgButton>
							{needsClass && (
								<span role="status">
									Escolha uma classe para criar a ficha.
								</span>
							)}
						</div>
					);
				}}
			</form.Subscribe>
		</RpgForm>
	);
}
