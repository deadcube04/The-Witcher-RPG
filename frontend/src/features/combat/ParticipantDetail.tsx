import { ArchiveImage } from "@/components/media/ArchiveImage";
import {
	NexusAttackIcon,
	NexusRitualIcon,
} from "@/components/primitives/NexusFieldIcon";
import { useParams } from "@tanstack/react-router";
function useAgentRef(id: string) {
	const { campaignId = "" } = useParams({ strict: false });
	return sheetRef(id, campaignId);
}
import { sheetRef } from "@/shared/api/sheet-path";
import { useQuery } from "@tanstack/react-query";
import { RpgSheetTabs } from "@/components/navigation/RpgSheetTabs";
import { CombatVital } from "@/features/combat/CombatVital";
import {
	PiLightning,
	PiHeart,
	PiDrop,
	PiShieldCheck,
	PiFootprints,
} from "react-icons/pi";
import {
	primaryElementKey,
	elementVisuals,
} from "@/features/bestiary/element-visuals";
import { displayImage } from "@/shared/lib/display-image";
import type { Send } from "@/features/combat/useCombatCommand";
import { RpgButton } from "@/components/primitives/RpgControls";
import { queries } from "@/shared/api/queries";
import type { Unit } from "@/shared/contracts/combat";
import type { OrdemRitualDefinition } from "@/shared/contracts/ordem-ritual";
import {
	makeAction,
	attackDamageDraft,
	damagePart,
	makeAdjustment,
	type Open,
} from "@/features/combat/draft";
import { threatQuery } from "@/features/combat/queries";
type Props = { p: Unit; open: Open; disabled: boolean };
function Ritual({
	p,
	open,
	disabled,
	d,
	id,
}: Props & { d: OrdemRitualDefinition; id: string }) {
	return (
		<details className="border-b border-(--edge) py-3">
			<summary className="cursor-pointer font-semibold">
				{d.name} · {d.circle}º círculo
			</summary>
			<p className="whitespace-pre-line py-2">{d.description}</p>
			{(["normal", "discente", "verdadeiro"] as const).map((version) => {
				const tier = d.tiers?.[version],
					v = d.versions.find((t) => t.version === version);
				if (!tier && !v && version !== "normal") return null;
				const text = tier?.effect ?? v?.effectText ?? d.description;
				const cost = tier
					? `${tier.peCost} PE`
					: v?.additionalPeCost != null
						? `+${v.additionalPeCost} PE`
						: "Custo não informado";
				return (
					<div className="space-y-2 py-3" key={version}>
						<p>{text}</p>
						<RpgButton
							disabled={disabled}
							onClick={() =>
								open({
									action: makeAction(p, "ritual", {
										name: d.name,
										version,
										referenceId: id,
										parts:
											tier?.rolls.map((r) =>
												damagePart(r.expression, r.label),
											) ?? [],
									}),
									note: cost + " · " + text,
								})
							}
						>
							<NexusRitualIcon /> Conjurar · {version} · {cost}
						</RpgButton>
					</div>
				);
			})}
		</details>
	);
}
function AgentActions({ p, open, disabled }: Props) {
	const ref = useAgentRef(p.referenceId);
	const attacks = useQuery(queries.attacks(ref));
	const skills = useQuery(queries.skills(ref));
	if (attacks.isPending) return <p>Carregando ataques…</p>;
	if (attacks.isError || skills.isError)
		return (
			<RpgButton
				secondary
				onClick={() => {
					void attacks.refetch();
					void skills.refetch();
				}}
			>
				Recarregar ataques e perícias
			</RpgButton>
		);
	return attacks.data.length ? (
		attacks.data.map(({ entry, definition: d, test }) => {
			const damage = attackDamageDraft(d);
			const skill = skills.data?.find((s) =>
				d.skillId
					? s.id === d.skillId
					: s.name.toLowerCase() === (d.skillName || "Luta").toLowerCase(),
			);
			const attribute =
				skill?.attributeSlug ??
				(d.skillName === "Pontaria" ? "Agilidade" : "Força");
			return (
				<article
					key={entry.id}
					className="space-y-2 border-b border-(--edge) py-3"
				>
					<h4 className="font-serif text-xl">{d.name}</h4>
					<p>
						{attribute} · {skill?.name || d.skillName || "Luta"} ·{" "}
						{damage.summary} ·{" "}
						{d.criticalThreshold ?? "?"}/×{d.criticalMultiplier ?? "?"}
					</p>
					<p>
						{d.description} {d.special} {entry.notes}
					</p>
					<RpgButton
						disabled={disabled || skills.isPending}
						onClick={() =>
							open({
								action: makeAction(p, "attack", {
									referenceId: entry.id,
									name: d.name,
									attribute,
									skill: skill?.name || d.skillName || "Luta",
									bonus: test?.bonus ?? skill?.bonus ?? 0,
									diceCount: test?.diceCount ?? skill?.diceCount ?? 1,
									threshold: d.criticalThreshold ?? 20,
									multiplier: d.criticalMultiplier ?? 2,
									parts: damage.parts,
								}),
								note: [
									d.testExpression,
									damage.summary,
									d.special,
									d.additionalDamage?.length
										? "Role cada parcela separadamente. O multiplicador do painel afeta todas; se o crítico variar por parcela, use multiplicador 1 e informe os totais já ajustados antes das defesas, zerando o bônus fixo de cada parcela caso já esteja incluído."
										: undefined,
								]
									.filter(Boolean)
									.join(" · "),
							})
						}
					>
						<NexusAttackIcon /> Atacar
					</RpgButton>
				</article>
			);
		})
	) : (
		<p>Nenhuma arma vinculada.</p>
	);
}
function AgentRituals(props: Props) {
	const rituals = useQuery(queries.rituals(useAgentRef(props.p.referenceId)));
	if (rituals.isPending) return <p>Carregando rituais…</p>;
	if (rituals.isError)
		return (
			<RpgButton secondary onClick={() => void rituals.refetch()}>
				Recarregar rituais
			</RpgButton>
		);
	return rituals.data.length ? (
		rituals.data.map((r) => (
			<Ritual {...props} key={r.entry.id} d={r.definition} id={r.entry.id} />
		))
	) : (
		<p>Sem rituais vinculados.</p>
	);
}
export function ParticipantDetail({
	p,
	open,
	disabled,
	send,
}: Props & { send: Send }) {
	const agent = p.kind === "agent";
	const sheet = useQuery({
		...queries.character(useAgentRef(p.referenceId)),
		enabled: agent,
	});
	const threat = useQuery(
		threatQuery(p.kind === "threat" ? p.referenceId : ""),
	);
	const creature = threat.data?.creature;
	const data = sheet.data?.systemData;
	const stats =
		data?.kind === "ordem-paranormal" ? data.attributes : creature?.stats;
	const locked = disabled || p.withdrawn;
	const props = { p, open, disabled: locked };
	const key = creature && primaryElementKey(creature.elements);
	const image = displayImage(creature?.imageUrl ?? sheet.data?.imageUrl);
	const kind = p.npc
		? "NPC"
		: agent
			? "Agente"
			: p.kind === "threat"
				? "Ameaça"
				: "NPC";
	const descriptor = [
		kind,
		creature?.elements.map((el) => el.name).join(" / "),
		creature?.size,
		creature?.challengeValue != null ? "VD " + creature.challengeValue : "",
		data?.kind === "ordem-paranormal" ? "NEX " + data.nex + "%" : "",
	]
		.filter(Boolean)
		.join(" · ");
	const buttons =
		"inline-flex min-h-11 items-center justify-center gap-2 border border-(--edge) px-2 text-sm font-semibold hover:border-(--accent) hover:bg-(--surface-raised) disabled:opacity-45 [&_svg]:text-lg";
	return (
		<section className="@container min-w-0">
			<div className="relative isolate flex min-h-32 items-center overflow-hidden border-b-2 border-(--edge) bg-[color:var(--archive-dossier,#151311)] px-5 py-5 @min-[34rem]:min-h-36 @min-[34rem]:px-7">
				<ArchiveImage
					className="absolute inset-0 -z-20 size-full object-cover object-center"
					src={
						key
							? elementVisuals[key].art
							: "/textures/nexus-archive-header.webp"
					}
					alt=""
				/>
				<div className="absolute inset-0 -z-10 bg-linear-to-r from-black/90 via-black/65 to-black/20" />
				<div className="min-w-0 flex-1 text-[color:var(--archive-photo-ink,#f7ecd8)]">
					<h2 className="font-serif text-3xl font-semibold leading-tight wrap-anywhere @min-[32rem]:text-4xl">
						{p.name}
					</h2>
					<p className="mt-1 font-serif text-lg italic text-[color:var(--archive-photo-muted,#e3cdb0)]">
						{descriptor}
					</p>
					{p.withdrawn && <p>Fora da ordem</p>}
				</div>
				{image && (
					<img
						src={image}
						alt=""
						className="max-h-36 w-1/4 object-contain"
						onError={(event) => {
							event.currentTarget.hidden = true;
						}}
					/>
				)}
			</div>
			<div className="space-y-4 border-b border-(--edge) p-4 @min-[32rem]:p-5">
				{(["PV", "PE", "SAN", "PD"] as const).map((resource) => (
					<CombatVital
						key={resource}
						{...{ resource, p, send }}
						disabled={locked}
					/>
				))}
				<div className="grid grid-cols-2 gap-2 @min-[32rem]:grid-cols-[1.5fr_1fr_1fr_1.3fr]">
					<button
						type="button"
						className={
							buttons +
							" border-transparent! bg-(--accent) text-(--on-accent) hover:bg-(--accent)/85"
						}
						disabled={locked}
						onClick={() => open({ action: makeAction(p, "attack") })}
					>
						<NexusAttackIcon />
						Ataque manual
					</button>
					<button
						type="button"
						className={buttons}
						disabled={locked}
						onClick={() => open(makeAdjustment(p, "PV", "damage"))}
					>
						<PiDrop className="text-(--danger)" />
						Dano
					</button>
					<button
						type="button"
						className={buttons}
						disabled={locked}
						onClick={() => open(makeAdjustment(p, "PV", "heal"))}
					>
						<PiHeart className="text-(--success)" />
						Cura
					</button>
					<button
						type="button"
						className={buttons}
						disabled={locked}
						onClick={() => open({ action: makeAction(p, "ability") })}
					>
						<PiLightning />
						Habilidade
					</button>
				</div>
			</div>
			{(agent && sheet.isPending) ||
			(p.kind === "threat" && threat.isPending) ? (
				<p>Consultando ficha…</p>
			) : null}
			{(sheet.isError || threat.isError) && (
				<RpgButton
					secondary
					onClick={() => void (agent ? sheet : threat).refetch()}
				>
					Recarregar ficha
				</RpgButton>
			)}
			<div className="px-3 pb-4 @min-[32rem]:px-5 [&_.ant-tabs-tab-btn]:hover:text-(--accent)!">
				<RpgSheetTabs
					secondary
					items={[
						{
							key: "general",
							label: "Estatísticas",
							children: (
								<div className="space-y-3">
									{stats ? (
										<dl
											aria-label="Atributos"
											className="grid grid-cols-5 divide-x divide-(--edge)/55 py-1 text-center"
										>
											{(
												[
													["FOR", stats.strength],
													["AGI", stats.agility],
													["INT", stats.intellect],
													["PRE", stats.presence],
													["VIG", stats.vigor],
												] as const
											).map(([label, value]) => (
												<div key={label}>
													<dt className="text-xs font-semibold text-(--muted)">
														{label}
													</dt>
													<dd className="mt-1 font-mono text-xl font-semibold">
														{value ?? "—"}
													</dd>
												</div>
											))}
										</dl>
									) : (
										<p>Não informado</p>
									)}
									{data?.kind === "ordem-paranormal" && (
										<p>
											NEX {data.nex}% · Limite de PE {data.peLimit}
										</p>
									)}
									{creature && (
										<>
											<div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-(--edge)/60 py-3 text-sm">
												<span className="inline-flex items-center gap-2">
													<PiShieldCheck
														size={20}
														className="text-(--accent)"
													/>
													Defesa{" "}
													<strong>
														{creature.stats.defense ?? "Não informado"}
													</strong>
												</span>
												<span className="inline-flex items-center gap-2">
													<PiFootprints size={20} className="text-(--accent)" />
													Deslocamento{" "}
													<strong>
														{creature.movement ?? "Não informado"}
													</strong>
												</span>
											</div>
											<dl className="grid gap-2 text-sm leading-6">
												{(
													[
														[
															"Resistências",
															creature.resistancesText,
															"RESISTANCE",
														],
														["Imunidades", creature.immunitiesText, "IMMUNITY"],
														[
															"Vulnerabilidades",
															creature.vulnerabilitiesText,
															"VULNERABILITY",
														],
													] as const
												).map(([label, text, type]) => (
													<div
														key={label}
														className="grid gap-1 @min-[28rem]:grid-cols-[9rem_minmax(0,1fr)]"
													>
														<dt className="text-(--muted)">{label}</dt>
														<dd>
															{text ||
																creature.defenseTraits
																	.filter((d) => d.type === type)
																	.map((d) =>
																		[d.name, d.valueText]
																			.filter(Boolean)
																			.join(" "),
																	)
																	.join(", ") ||
																"Não informado"}
														</dd>
													</div>
												))}
											</dl>
											{creature.abilities.map((v) => (
												<details key={v.id}>
													<summary className="cursor-pointer">{v.name}</summary>
													<p>{v.effectSummary ?? "Não informado"}</p>
													<RpgButton
														disabled={locked}
														onClick={() =>
															open({
																action: makeAction(p, "ability", {
																	name: v.name,
																	referenceId: v.id,
																}),
																note: v.effectSummary ?? "",
															})
														}
													>
														Usar habilidade
													</RpgButton>
												</details>
											))}
										</>
									)}
								</div>
							),
						},
						{
							key: "attacks",
							label: "Ataques",
							children: agent ? (
								<AgentActions {...props} />
							) : creature?.actions.length ? (
								creature.actions.map((a) => {
									const critical = /(\d+)\s*\/?\s*[x×](\d+)/i.exec(
										a.critical ?? "",
									);
									const roll = /^(\d+)d20\s*([+-]\s*\d+)?$/i.exec(
										a.testExpression ?? "",
									);
									return (
										<article
											key={a.id}
											className="space-y-2 border-b border-(--edge) py-3"
										>
											<h4 className="font-semibold">{a.name}</h4>
											<p>{a.description ?? "Não informado"}</p>
											<p>
												Teste {a.testExpression ?? "Não informado"} · Dano{" "}
												{a.damageExpression ?? "Não informado"} · Crítico{" "}
												{a.critical ?? "Não informado"}
											</p>
											<RpgButton
												disabled={locked}
												onClick={() =>
													open({
														action: makeAction(p, "attack", {
															referenceId: a.id,
															name: a.name,
															diceCount: Number(roll?.[1] ?? 1),
															bonus: Number(roll?.[2]?.replace(/\s/g, "") ?? 0),
															threshold: Number(critical?.[1] ?? 20),
															multiplier: Number(critical?.[2] ?? 2),
															parts: [
																damagePart(
																	a.damageExpression ?? "",
																	a.damageType ?? "Dano",
																),
															],
														}),
														note: [
															a.description,
															a.testExpression,
															a.damageExpression,
															a.critical,
														]
															.filter(Boolean)
															.join(" · "),
													})
												}
											>
												<NexusAttackIcon /> Atacar
											</RpgButton>
										</article>
									);
								})
							) : (
								<p>Não informado. Use o ataque manual.</p>
							),
						},
						{
							key: "rituals",
							label: "Rituais",
							children: agent ? (
								<AgentRituals {...props} />
							) : (
								<p>Não informado. Consulte as habilidades da unidade.</p>
							),
						},
					]}
				/>
			</div>
		</section>
	);
}
