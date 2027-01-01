import { queries } from "@/shared/api/queries";
import { LevelUpTrailChoice } from "@/features/characters/LevelUpTrailChoice";
import { meetsHistoricalNex } from "@/features/characters/historical-nex";
import type { OrdemData } from "@/shared/contracts/character-sheet";
import type { SelectOption } from "@/components/primitives/RpgControls";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
	RpgButton,
	RpgCheckbox,
	RpgInput,
	RpgSelect,
} from "@/components/primitives/RpgControls";
import { RpgModal } from "@/components/overlay/RpgModal";
import {
	levelUpApi,
	levelUpQuery,
	type LevelUpEvent,
	type LevelUpGain,
} from "@/shared/api/level-up";

const requiresChoice = (kind: string) =>
	["trail", "power", "attribute", "training", "versatility", "ritual"].includes(
		kind,
	);
const attributeLabels: [keyof OrdemData["attributes"], string][] = [
	["agility", "Agilidade"],
	["strength", "Força"],
	["intellect", "Intelecto"],
	["presence", "Presença"],
	["vigor", "Vigor"],
];
function ChoiceControls({
	sheetRef,
	gain,
	toNex,
	toLevel,
	disabled,
	onResolve,
}: {
	sheetRef: string;
	gain: LevelUpGain;
	toNex: number;
	toLevel: number | null;
	disabled: boolean;
	onResolve: (value: string) => void;
}) {
	const sheet = useQuery({
		...queries.character(sheetRef),
		enabled: !disabled,
	});
	const optionsQuery = useQuery({
		...queries.characterOptions,
		enabled: !disabled && gain.kind === "versatility",
	});
	const powers = useQuery({
		...queries.powers(sheetRef),
		enabled:
			!disabled && (gain.kind === "power" || gain.kind === "versatility"),
	});
	const skills = useQuery({
		...queries.skills(sheetRef),
		enabled: !disabled && gain.kind === "training",
	});
	const ritualCatalog = useQuery({
		...queries.ritualCatalog("", sheetRef),
		enabled: !disabled && gain.kind === "ritual",
	});
	const knownRituals = useQuery({
		...queries.rituals(sheetRef),
		enabled: !disabled && gain.kind === "ritual",
	});
	const [multiple, setMultiple] = useState<string[]>([]);
	const [value, setValue] = useState("");
	const [manual, setManual] = useState("");
	const d = sheet.data?.systemData;
	let options: SelectOption[] = [];
	if (d?.kind === "ordem-paranormal") {
		if (gain.kind === "attribute")
			options = attributeLabels.flatMap(([attribute, label]) => {
				return d.attributes[attribute] < 5
					? [
							{
								value: "attribute:" + attribute,
								label:
									label +
									" (" +
									d.attributes[attribute] +
									" → " +
									(d.attributes[attribute] + 1) +
									")",
							},
						]
					: [];
			});
		if (gain.kind === "power" || gain.kind === "versatility")
			options = (powers.data ?? [])
				.filter(
					(p) =>
						!p.selected &&
						!p.choiceKind &&
						!p.automatic &&
						!p.nexBased &&
						["CLASS_POWER", "CLASS_POWER_SHARED"].includes(p.abilityType) &&
						meetsHistoricalNex(
							p.prerequisiteText,
							toNex,
							toLevel,
							gain.milestone,
						) &&
						(p.requiredProgression === null ||
							p.requiredProgression <= gain.milestone),
				)
				.map((p) => ({
					value: "power:" + p.id,
					label: p.prerequisiteText
						? p.name + " · " + p.prerequisiteText
						: p.name,
				}));
	}
	if (gain.kind === "versatility" && d?.kind === "ordem-paranormal") {
		options.push(
			...(optionsQuery.data?.trails ?? [])
				.filter((t) => t.classId === d.classId && t.id !== d.trailId)
				.map((t) => ({
					value: "versatility-trail:" + t.id,
					label: "Habilidade inicial: " + t.name,
				})),
		);
	}
	const trained = (skills.data ?? []).filter(
		(s) =>
			s.trainingBonus === 5 || (gain.milestone >= 70 && s.trainingBonus === 10),
	);
	const known = new Set(knownRituals.data?.map((r) => r.definition.id) ?? []);
	const learnable = (ritualCatalog.data ?? []).filter(
		(r) => r.circle <= (gain.maxCircle ?? 1) && !known.has(r.id),
	);
	const multiOptions =
		gain.kind === "training"
			? trained.map((s) => ({
					id: s.id,
					name:
						s.name +
						" (" +
						s.trainingName +
						" → " +
						(s.trainingBonus === 5 ? "Veterano" : "Expert") +
						")",
				}))
			: gain.kind === "ritual"
				? learnable.map((r) => ({
						id: r.id,
						name: r.name + " · " + r.circle + "º círculo",
					}))
				: [];
	const maxChoices =
		gain.kind === "training" && d?.kind === "ordem-paranormal"
			? Math.min((gain.count ?? 0) + d.attributes.intellect, trained.length)
			: (gain.count ?? 0);
	const availableSelected = multiple.filter((id) =>
		multiOptions.some((o) => o.id === id),
	);
	return (
		<div className="space-y-2">
			{!disabled &&
				["training", "ritual"].includes(gain.kind) &&
				maxChoices > 0 &&
				multiOptions.length > 0 && (
					<div className="space-y-2 border border-(--edge) p-3">
						<p className="text-sm">
							{availableSelected.length} de {maxChoices} escolhas
						</p>
						<div className="max-h-56 overflow-y-auto space-y-1">
							{multiOptions.map((o) => (
								<RpgCheckbox
									key={o.id}
									label={o.name}
									checked={availableSelected.includes(o.id)}
									disabled={
										!availableSelected.includes(o.id) &&
										availableSelected.length >= maxChoices
									}
									onChange={() =>
										setMultiple((prior) =>
											prior.includes(o.id)
												? prior.filter((id) => id !== o.id)
												: [...prior, o.id],
										)
									}
								/>
							))}
						</div>
						<RpgButton
							disabled={availableSelected.length !== maxChoices}
							onClick={() =>
								onResolve(gain.kind + ":" + availableSelected.join(","))
							}
						>
							Aplicar escolhas
						</RpgButton>
					</div>
				)}

			{options.length > 0 && !disabled && (
				<div className="flex flex-wrap items-end gap-2">
					<div className="min-w-48 grow">
						<RpgSelect
							label="Escolha"
							options={[{ value: "", label: "Selecione..." }, ...options]}
							value={value}
							onChange={setValue}
						/>
					</div>
					<RpgButton
						disabled={!options.some((o) => o.value === value)}
						onClick={() => onResolve(value)}
					>
						Aplicar na ficha
					</RpgButton>
				</div>
			)}
			{!disabled && (
				<details className="text-sm">
					<summary className="cursor-pointer py-1">
						Já apliquei esta escolha na ficha
					</summary>
					<RpgInput
						label="O que você escolheu?"
						value={manual}
						onChange={setManual}
					/>
					<RpgButton
						secondary
						disabled={!manual.trim() || manual.length > 300}
						onClick={() => onResolve("manual:" + manual.trim())}
					>
						Registrar escolha aplicada
					</RpgButton>
				</details>
			)}
		</div>
	);
}
function EventDetails({
	sheetRef,
	event,
	onResolve,
	pending,
	readOnly = false,
}: {
	sheetRef: string;
	event: LevelUpEvent;
	onResolve: (index: number, value: string) => void;
	pending: boolean;
	readOnly?: boolean;
}) {
	const transition = event.initial
		? "Progressão inicial"
		: event.fromLevel !== event.toLevel
			? "Nível " + event.fromLevel + " → " + event.toLevel
			: "NEX " + event.fromNex + "% → " + event.toNex + "%";
	const first = event.gains.findIndex(
		(gain) => requiresChoice(gain.kind) && !gain.resolved,
	);
	return (
		<div className="space-y-4">
			<header className="border-b border-(--edge) pb-3">
				<p className="font-mono text-xs uppercase tracking-wider text-(--accent)">
					Registro de evolução
				</p>
				<h3 className="font-serif text-3xl">{transition}</h3>
				<p className="text-sm text-(--muted)">
					{event.initial
						? "Recursos e habilidades iniciais da campanha."
						: "As mudanças automáticas já estão na ficha."}
				</p>
			</header>
			{event.gains.length === 0 ? (
				<p>Nenhum recurso ou habilidade adicional neste avanço.</p>
			) : (
				<ul className="divide-y divide-(--edge)">
					{event.gains.map((gain, index) => (
						<li key={index} className="space-y-1 py-3">
							<p className="font-mono text-xs uppercase tracking-wide text-(--accent)">
								{requiresChoice(gain.kind)
									? gain.resolved
										? "Escolha concluída"
										: "Escolha pendente"
									: gain.kind === "resource"
										? "Recurso"
										: gain.kind === "automatic"
											? "Automático"
											: "Referência"}
								{gain.milestone > 0 ? " · " + gain.milestone + "%" : ""}
							</p>
							<h4 className="font-serif text-xl font-semibold">{gain.name}</h4>
							<p className="text-sm leading-relaxed">
								{gain.kind === "trail" && !gain.resolved
									? "Escolha a trilha da sua classe. As habilidades fixas serão adicionadas automaticamente."
									: gain.detail}
							</p>
							{requiresChoice(gain.kind) &&
								(gain.resolved ? (
									<p className="text-sm text-(--accent)">
										Concluído: {gain.resolved}
									</p>
								) : readOnly ? null : gain.kind === "trail" ? (
									<LevelUpTrailChoice
										sheetRef={sheetRef}
										disabled={pending || index !== first}
										onResolve={(value) => onResolve(index, value)}
									/>
								) : (
									<ChoiceControls
										sheetRef={sheetRef}
										gain={gain}
										toNex={event.toNex}
										toLevel={event.toLevel}
										disabled={pending || index !== first}
										onResolve={(value) => onResolve(index, value)}
									/>
								))}
						</li>
					))}
				</ul>
			)}
			{!readOnly && !event.completedAt && first >= 0 && (
				<p className="text-sm text-(--muted)">
					Você pode fechar o aviso e retomar as escolhas quando quiser. Este
					registro aparecerá novamente até você concluir.
				</p>
			)}
		</div>
	);
}
export function CharacterLevelUpInbox({
	sheetRef,
	enabled,
	canResolve,
	blocked,
	busy,
	refreshRequired,
	run,
	retryRefresh,
}: {
	sheetRef: string;
	enabled: boolean;
	canResolve: boolean;
	blocked: boolean;
	busy: boolean;
	refreshRequired: boolean;
	run: (action: () => Promise<unknown>) => Promise<void>;
	retryRefresh: () => void;
}) {
	const events = useQuery({
		...levelUpQuery(sheetRef),
		enabled,
		refetchInterval: 5000,
	});
	const [dismissed, setDismissed] = useState<string>();
	const [history, setHistory] = useState(false);
	const pending = events.data?.filter((e) => !e.completedAt) ?? [];
	const next = pending[0];
	const open = !!next && dismissed !== next.id;
	const complete = useMutation({
		mutationFn: (id: string) => run(() => levelUpApi.complete(sheetRef, id)),
	});
	const resolve = useMutation({
		mutationFn: ({
			id,
			index,
			value,
		}: {
			id: string;
			index: number;
			value: string;
		}) => run(() => levelUpApi.resolve(sheetRef, id, index, value)),
	});
	if (
		!enabled ||
		(!events.isPending && !events.isError && !events.data?.length)
	)
		return null;
	const mutationPending = resolve.isPending || complete.isPending || busy;
	const choicesPending = next?.gains.some(
		(g) => requiresChoice(g.kind) && !g.resolved,
	);
	return (
		<>
			<RpgButton
				secondary
				onClick={() => (next ? setDismissed(undefined) : setHistory(true))}
			>
				{pending.length
					? pending.length + " evolução(ões) pendente(s)"
					: "Histórico de evolução"}
			</RpgButton>
			<RpgModal
				open={open}
				width={
					next?.gains.some((gain) => gain.kind === "trail" && !gain.resolved)
						? 920
						: 720
				}
				title={
					!canResolve
						? "Evolução da ficha"
						: next?.initial
							? "Sua ficha está pronta para evoluir"
							: "Sua ficha evoluiu!"
				}
				onClose={() => setDismissed(next?.id)}
				pending={mutationPending}
				footer={
					<div className="flex flex-wrap justify-end gap-2">
						<RpgButton
							secondary
							disabled={mutationPending}
							onClick={() => setDismissed(next?.id)}
						>
							Continuar na ficha
						</RpgButton>
						{canResolve && (
							<RpgButton
								loading={complete.isPending}
								disabled={choicesPending || !next || blocked || mutationPending}
								onClick={() => next && complete.mutate(next.id)}
							>
								Concluir evolução
							</RpgButton>
						)}
					</div>
				}
			>
				{refreshRequired ? (
					<div
						role="alert"
						className="mb-3 space-y-2 border border-(--danger) p-3"
					>
						<p>
							Não foi possível atualizar a ficha. Recarregue os dados antes de
							continuar.
						</p>
						<RpgButton
							secondary
							onClick={retryRefresh}
							disabled={mutationPending}
						>
							Recarregar dados da evolução
						</RpgButton>
					</div>
				) : !canResolve ? (
					<p className="mb-3 text-sm text-(--muted)">
						O jogador responsável pela ficha deve confirmar as escolhas
						pendentes.
					</p>
				) : blocked && !mutationPending ? (
					<p role="status" className="mb-3 text-sm text-(--muted)">
						As escolhas aguardam o salvamento das alterações da ficha. Use
						Continuar na ficha para resolver erros de salvamento.
					</p>
				) : null}
				{next && (
					<>
						<p className="mb-3 text-sm">
							{pending.length} registro(s) pendente(s). Revise em ordem.
						</p>
						<EventDetails
							sheetRef={sheetRef}
							event={next}
							pending={blocked || mutationPending || !canResolve}
							readOnly={!canResolve}
							onResolve={(index, value) =>
								resolve.mutate({ id: next.id, index, value })
							}
						/>
					</>
				)}
				{(complete.error || resolve.error) && (
					<p role="alert" className="text-sm text-(--danger)">
						{complete.error?.message ?? resolve.error?.message}
					</p>
				)}
			</RpgModal>
			<RpgModal
				open={history}
				title="Histórico de evolução"
				onClose={() => setHistory(false)}
			>
				{events.isError ? (
					<p role="alert">{events.error.message}</p>
				) : events.data?.length ? (
					events.data.map((event) => (
						<details className="border-b border-(--edge) py-2" key={event.id}>
							<summary className="cursor-pointer">
								{event.initial
									? "Progressão inicial"
									: event.toLevel !== null
										? "Nível " + event.toLevel + " · NEX " + event.toNex + "%"
										: "NEX " + event.toNex + "%"}{" "}
								· {event.completedAt ? "Concluído" : "Pendente"}
							</summary>
							<EventDetails
								sheetRef={sheetRef}
								event={event}
								pending
								readOnly
								onResolve={() => undefined}
							/>
						</details>
					))
				) : (
					<p>Nenhuma evolução registrada.</p>
				)}
			</RpgModal>
		</>
	);
}
