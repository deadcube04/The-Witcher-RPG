import { NexusAttackIcon } from "@/components/primitives/NexusFieldIcon";
import { can } from "@/shared/api/access";
import { useState } from "react";
import { RpgButton, RpgInput } from "@/components/primitives/RpgControls";
import type { CharacterAttack } from "@/shared/contracts/ordem-attack";
import { parseDiceExpression } from "@/features/dice/roll";
import { formatSkillTest } from "@/features/characters/skill-test";

function AttackMetric({
	label,
	value,
	onRoll,
	rollLabel,
	secondary,
}: {
	label: string;
	value: string;
	onRoll?: () => void;
	rollLabel?: string;
	secondary?: string;
}) {
	return (
		<div className="min-w-0">
			<span className="block font-mono text-[0.65rem] uppercase tracking-wide text-(--muted) @min-[52rem]:sr-only">
				{label}
			</span>
			{onRoll ? (
				<button
					type="button"
					aria-label={rollLabel}
					title={rollLabel}
					onClick={onRoll}
					className="flex min-h-11 w-full min-w-0 flex-wrap items-center gap-x-2 border border-(--accent)/60 bg-(--accent)/10 px-2 py-1 text-left hover:bg-(--accent) hover:text-(--on-accent) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
				>
					<span className="font-mono text-sm font-semibold wrap-anywhere">
						{value}
					</span>
					<span className="text-xs underline underline-offset-2">Rolar</span>
				</button>
			) : (
				<span className="block py-1 font-mono text-sm font-semibold wrap-anywhere">
					{value}
				</span>
			)}
			{secondary && (
				<span className="mt-1 block text-xs text-(--muted) wrap-anywhere">
					{secondary}
				</span>
			)}
		</div>
	);
}

export function AttackCard({
	attack,
	trainingBonus,
	expanded,
	pending,
	onToggle,
	onRoll,
	onTestRoll,
	onNotesChange,
	onEditDefinition,
	onRemove,
}: {
	attack: CharacterAttack;
	trainingBonus?: number;
	expanded: boolean;
	pending: boolean;
	onToggle: () => void;
	onRoll: (label: string, expression: string) => void;
	onTestRoll: () => void;
	onNotesChange: (notes: string) => void;
	onEditDefinition: () => void;
	onRemove: () => void;
}) {
	const [notes, setNotes] = useState(attack.entry.notes);
	const definition = attack.definition;
	const testExpression = definition.testExpression ?? "";
	const rollTest = attack.test
		? onTestRoll
		: testExpression && parseDiceExpression(testExpression)
			? () => onRoll(`Ataque · ${definition.name}`, testExpression)
			: undefined;
	const rollDamage = parseDiceExpression(definition.damageExpression)
		? () => onRoll(`Dano · ${definition.name}`, definition.damageExpression)
		: undefined;
	const detailsId = `attack-${attack.entry.id}-details`;
	return (
		<article
			className={`min-w-0 border-b border-(--edge)/70 ${expanded ? "bg-(--surface)/80" : ""}`}
		>
			<div className="grid grid-cols-2 items-start gap-x-3 gap-y-2 px-3 py-3 @min-[52rem]:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,.65fr)_3rem] @min-[52rem]:items-center">
				<div className="col-span-2 flex min-w-0 items-start gap-3 @min-[52rem]:col-span-1">
					<span className="grid size-11 shrink-0 place-items-center border border-(--edge) text-xl text-(--accent)">
						<NexusAttackIcon aria-hidden="true" />
					</span>
					<div className="min-w-0">
						<h3 className="font-serif text-xl leading-tight font-semibold wrap-anywhere">
							{definition.name}
						</h3>
						<p className="mt-1 text-xs text-(--muted) wrap-anywhere">
							{attack.sourceInventory?.name ?? "Ataque independente"} ·{" "}
							{definition.source.kind === "official" ? "Oficial" : "Homebrew"}
						</p>
					</div>
				</div>
				<AttackMetric
					label="Teste"
					value={
						attack.test
							? formatSkillTest(attack.test, trainingBonus)
							: testExpression || "Não cadastrado"
					}
					onRoll={rollTest}
					rollLabel={`Rolar ataque de ${definition.name}`}
					secondary={definition.skillName || "Ataque"}
				/>
				<AttackMetric
					label={
						definition.additionalDamage?.length
							? `Dano · ${definition.damageType}`
							: "Dano"
					}
					value={definition.damageExpression}
					onRoll={rollDamage}
					rollLabel={`Rolar dano de ${definition.name}`}
					secondary={
						definition.criticalThreshold && definition.criticalMultiplier
							? `Crítico ${definition.criticalThreshold}/x${definition.criticalMultiplier}`
							: "Crítico não cadastrado"
					}
				/>
				<div className="min-w-0">
					<span className="block font-mono text-[0.65rem] uppercase tracking-wide text-(--muted) @min-[52rem]:sr-only">
						Alcance
					</span>
					<p className="pt-1 text-sm wrap-anywhere">
						{definition.rangeText || "—"}
					</p>
				</div>
				<button
					type="button"
					onClick={onToggle}
					aria-expanded={expanded}
					aria-controls={detailsId}
					aria-label={`${expanded ? "Recolher" : "Expandir"} ${definition.name}`}
					title={expanded ? "Recolher detalhes" : "Expandir detalhes"}
					className="min-h-11 self-end justify-self-end border border-(--edge) px-3 text-sm font-semibold hover:border-(--accent) hover:text-(--accent) focus-visible:outline-2 focus-visible:outline-(--accent) @min-[52rem]:size-11 @min-[52rem]:self-center @min-[52rem]:px-0"
				>
					<span className="@min-[52rem]:sr-only">
						{expanded ? "Recolher" : "Detalhes"}
					</span>
					<span
						aria-hidden="true"
						className="hidden text-xl @min-[52rem]:inline"
					>
						{expanded ? "−" : "+"}
					</span>
				</button>
			</div>
			<div
				id={detailsId}
				hidden={!expanded}
				className="space-y-4 border-t border-(--edge)/60 px-4 py-4 @min-[36rem]:px-5"
			>
				<p className="max-w-[70ch] text-sm leading-6 text-(--ink)">
					{definition.description || "Sem descrição."}
				</p>
				{Boolean(definition.additionalDamage?.length) && (
					<section className="space-y-2">
						<h4 className="text-sm font-semibold">
							Danos adicionais (role separadamente)
						</h4>
						<div className="grid gap-2 sm:grid-cols-2">
							{definition.additionalDamage?.map((component, index) => (
								<AttackMetric
									key={index}
									label={component.damageType}
									value={component.expression}
									rollLabel={`Rolar dano de ${component.damageType}`}
									onRoll={
										parseDiceExpression(component.expression)
											? () =>
													onRoll(
														`Dano ${component.damageType} · ${definition.name}`,
														component.expression,
													)
											: undefined
									}
								/>
							))}
						</div>
					</section>
				)}
				<dl className="grid gap-3 text-sm sm:grid-cols-2">
					<div>
						<dt className="font-mono text-xs uppercase text-(--muted)">
							Perícia
						</dt>
						<dd>{definition.skillName}</dd>
					</div>
					<div>
						<dt className="font-mono text-xs uppercase text-(--muted)">
							Tipo de dano
						</dt>
						<dd>
							{[
								definition.damageType,
								...(definition.additionalDamage ?? []).map(
									(component) => component.damageType,
								),
							]
								.filter(Boolean)
								.join(" + ") || "-"}
						</dd>
					</div>
					<div>
						<dt className="font-mono text-xs uppercase text-(--muted)">
							Alcance
						</dt>
						<dd>{definition.rangeText || "-"}</dd>
					</div>
					<div>
						<dt className="font-mono text-xs uppercase text-(--muted)">
							Arma vinculada
						</dt>
						<dd>{attack.sourceInventory?.name ?? "Nenhuma"}</dd>
					</div>
				</dl>
				{definition.special ? (
					<p className="border-y border-(--edge) py-3 text-sm">
						{definition.special}
					</p>
				) : null}
				<RpgInput
					label="Notas da ficha"
					value={notes}
					onChange={setNotes}
					onBlur={() => {
						if (notes !== attack.entry.notes) onNotesChange(notes);
					}}
					multiline
					disabled={pending}
				/>
				<div className="flex flex-wrap gap-3 border-t border-(--edge) pt-4">
					{can("homebrew") && !definition.additionalDamage?.length && (
						<RpgButton secondary disabled={pending} onClick={onEditDefinition}>
							{definition.source.kind === "official"
								? "Duplicar como homebrew"
								: "Editar homebrew"}
						</RpgButton>
					)}
					<RpgButton danger disabled={pending} onClick={onRemove}>
						Remover da ficha
					</RpgButton>
				</div>
			</div>
		</article>
	);
}
