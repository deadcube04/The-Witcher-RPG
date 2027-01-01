import { campaignRuleIds } from "@/shared/lib/active-supplements";
import { assessAssistedSkills, assistedTrailAvailable } from "@/features/characters/creation/assisted-creation";
import { motion, useReducedMotion } from "motion/react";
import { PiPencilSimple, PiUser } from "react-icons/pi";
import { current } from "@/shared/api/access";
import { Portrait } from "@/components/media/RpgImage";
import { OrdemSheetPaper } from "@/features/characters/ordem/OrdemSheetPaper";
import { OrdemAttributeDiagram } from "@/features/characters/ordem/OrdemAttributeDiagram";
import { agentStats, sheetResources } from "@/features/characters/ordem/fields";
import { classArt } from "@/features/characters/creation/artwork";
import {
	narrative,
	tabs,
	tabLabels,
	type Draft,
	type Go,
	type CreationContext,
} from "@/features/characters/creation/model";
import type { Supplement } from "@/shared/contracts/supplement";
import type { Campaign } from "@/shared/contracts/campaign";
import { expandSupplementRuleIds } from "@/shared/lib/supplement-rules";

type SheetProps = {
	draft: Draft;
	context?: CreationContext;
	go: Go;
	expanded?: boolean;
	supplement?: Supplement;
	campaign?: Campaign;
};
function Ink({ value }: { value?: string | number | null }) {
	const reduced = useReducedMotion();
	return (
		<motion.span
			key={value}
			initial={reduced || !value ? false : { opacity: 0.6 }}
			animate={
				reduced
					? undefined
					: { opacity: 1, backgroundColor: ["#a477342e", "#a4773400"] }
			}
			transition={{ duration: 0.32 }}
			className="wrap-anywhere"
		>
			{value == null || value === "" ? "—" : value}
		</motion.span>
	);
}
function Line({
	label,
	text,
	edit,
}: {
	label: string;
	text?: string;
	edit: () => void;
}) {
	return (
		<button
			type="button"
			onClick={edit}
			className="group relative flex min-h-9 w-full items-baseline gap-2 border-b border-(--edge) py-1 text-left text-sm hover:bg-(--ink)/5"
		>
			<span className="shrink-0 font-serif text-xs font-black uppercase">
				{label}
			</span>
			<span className="min-w-0 grow font-semibold whitespace-pre-wrap">
				<Ink value={text} />
			</span>
			<PiPencilSimple
				aria-hidden
				className="hidden shrink-0 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 @min-[34rem]:block"
			/>
		</button>
	);
}
function SheetSkills({ draft, context, go, expanded }: SheetProps) {
	const { skills } = draft.selections;
	const options = context?.options;
	const visible = expanded ? skills : skills.slice(0, 4);
	const assisted = context?.assistedCreation && options
		? assessAssistedSkills(skills, options, context.assistedCreation.skills)
		: null;
	return (
		<button
			type="button"
			className="min-w-0 text-left hover:bg-(--ink)/5"
			onClick={() => go("attributes", "skills")}
		>
			<span className="block border-y border-(--ink) py-1 font-serif text-sm font-black uppercase">
				Perícias
				{assisted && context?.assistedCreation && (
					<span className="ml-2 text-xs font-normal">
						{assisted.trainedCount} / {context.assistedCreation.skills.total} treinadas
					</span>
				)}
			</span>
			{visible.map((s) => {
				const training = options?.trainingLevels.find(
					(t) => t.id === s.trainingLevelId,
				);
				const bonus = (training?.bonus ?? 0) + s.otherBonus;
				return (
					<span
						className="block border-b border-(--edge) py-1 text-xs wrap-anywhere @min-[38rem]:py-2 @min-[38rem]:text-sm"
						key={s.id}
					>
						<strong>{options?.skills.find((o) => o.id === s.id)?.name}</strong>{" "}
						· {options?.attributes.find((a) => a.id === s.attributeId)?.name}
						<span className="block">
							{training?.name ?? "Sem treino"}{" "}
							<span className="font-mono">
								<Ink value={`${bonus >= 0 ? "+" : ""}${bonus}`} />
							</span>
						</span>
					</span>
				);
			})}
			{skills.length > visible.length && (
				<span className="text-xs">
					+ {skills.length - visible.length} perícias
				</span>
			)}
			{visible.length < 4 &&
				[1, 2, 3, 4]
					.slice(visible.length)
					.map((i) => (
						<span
							aria-hidden
							key={i}
							className="block h-6 border-b border-(--edge) @min-[38rem]:h-9"
						/>
					))}
		</button>
	);
}
function SheetResources({
	draft,
	context,
	supplement,
	campaign,
	go,
}: SheetProps) {
	const r = context?.resources;
	const d = draft.input.systemData;
	const rules = expandSupplementRuleIds(
		supplement?.rules ?? [],
		campaign ? campaignRuleIds(campaign) : draft.input.supplementRuleIds,
	);
	const determination = r
		? !!r.determination
		: (d.kind === "ordem-paranormal" && d.progressionMode === "patent") ||
			supplement?.rules.some(
				(rule) =>
					rule.slug === "jogando-sem-sanidade" && rules.includes(rule.id),
			);
	return (
		<button
			type="button"
			className="my-2 flex w-full divide-x divide-(--edge) border-y-2 border-(--ink) py-2 hover:bg-(--ink)/5"
			onClick={() => go("identity", "progression")}
		>
			{sheetResources
				.filter(
					({ key }) =>
						key === "health" ||
						(determination ? key === "determination" : key !== "determination"),
				)
				.map(({ key, label, abbreviation }) => (
					<span
						key={key}
						className="flex flex-1 flex-col items-center gap-1 font-serif text-xs font-black uppercase"
					>
						<abbr title={label} className="no-underline">
							{key === "determination" ? label : abbreviation}
						</abbr>
						<span className="font-mono text-xl leading-none">
							<Ink value={r?.[key]?.maximum} />
						</span>
					</span>
				))}
		</button>
	);
}
export function CreationSheet(props: SheetProps) {
	const { draft, context, go, expanded, supplement, campaign } = props;
	const { input, selections } = draft;
	const d = input.systemData;
	if (d.kind !== "ordem-paranormal") return null;
	const options = context?.options;
	const survivor = d.progressionMode === "survivor";
	const guided = campaign?.settings.assistedLevelUp;
	const guidedTrailAvailable = !guided || (
		assistedTrailAvailable(guided.initialNex, guided.initialLevel) &&
		!!context?.assistedCreation?.trailAvailable
	);
	const portrait =
		input.imageUrl ||
		classArt(
			survivor
				? "sobrevivente"
				: options?.classes.find((c) => c.id === d.classId)?.slug,
		);
	const [progress, agent, origin] = agentStats(d, options);
	const trail = survivor
		? supplement?.survivor?.trails.find((t) => t.id === d.survivorTrailId)
		: options?.trails.find((t) => t.id === d.trailId);
	const extra =
		d.progressionMode === "level-nex"
			? ` · Nível ${d.level}`
			: d.progressionMode === "patent"
				? ` · Patente ${d.patent?.replaceAll("-", " ")}`
				: "";
	const story = narrative.filter(([key]) => input[key]);
	const ruleIds = expandSupplementRuleIds(
		supplement?.rules ?? [],
		campaign ? campaignRuleIds(campaign) : input.supplementRuleIds,
	);
	const ruleNames = supplement?.rules
		.filter((r) => !r.parentId && ruleIds.includes(r.id))
		.map((r) => r.name);
	return (
		<OrdemSheetPaper preview>
			<button
				type="button"
				className="my-2 flex w-full items-center gap-3 text-left hover:bg-(--ink)/5"
				onClick={() => go("identity", "name")}
			>
				{portrait ? (
					<Portrait
						src={portrait}
						name={input.name}
						className="h-18 w-14 border border-(--ink) @min-[38rem]:h-28 @min-[38rem]:w-24 [&_img]:object-top"
					/>
				) : (
					<span className="grid h-18 w-14 shrink-0 place-items-center border border-(--edge)">
						<PiUser className="size-7 text-(--muted)" />
					</span>
				)}
				<span className="grid min-w-0 grow gap-1 @min-[32rem]:grid-cols-2">
					<span className="border-b border-(--edge) text-xs">
						Personagem
						<strong className="block font-serif text-xl leading-tight @min-[38rem]:text-3xl">
							<Ink value={input.name} />
						</strong>
					</span>
					<span className="border-b border-(--edge) text-xs">
						Jogador <strong className="wrap-anywhere">{current()?.name}</strong>
					</span>
				</span>
			</button>
			<div
				className={`grid items-center gap-3 ${expanded ? "@min-[35rem]:grid-cols-[1.1fr_1fr] @min-[35rem]:gap-8" : "grid-cols-[1.1fr_1fr]"}`}
			>
				<div className="relative min-w-0">
					<OrdemAttributeDiagram
						variant={expanded ? "preview" : "compact"}
						value={d.attributes}
					/>
					<button
						type="button"
						aria-label="Editar atributos"
						className="absolute inset-0 z-20 hover:bg-(--ink)/5"
						onClick={() => go("attributes", "attributes")}
					/>
				</div>
				<SheetSkills {...props} />
			</div>
			<div className="mt-2 grid gap-x-3 @min-[17rem]:grid-cols-2 @min-[17rem]:@max-[24rem]:[&>button]:flex-col @min-[17rem]:@max-[24rem]:[&>button]:gap-0">
				<Line
					label={agent[0]}
					text={agent[1] === "Não definida" ? "" : agent[1]}
					edit={() => go("class", "class")}
				/>
				<Line
					label={origin[0]}
					text={origin[1] === "Não definida" ? "" : origin[1]}
					edit={() => go("class", "origin")}
				/>
				{(!survivor || (d.survivorStage ?? 1) >= 2) && (
					guidedTrailAvailable ? (
						<Line
							label="Trilha"
							text={trail?.name}
							edit={() => go("class", "trail")}
						/>
					) : (
						<div className="min-h-9 border-b border-(--edge) py-1 text-sm">
							<strong className="font-serif text-xs uppercase">Trilha </strong>
							{guided && assistedTrailAvailable(guided.initialNex, guided.initialLevel)
								? "Aguardando regras"
								: "Desbloqueio: NEX 10% ou nível 2"}
						</div>
					)
				)}
				<Line
					label={progress[0]}
					text={progress[1] + extra}
					edit={() => go("identity", "progression")}
				/>
			</div>
			<SheetResources {...props} />
			{!!context?.assistedCreation?.automaticPowers.length && (
				<div className="min-h-9 border-b border-(--edge) py-1 text-sm">
					<strong className="font-serif text-xs uppercase">Poderes automáticos </strong>
					{context.assistedCreation.automaticPowers.map((power) => power.name).join(", ")}
					<span className="block text-xs">Concedidos na criação · não são escolhas</span>
				</div>
			)}
			{tabs.map((key) => (
				<Line
					key={key}
					label={tabLabels[key]}
					edit={() => go("arsenal", key)}
					text={
						key === "items"
							? selections.items
									.map(
										(i) =>
											`${context?.items.find((o) => o.id === i.id)?.name ?? "—"} × ${i.quantity}`,
									)
									.join(", ")
							: selections[key]
									.map(
										(id) =>
											context?.[key].find((o) => o.id === id)?.name ?? "—",
									)
									.join(", ")
					}
				/>
			))}
			{expanded && (
				<Line
					label="Vínculo"
					text={[
						campaign?.name ?? "Independente",
						supplement?.name,
						ruleNames?.join(", "),
					]
						.filter(Boolean)
						.join(" · ")}
					edit={() => go("identity", "rules")}
				/>
			)}
			{expanded && story.length ? (
				story.map(([key, label]) => (
					<Line
						key={key}
						label={label}
						text={input[key]}
						edit={() => go("identity", "story")}
					/>
				))
			) : (
				<Line
					label="História"
					text={story
						.map(([key]) => input[key])
						.join(" · ")
						.slice(0, 100)}
					edit={() => go("identity", "story")}
				/>
			)}
		</OrdemSheetPaper>
	);
}
