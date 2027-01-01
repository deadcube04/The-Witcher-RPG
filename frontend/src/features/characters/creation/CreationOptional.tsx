import { useState } from "react";
import {
	RpgButton,
	RpgInput,
	RpgCheckbox,
	RpgNumber,
} from "@/components/primitives/RpgControls";
import { RpgSheetTabs } from "@/components/navigation/RpgSheetTabs";
import { AutomaticPowersPreview } from "@/features/characters/creation/AutomaticPowersPreview";
import { manualCreationPowers } from "@/features/characters/creation/assisted-creation";
import {
	inventoryKindLabel,
	ritualElementLabel,
} from "@/features/characters/ordem/content/content-options";
import {
	tabs,
	tabLabels,
	countSelected,
	type CreationContext,
	type Selections,
	type Tab,
	type Decision,
} from "@/features/characters/creation/model";

type Props = {
	context: CreationContext;
	value: Selections;
	onChange: (next: Selections, tab: Tab) => void;
	skip: (tab: Tab) => void;
	decision?: Decision;
};
type Option = CreationContext[Tab][number];
function summary(entry: Option): string {
	if ("element" in entry)
		return `${ritualElementLabel(entry.element)} · ${entry.circle}º círculo`;
	if ("kind" in entry)
		return `${inventoryKindLabel(entry.kind)} · Categoria ${entry.printedCategory ?? entry.category ?? "—"} · Espaços ${entry.exactSpaces ?? entry.spaces ?? "—"}`;
	return (
		[
			entry.prerequisiteText,
			entry.requiredProgression != null
				? `Progressão mínima ${entry.requiredProgression}%`
				: "",
		]
			.filter(Boolean)
			.join(" · ") || "Sem pré-requisito informado"
	);
}
function Detail({ entry }: { entry: Option }) {
	if ("effectText" in entry)
		return (
			<>
				<p>{entry.effectText}</p>
				<p>{entry.affinityEffect}</p>
			</>
		);
	if ("kind" in entry)
		return (
			<>
				<p>{entry.description}</p>
				<p>{entry.specialRule}</p>
				{entry.kind === "weapon" && (
					<p>
						{[
							entry.damageExpression,
							entry.damageType,
							entry.rangeText,
							entry.criticalThreshold &&
								`Crítico ${entry.criticalThreshold}/×${entry.criticalMultiplier}`,
							entry.ammunitionCapacity && `Munição ${entry.ammunitionCapacity}`,
						]
							.filter(Boolean)
							.join(" · ")}
					</p>
				)}
			</>
		);
	return (
		<>
			<p>
				{[
					entry.execution,
					entry.rangeText,
					entry.targetText,
					entry.areaText,
					entry.durationText,
					entry.resistanceText,
				]
					.filter(Boolean)
					.join(" · ")}
			</p>
			<p>{entry.description}</p>
			{entry.tiers &&
				Object.entries(entry.tiers).map(([name, tier]) => (
					<p key={name}>
						<strong className="capitalize">
							{name} · {tier.peCost} PE
						</strong>{" "}
						{tier.effect}{" "}
						{tier.rolls.map((r) => r.label + " " + r.expression).join(", ")}
					</p>
				))}
			{entry.versions.map((v) => (
				<p key={v.version}>
					<strong className="capitalize">{v.version}</strong>{" "}
					{v.additionalPeCost != null && `+${v.additionalPeCost} PE · `}
					{v.requiredCircle && `${v.requiredCircle}º círculo · `}
					{v.affinityRequired && "Afinidade · "}
					{v.effectText}
				</p>
			))}
		</>
	);
}
function Catalog({
	tab,
	context,
	value,
	onChange,
	skip,
}: Props & { tab: Tab }) {
	const [query, setQuery] = useState("");
	const [selected, setSelected] = useState(false);
	const [limit, setLimit] = useState(10);
	const has = (id: string) =>
		tab === "items"
			? value.items.some((i) => i.id === id)
			: value[tab].includes(id);
	const availablePowers = tab === "powers" && context.assistedCreation
		? new Set(manualCreationPowers(
			context.powers.map((power) => power.id),
			context.powers,
			context.assistedCreation.automaticPowers.map((power) => power.id),
		))
		: undefined;
	const entries = context[tab].filter(
		(e) =>
			(!availablePowers || availablePowers.has(e.id)) &&
			(!selected || has(e.id)) &&
			`${e.name} ${summary(e)}`
				.toLocaleLowerCase()
				.includes(query.trim().toLocaleLowerCase()),
	);
	return (
		<div className="space-y-3">
			{tab === "powers" && context.assistedCreation && (
				<AutomaticPowersPreview powers={context.assistedCreation.automaticPowers} />
			)}
			<RpgInput
				label={`Buscar em ${tabLabels[tab]}`}
				value={query}
				onChange={(q) => {
					setQuery(q);
					setLimit(10);
				}}
			/>
			<div className="flex flex-wrap items-center justify-between gap-x-2">
				<RpgCheckbox
					label="Só selecionados"
					checked={selected}
					onChange={setSelected}
				/>
				<button
					type="button"
					className="min-h-11 text-sm text-(--accent) underline underline-offset-4"
					onClick={() => skip(tab)}
				>
					Pular aba
				</button>
			</div>
			{!entries.length && (
				<p role="status">
					{context[tab].length
						? "Nenhum resultado para este filtro."
						: "Nenhuma opção disponível com as regras e a progressão atuais."}
				</p>
			)}
			<div className="divide-y divide-(--edge) border-y border-(--edge)">
				{entries.slice(0, limit).map((entry) => (
					<article
						aria-label={entry.name}
						key={entry.id}
						className="px-2 py-3 hover:bg-(--canvas)/40"
					>
						<div className="flex items-center gap-3">
							<div className="min-w-0 grow wrap-anywhere">
								<h3 className="font-serif text-xl font-semibold">
									{entry.name}
								</h3>
								<p className="text-xs leading-5 text-(--muted)">
									{summary(entry)}
								</p>
							</div>
							{tab === "items" ? (
								<div className="w-24 shrink-0">
									<RpgNumber
										label="Quantidade"
										value={
											value.items.find((i) => i.id === entry.id)?.quantity ?? 0
										}
										min={0}
										max={999}
										onChange={(quantity) =>
											onChange(
												{
													...value,
													items: [
														...value.items.filter((i) => i.id !== entry.id),
														...(quantity > 0
															? [{ id: entry.id, quantity }]
															: []),
													],
												},
												tab,
											)
										}
									/>
								</div>
							) : (
								<button
									type="button"
									aria-pressed={has(entry.id)}
									aria-label={`${has(entry.id) ? "Remover" : "Adicionar"} ${entry.name}`}
									className="min-h-11 shrink-0 text-sm font-semibold text-(--accent) underline underline-offset-4"
									onClick={() =>
										onChange(
											{
												...value,
												[tab]: has(entry.id)
													? value[tab].filter((id) => id !== entry.id)
													: [...value[tab], entry.id],
											},
											tab,
										)
									}
								>
									{has(entry.id) ? "Remover" : "Adicionar"}
								</button>
							)}
						</div>
						<details className="space-y-2 text-sm leading-6 whitespace-pre-line">
							<summary className="cursor-pointer py-2 text-(--muted)">
								Detalhes
							</summary>
							<Detail entry={entry} />
						</details>
					</article>
				))}
			</div>
			{entries.length > limit && (
				<RpgButton secondary onClick={() => setLimit(limit + 10)}>
					Mostrar mais
				</RpgButton>
			)}
		</div>
	);
}
export function CreationOptional(props: Props) {
	const [tab, setTab] = useState<Tab>(
		tabs.find((t) => t === props.decision) ?? "powers",
	);
	return (
		<RpgSheetTabs
			activeKey={tab}
			onChange={(key) => {
				const next = tabs.find((t) => t === key);
				if (next) setTab(next);
			}}
			items={tabs.map((key) => ({
				key,
				label: `${tabLabels[key]} (${countSelected(props.value, key)})`,
				children: (
					<Catalog
						{...props}
						tab={key}
						skip={(key) => {
							props.skip(key);
							const next = tabs[tabs.indexOf(key) + 1];
							if (next) setTab(next);
						}}
					/>
				),
			}))}
		/>
	);
}
