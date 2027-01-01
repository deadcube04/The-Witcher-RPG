import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { PiArrowUpRight, PiCheck, PiMagnifyingGlass } from "react-icons/pi";
import { can } from "@/shared/api/access";
import { RpgInput } from "@/components/primitives/RpgControls";
import { AutomaticPowersPreview } from "@/features/characters/creation/AutomaticPowersPreview";
import { assistedTrailAvailable } from "@/features/characters/creation/assisted-creation";
import {
	ChoiceDetails,
	ClassHighlights,
} from "@/features/characters/creation/ChoiceDetails";
import { classArt, captions } from "@/features/characters/creation/artwork";
import type {
	AssistedCreation,
	CreationContext,
	Decision,
} from "@/features/characters/creation/model";
import type { OrdemData } from "@/shared/contracts/character-sheet";
import type { Supplement } from "@/shared/contracts/supplement";

type Entry = { id: string; name: string; slug?: string };
type GalleryProps = {
	options: Entry[];
	value: string | null;
	onChange: (id: string) => void;
	expanded: boolean;
	expand: () => void;
};
function ClassGallery({
	options,
	value,
	onChange,
	expanded,
	expand,
}: GalleryProps) {
	const [focus, setFocus] = useState<string>();
	const [detail, setDetail] = useState<Entry>();
	const reduced = useReducedMotion();
	const selected = options.find((o) => o.id === value);
	const featured =
		options.find((o) => o.id === focus) ?? selected ?? options[0];
	const read = can("encyclopedia");
	if (!featured) return <p>Nenhuma classe disponível nesta campanha.</p>;
	return (
		<div className="@container">
			<motion.div
				initial={false}
				animate={{ maxHeight: expanded ? 400 : 144 }}
				transition={{ duration: reduced ? 0 : 0.3 }}
				className={`flex h-[clamp(16rem,65cqw,25rem)] gap-1.5 @min-[28rem]:gap-3 ${expanded ? "@max-[26rem]:mb-13" : ""}`}
			>
				{options.map((o) => {
					const active = focus === o.id;
					const chosen = value === o.id;
					return (
						<motion.div
							key={o.id}
							initial={false}
							animate={{ flexGrow: active || (chosen && !focus) ? 1.45 : 1 }}
							transition={{ duration: reduced ? 0 : 0.26 }}
							className="relative min-w-0 basis-0"
							onHoverStart={() => setFocus(o.id)}
							onHoverEnd={() => setFocus(undefined)}
						>
							<button
								type="button"
								aria-pressed={chosen}
								aria-label={o.name}
								onFocus={() => setFocus(o.id)}
								onBlur={() => setFocus(undefined)}
								onClick={() => {
									setFocus(undefined);
									onChange(o.id);
								}}
								className={`relative size-full border border-(--edge) bg-black text-white focus-visible:outline-2 focus-visible:outline-offset-2 ${chosen ? "ring-2 ring-(--accent) ring-offset-2 ring-offset-(--canvas)" : ""}`}
							>
								<img
									src={classArt(o.slug)}
									alt=""
									className="absolute inset-0 size-full object-cover object-[50%_12%]"
								/>
								<span className="absolute inset-0 bg-linear-to-t from-black via-black/40 via-20% to-transparent to-55%" />
								<span
									className={`absolute inset-x-0 bottom-3 font-serif text-[clamp(0.875rem,4cqw,1.65rem)] leading-tight tracking-tight ${expanded ? "@max-[26rem]:top-full @max-[26rem]:bottom-auto @max-[26rem]:grid @max-[26rem]:min-h-11 @max-[26rem]:place-items-center @max-[26rem]:font-sans @max-[26rem]:text-xs @max-[26rem]:text-(--ink)" : active || (!focus && chosen) ? "" : "@max-[26rem]:hidden"}`}
								>
									{o.name}
								</span>
								{chosen && (
									<span className="absolute top-2 left-2 grid size-7 place-items-center rounded-full bg-(--accent) text-(--on-accent)">
										<PiCheck aria-hidden />
									</span>
								)}
							</button>
							{read && (
								<button
									type="button"
									aria-label={`Conhecer classe ${o.name}`}
									onClick={() => setDetail(o)}
									className="absolute top-1 right-1 grid size-11 place-items-center text-white focus-visible:outline-2"
								>
									<PiMagnifyingGlass className="size-8 rounded-full bg-black/70 p-1.5" />
								</button>
							)}
						</motion.div>
					);
				})}
			</motion.div>
			<div className="mt-4 flex flex-wrap items-center justify-between gap-x-3">
				<h2 className="font-serif text-2xl">{featured.name}</h2>
				{read && (
					<button
						type="button"
						onClick={() => setDetail(featured)}
						className="flex min-h-11 items-center gap-1 text-sm font-semibold text-(--accent)"
					>
						Conhecer classe <PiArrowUpRight />
					</button>
				)}
			</div>
			<p className="text-sm leading-6 text-(--muted)">
				{captions.get(featured.slug ?? "")}
			</p>
			{selected && (
				<div className="flex flex-wrap justify-between gap-x-4">
					{read && <ClassHighlights id={featured.id} />}{" "}
					{!expanded && options.length > 1 && (
						<button
							type="button"
							onClick={expand}
							className="min-h-11 text-sm underline underline-offset-4"
						>
							Comparar classes
						</button>
					)}
				</div>
			)}
			<ChoiceDetails
				category="classes"
				entry={detail}
				close={() => setDetail(undefined)}
			/>
		</div>
	);
}
type Survivor = NonNullable<Supplement["survivor"]>;
function DecisionList({
	category,
	options,
	value,
	onChange,
	survivor,
}: {
	category: "origins" | "trails";
	options: Entry[];
	value: string | null;
	onChange: (id: string | null) => void;
	survivor?: Survivor;
}) {
	const [search, setSearch] = useState("");
	const [entry, setEntry] = useState<Entry>();
	const reduced = useReducedMotion();
	const origin = category === "origins";
	const filtered = options.filter((o) =>
		o.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
	);
	return (
		<motion.div
			initial={reduced ? false : { y: 7, opacity: 0.5 }}
			animate={{ y: 0, opacity: 1 }}
			transition={{ duration: 0.22 }}
			className="space-y-3 pb-3"
		>
			{options.length > 0 && (
				<RpgInput
					label={origin ? "Buscar origem" : "Buscar trilha"}
					value={search}
					onChange={setSearch}
				/>
			)}
			{!filtered.length && (
				<p className="py-3 text-sm">
					{options.length
						? "Nenhum resultado. Tente outro nome."
						: "Nenhuma opção disponível nesta configuração."}
				</p>
			)}
			<div className="max-h-80 divide-y divide-(--edge) overflow-y-auto overscroll-contain">
				{filtered.map((o) => (
					<div className="flex flex-wrap items-center gap-x-2" key={o.id}>
						<button
							type="button"
							aria-pressed={value === o.id}
							onClick={() => onChange(o.id)}
							className="flex min-h-12 grow items-center gap-2 py-2 text-left font-semibold hover:text-(--accent) aria-pressed:text-(--accent)"
						>
							{value === o.id && <PiCheck />}
							{o.name}
						</button>
						{survivor ? (
							<details className="w-full text-sm">
								<summary className="cursor-pointer py-2">Habilidades</summary>
								{survivor.trails
									.find((t) => t.id === o.id)
									?.abilities.map((a) => (
										<p key={a.stage} className="mb-3">
											<strong>
												Estágio {a.stage} · {a.name}
											</strong>{" "}
											{a.effectText}
										</p>
									))}
							</details>
						) : (
							can("encyclopedia") && (
								<button
									type="button"
									onClick={() => setEntry(o)}
									aria-label={`Detalhes de ${o.name}`}
									className="flex min-h-11 items-center gap-1 text-sm text-(--accent)"
								>
									Detalhes <PiArrowUpRight />
								</button>
							)
						)}
					</div>
				))}
			</div>
			{!survivor && (
				<button
					type="button"
					className="min-h-11 text-sm underline underline-offset-4"
					onClick={() => onChange(null)}
				>
					Deixar sem {origin ? "origem" : "trilha"}
				</button>
			)}
			<ChoiceDetails
				category={category}
				entry={entry}
				close={() => setEntry(undefined)}
			/>
		</motion.div>
	);
}

export function CreationChoices({
	data,
	options,
	supplement,
	decision,
	assisted = false,
	assistedCreation,
	onChange,
}: {
	data: OrdemData;
	options: CreationContext["options"];
	supplement?: Supplement;
	decision?: Decision;
	assisted?: boolean;
	assistedCreation?: AssistedCreation | null;
	onChange: (d: OrdemData) => void;
}) {
	const survivor = data.progressionMode === "survivor";
	const classId = survivor ? data.survivorClassId : data.classId;
	const trailId = survivor ? data.survivorTrailId : data.trailId;
	const showTrail = (!survivor || (data.survivorStage ?? 1) >= 2) &&
		(!assisted || !!assistedCreation?.trailAvailable);
	const [open, setOpen] = useState<Decision | undefined>(
		decision ??
			(!classId
				? "class"
				: !data.originId
					? "origin"
					: showTrail && !trailId
						? "trail"
						: undefined),
	);
	const trails = survivor
		? (supplement?.survivor?.trails ?? [])
		: options.trails.filter((t) => t.classId === classId);
	const origins = options.origins;
	const details = supplement?.survivor;
	const [showSurvivor, setShowSurvivor] = useState(false);
	return (
		<div className="space-y-4">
			{survivor ? (
				<div className="space-y-3">
					<div className="relative h-48 overflow-hidden border border-(--edge)">
						<img
							alt=""
							src={classArt("sobrevivente")}
							className="size-full object-cover object-[50%_20%]"
						/>
						<h2 className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black to-transparent p-4 pt-14 font-serif text-2xl text-white">
							Sobrevivente · Estágio {data.survivorStage}
						</h2>
					</div>
					{details && can("encyclopedia") && (
						<>
							<button
								type="button"
								onClick={() => setShowSurvivor(true)}
								className="flex min-h-11 items-center gap-1 text-sm font-semibold text-(--accent)"
							>
								Conhecer classe <PiArrowUpRight />
							</button>
							<ChoiceDetails
								category="classes"
								entry={showSurvivor ? details : undefined}
								close={() => setShowSurvivor(false)}
							/>
						</>
					)}
					<p>
						{details?.trainedSkillsRule} {details?.proficiencyRule}
					</p>
					{details?.stages
						.filter((s) => s.stage <= (data.survivorStage ?? 1))
						.map((s) => (
							<details key={s.stage}>
								<summary className="cursor-pointer py-2">
									Estágio {s.stage} · {s.featureName}
								</summary>
								{s.effectText}
							</details>
						))}
				</div>
			) : (
				<ClassGallery
					options={options.classes}
					value={classId}
					expanded={open === "class" || !classId}
					expand={() => setOpen("class")}
					onChange={(id) => {
						onChange({
							...data,
							classId: id,
							trailId: id === data.classId ? data.trailId : null,
						});
						setOpen(data.originId ? (showTrail ? "trail" : undefined) : "origin");
					}}
				/>
			)}
			{assisted && assistedCreation && (
				<AutomaticPowersPreview powers={assistedCreation.automaticPowers} />
			)}
			{classId && assisted && !showTrail && (
				<p className="border-t border-(--edge) py-3 text-sm text-(--muted)" id="creation-trail">
					{assistedTrailAvailable(data.nex, data.progressionMode === "level-nex" ? data.level ?? 1 : null)
						? "Aguardando as opções de trilha atualizadas."
						: "Trilha desbloqueada a partir de NEX 10% ou nível 2 na progressão separada."}
				</p>
			)}
			{classId &&
				(["origin", "trail"] as const).map((key) => {
					const origin = key === "origin";
					if (!origin && !showTrail) return null;
					const list = origin ? origins : trails;
					const id = origin ? data.originId : trailId;
					return (
						<section
							id={`creation-${key}`}
							key={key}
							className="border-t border-(--edge)"
						>
							<button
								type="button"
								className="flex min-h-14 w-full items-center justify-between gap-3 text-left"
								aria-expanded={open === key}
								onClick={() => setOpen(open === key ? undefined : key)}
							>
								<span className="font-serif text-2xl">
									{origin ? "Origem" : "Trilha"}
								</span>
								<span className="text-sm text-(--accent)">
									{list.find((o) => o.id === id)?.name ??
										(open === key ? "Recolher" : "Escolher")}
								</span>
							</button>
							{open === key && (
								<DecisionList
									category={origin ? "origins" : "trails"}
									options={list}
									value={id}
									survivor={
										!origin && survivor ? (details ?? undefined) : undefined
									}
									onChange={(id) => {
										onChange(
											origin
												? { ...data, originId: id }
												: survivor
													? { ...data, survivorTrailId: id }
													: { ...data, trailId: id },
										);
										const next = origin && showTrail ? "trail" : key;
										setOpen(origin && showTrail ? "trail" : undefined);
										document
											.getElementById("creation-" + next)
											?.querySelector("button")
											?.focus({ preventScroll: true });
									}}
								/>
							)}
						</section>
					);
				})}
		</div>
	);
}
