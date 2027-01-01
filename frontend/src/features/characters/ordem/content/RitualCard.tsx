import { can } from "@/shared/api/access";
import { useState } from "react";
import type { IconType } from "react-icons";
import {
	PiDropThin,
	PiEyeThin,
	PiGhostThin,
	PiLightningThin,
	PiSpiralThin,
} from "react-icons/pi";
import { RpgButton, RpgInput } from "@/components/primitives/RpgControls";
import type {
	CharacterRitual,
	RitualElement,
	RitualTier,
} from "@/shared/contracts/ordem-ritual";
import { parseDiceExpression } from "@/features/dice/roll";

const elementDetails: Record<
	RitualElement,
	{ label: string; icon: IconType; classes: string }
> = {
	blood: {
		label: "Sangue",
		icon: PiDropThin,
		classes: "text-[#ed938b] [[data-color-mode=light]_&]:text-[#913a35]",
	},
	death: {
		label: "Morte",
		icon: PiSpiralThin,
		classes: "text-[#d0c69f] [[data-color-mode=light]_&]:text-[#655b38]",
	},
	knowledge: {
		label: "Conhecimento",
		icon: PiEyeThin,
		classes: "text-[#e9c47c] [[data-color-mode=light]_&]:text-[#795518]",
	},
	energy: {
		label: "Energia",
		icon: PiLightningThin,
		classes: "text-[#d3a6e6] [[data-color-mode=light]_&]:text-[#733b8f]",
	},
	fear: {
		label: "Medo",
		icon: PiGhostThin,
		classes: "text-[#b9d1df] [[data-color-mode=light]_&]:text-[#376579]",
	},
};

function RitualIdentity({
	ritual,
	detail = false,
}: {
	ritual: CharacterRitual;
	detail?: boolean;
}) {
	const definition = ritual.definition;
	const element = elementDetails[definition.element];
	const elements = definition.elements ?? [definition.element];
	return (
		<>
			<div className="flex shrink-0 flex-wrap gap-1">
				{elements.map((key) => {
					const Icon = elementDetails[key].icon;
					return (
						<Icon
							key={key}
							aria-hidden="true"
							className={`size-7 shrink-0 ${elementDetails[key].classes}`}
						/>
					);
				})}
			</div>
			<div className="min-w-0 flex-1">
				{detail ? (
					<h4
						id="ritual-detail-heading"
						className="wrap-anywhere font-serif text-2xl font-semibold leading-tight"
					>
						{definition.name}
					</h4>
				) : (
					<span className="block wrap-anywhere font-serif text-xl font-semibold leading-tight">
						{definition.name}
					</span>
				)}
				<span
					className={`block text-sm leading-5 ${detail ? element.classes : "text-(--muted)"}`}
				>
					{elements.map((key) => elementDetails[key].label).join(" + ")} ·{" "}
					{definition.circle}º círculo
				</span>
			</div>
			<span className="shrink-0 border border-(--edge) bg-(--surface-raised) px-2 py-1 text-xs font-medium text-(--ink)">
				{definition.source.kind === "official" ? "Oficial" : "Homebrew"}
			</span>
		</>
	);
}

export function RitualListItem({
	ritual,
	selected,
	onSelect,
}: {
	ritual: CharacterRitual;
	selected: boolean;
	onSelect: () => void;
}) {
	return (
		<button
			type="button"
			aria-pressed={selected}
			aria-controls="ritual-detail"
			onClick={onSelect}
			className={`flex w-full min-w-0 items-center gap-3 border px-3 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) ${selected ? "border-(--accent) bg-[color:color-mix(in_srgb,var(--accent)_15%,var(--surface))]" : "border-(--edge) bg-(--surface) hover:border-(--accent)"}`}
		>
			<RitualIdentity ritual={ritual} />
		</button>
	);
}

function TierSummary({
	label,
	tier,
	onRoll,
	ritualName,
}: {
	label: string;
	tier: RitualTier;
	onRoll: (label: string, expression: string) => void;
	ritualName: string;
}) {
	const roll = tier.rolls[0];
	return (
		<div className="flex flex-wrap items-center justify-start gap-3">
			<h5 className="border border-(--edge) bg-(--surface) px-2 py-1 font-serif text-base font-semibold">
				{label}
			</h5>
			<span className="font-mono text-sm font-semibold tabular-nums">
				{tier.peCost} PE
			</span>
			{roll && parseDiceExpression(roll.expression) ? (
				<button
					type="button"
					aria-label={`Rolar ${label}: ${roll.expression}`}
					onClick={() => onRoll(`${ritualName} — ${label}`, roll.expression)}
					className="min-h-10 border border-(--edge) bg-(--surface) px-3 font-mono text-sm hover:border-(--accent) focus-visible:outline-2"
				>
					{roll.expression}
				</button>
			) : (
				<span className="text-sm text-(--muted)">
					{roll?.expression ?? "Efeito"}
				</span>
			)}
		</div>
	);
}

export function RitualCard({
	ritual,
	pending,
	onRoll,
	onNotesChange,
	onEditDefinition,
	onRemove,
}: {
	ritual: CharacterRitual;
	pending: boolean;
	onRoll: (label: string, expression: string) => void;
	onNotesChange: (notes: string) => void;
	onEditDefinition: () => void;
	onRemove: () => void;
}) {
	const [notes, setNotes] = useState(ritual.entry.notes);
	const definition = ritual.definition;
	return (
		<article className="@container flex min-w-0 flex-col gap-3">
			<header className="flex min-w-0 items-center gap-3 border-b border-(--edge) pb-3">
				<RitualIdentity ritual={ritual} detail />
			</header>
			<dl className="grid grid-cols-2 gap-px border border-(--edge) bg-(--edge) text-sm @min-[24rem]:grid-cols-3 @min-[38rem]:grid-cols-6 [&>div]:min-w-0 [&>div]:bg-(--surface) [&>div]:px-2 [&>div]:py-2.5 [&_dd]:mt-0.5 [&_dd]:wrap-anywhere">
				<div>
					<dt className="text-[11px] font-semibold uppercase tracking-wide text-(--muted)">
						Execução
					</dt>
					<dd>{definition.execution || "—"}</dd>
				</div>
				<div>
					<dt className="text-[11px] font-semibold uppercase tracking-wide text-(--muted)">
						Alcance
					</dt>
					<dd>{definition.rangeText || "—"}</dd>
				</div>
				<div>
					<dt className="text-[11px] font-semibold uppercase tracking-wide text-(--muted)">
						Alvo
					</dt>
					<dd>{definition.targetText || "—"}</dd>
				</div>
				<div>
					<dt className="text-[11px] font-semibold uppercase tracking-wide text-(--muted)">
						Área
					</dt>
					<dd>{definition.areaText || "—"}</dd>
				</div>
				<div>
					<dt className="text-[11px] font-semibold uppercase tracking-wide text-(--muted)">
						Duração
					</dt>
					<dd>{definition.durationText || "—"}</dd>
				</div>
				<div>
					<dt className="text-[11px] font-semibold uppercase tracking-wide text-(--muted)">
						Resistência
					</dt>
					<dd>{definition.resistanceText || "—"}</dd>
				</div>
			</dl>
			<p className="whitespace-pre-wrap wrap-anywhere text-sm leading-6 text-(--ink)">
				{definition.description || "Sem descrição."}
			</p>
			<div className="space-y-2">
				{!definition.tiers && definition.versions.length > 0 && (
					<p className="text-xs text-(--muted)">
						{definition.versions.length} versões publicadas
					</p>
				)}
				{definition.tiers ? (
					(["normal", "discente", "verdadeiro"] as const).map((key) => {
						const tier = definition.tiers?.[key];
						if (!tier) return null;
						return (
							<section
								key={key}
								className="space-y-2 border border-(--edge) bg-(--surface-raised)/75 p-3"
							>
								<TierSummary
									label={key.charAt(0).toUpperCase() + key.slice(1)}
									tier={tier}
									ritualName={definition.name}
									onRoll={onRoll}
								/>
								<p className="whitespace-pre-wrap wrap-anywhere text-sm leading-6 text-(--ink)">
									{tier.effect}
								</p>
								<div className="flex flex-wrap gap-2">
									{tier.rolls.map((roll) => (
										<button
											key={`${roll.label}-${roll.expression}`}
											type="button"
											disabled={!parseDiceExpression(roll.expression)}
											onClick={() =>
												onRoll(
													`${definition.name} · ${roll.label}`,
													roll.expression,
												)
											}
											className="min-h-10 rounded-sm border border-(--edge) px-3 py-2 font-mono text-xs hover:border-(--accent) focus-visible:outline-2 focus-visible:outline-(--accent) disabled:cursor-not-allowed disabled:opacity-50"
										>
											{roll.label}: {roll.expression}
										</button>
									))}
								</div>
							</section>
						);
					})
				) : definition.versions.length > 0 ? (
					definition.versions.map((version) => (
						<section
							key={version.version}
							className="space-y-2 border border-(--edge) bg-(--surface-raised)/75 p-3"
						>
							<h4 className="inline-block border border-(--edge)/70 bg-(--surface) px-2 py-1 font-serif text-base font-semibold capitalize">
								{version.version} · p. {version.sourcePage}
							</h4>
							<p className="text-xs leading-5 text-(--muted)">
								{version.version === "normal" && definition.peCost != null
									? `${definition.peCost} PE`
									: version.additionalPeCost === null
										? "Custo adicional não informado"
										: `+${version.additionalPeCost} PE`}
								{version.requiredCircle !== null
									? ` · exige ${version.requiredCircle}º círculo`
									: ""}
								{version.affinityRequired
									? ` · requer afinidade${(definition.elements?.length ?? 0) > 1 ? " com todos os elementos" : ""}`
									: ""}
							</p>
							<p className="whitespace-pre-wrap wrap-anywhere text-sm leading-6">
								{version.effectText}
							</p>
						</section>
					))
				) : (
					<p className="text-sm opacity-70">
						Os efeitos deste ritual ainda não estão cadastrados.
					</p>
				)}
			</div>
			<RpgInput
				label="Notas da ficha"
				value={notes}
				onChange={setNotes}
				onBlur={() => {
					if (notes !== ritual.entry.notes) onNotesChange(notes);
				}}
				multiline
				disabled={pending}
			/>
			<div className="flex flex-wrap justify-end gap-2 border-t border-(--edge) pt-3">
				{can("homebrew") && (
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
		</article>
	);
}
