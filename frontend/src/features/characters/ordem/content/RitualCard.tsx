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
import { RpgExpandableCard } from "@/components/data-display/RpgExpandableCard";
import { RpgStatChip } from "@/components/data-display/RpgStatChip";
import { RpgButton, RpgInput } from "@/components/primitives/RpgControls";
import { RpgVisualProvider } from "@/components/primitives/RpgVisualProvider";
import { nexusDark } from "@/features/themes/definitions";
import type {
	CharacterRitual,
	RitualElement,
	RitualTier,
} from "@/shared/contracts/ordem-ritual";
import { parseDiceExpression } from "@/features/dice/roll";

const ritualCardTheme = {
	...nexusDark,
	name: "Rituais",
	classes:
		"text-(--ink) [--ink:#f6eee2] [--muted:#cbbdaf] [--surface:#262228] [--surface-raised:#302a31] [--panel:#302a31] [--edge:#8d7e80] [--danger:#ff9ca2] [--on-accent:#241e23] [color-scheme:dark]",
	palette: {
		...nexusDark.palette,
		accent: "#e8c898",
		canvas: "#201d22",
		surface: "#262228",
		surfaceRaised: "#302a31",
		ink: "#f6eee2",
		muted: "#cbbdaf",
		edge: "#8d7e80",
		danger: "#b0384c",
	},
};

const elementDetails: Record<
	RitualElement,
	{ label: string; icon: IconType; classes: string }
> = {
	blood: {
		label: "Sangue",
		icon: PiDropThin,
		classes: "[--canvas:#2e1c20] [--accent:#f09b92]",
	},
	death: {
		label: "Morte",
		icon: PiSpiralThin,
		classes: "[--canvas:#24241f] [--accent:#d8cdb5]",
	},
	knowledge: {
		label: "Conhecimento",
		icon: PiEyeThin,
		classes: "[--canvas:#2d241a] [--accent:#edc67e]",
	},
	energy: {
		label: "Energia",
		icon: PiLightningThin,
		classes: "[--canvas:#292031] [--accent:#d8adec]",
	},
	fear: {
		label: "Medo",
		icon: PiGhostThin,
		classes: "[--canvas:#1f252b] [--accent:#b9d1df]",
	},
};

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
		<RpgStatChip
			label={`${label} · ${tier.peCost} PE`}
			value={roll?.expression ?? "Efeito"}
			onActivate={
				roll && parseDiceExpression(roll.expression)
					? () => onRoll(`${ritualName} · ${label}`, roll.expression)
					: undefined
			}
		/>
	);
}

export function RitualCard({
	ritual,
	expanded,
	pending,
	onToggle,
	onRoll,
	onNotesChange,
	onEditDefinition,
	onRemove,
}: {
	ritual: CharacterRitual;
	expanded: boolean;
	pending: boolean;
	onToggle: () => void;
	onRoll: (label: string, expression: string) => void;
	onNotesChange: (notes: string) => void;
	onEditDefinition: () => void;
	onRemove: () => void;
}) {
	const [notes, setNotes] = useState(ritual.entry.notes);
	const definition = ritual.definition;
	const details = elementDetails[definition.element];
	const Icon = details.icon;
	const card = (
		<RpgExpandableCard
			id={`ritual-${ritual.entry.id}`}
			expanded={expanded}
			onToggle={onToggle}
			leading={<Icon aria-hidden="true" className="size-9" />}
			title={definition.name}
			subtitle={`${definition.circle}º círculo · ${details.label} · ${definition.source.kind === "official" ? "Oficial" : "Homebrew"}`}
			className={`${ritualCardTheme.classes} ${details.classes}`}
			animateLayout={false}
			summary={
				definition.tiers ? (
					<div className="grid grid-cols-3 gap-2">
						<TierSummary
							label="Normal"
							tier={definition.tiers.normal}
							onRoll={onRoll}
							ritualName={definition.name}
						/>
						<TierSummary
							label="Discente"
							tier={definition.tiers.discente}
							onRoll={onRoll}
							ritualName={definition.name}
						/>
						<TierSummary
							label="Verdadeiro"
							tier={definition.tiers.verdadeiro}
							onRoll={onRoll}
							ritualName={definition.name}
						/>
					</div>
				) : (
					<RpgStatChip
						label="Versões"
						value={
							definition.versions.length > 0
								? `${definition.versions.length} publicadas`
								: "Não cadastradas"
						}
					/>
				)
			}
		>
			<p className="text-sm leading-6 opacity-80">
				{definition.description || "Sem descrição."}
			</p>
			<dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
				<div>
					<dt className="text-xs uppercase opacity-55">Execução</dt>
					<dd>{definition.execution || "—"}</dd>
				</div>
				<div>
					<dt className="text-xs uppercase opacity-55">Alcance</dt>
					<dd>{definition.rangeText || "—"}</dd>
				</div>
				<div>
					<dt className="text-xs uppercase opacity-55">Alvo</dt>
					<dd>{definition.targetText || "—"}</dd>
				</div>
				<div>
					<dt className="text-xs uppercase opacity-55">Área</dt>
					<dd>{definition.areaText || "—"}</dd>
				</div>
				<div>
					<dt className="text-xs uppercase opacity-55">Duração</dt>
					<dd>{definition.durationText || "—"}</dd>
				</div>
				<div>
					<dt className="text-xs uppercase opacity-55">Resistência</dt>
					<dd>{definition.resistanceText || "—"}</dd>
				</div>
			</dl>
			<div className="grid gap-3 lg:grid-cols-3">
				{definition.tiers ? (
					(["normal", "discente", "verdadeiro"] as const).map((key) => {
						const tier = definition.tiers?.[key];
						if (!tier) return null;
						return (
							<section
								key={key}
								className="space-y-3 rounded-lg border border-(--edge)/60 bg-(--surface-raised) p-3"
							>
								<h4 className="font-semibold capitalize">
									{key} · {tier.peCost} PE
								</h4>
								<p className="text-xs leading-5 opacity-75">{tier.effect}</p>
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
											className="rounded-sm border border-(--edge) px-3 py-2 font-mono text-xs hover:border-(--accent) focus-visible:outline-2 focus-visible:outline-(--accent) disabled:cursor-not-allowed disabled:opacity-50"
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
							className="space-y-2 rounded-xl border border-(--edge) bg-(--surface-raised) p-4"
						>
							<h4 className="font-semibold capitalize">
								{version.version} · p. {version.sourcePage}
							</h4>
							<p className="text-xs opacity-70">
								{version.additionalPeCost === null
									? "Custo adicional não informado"
									: `+${version.additionalPeCost} PE`}
								{version.requiredCircle !== null
									? ` · exige ${version.requiredCircle}º círculo`
									: ""}
								{version.affinityRequired ? " · requer afinidade" : ""}
							</p>
							<p className="whitespace-pre-wrap text-sm leading-6">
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
			<div className="flex flex-wrap gap-3 border-t border-(--edge) pt-4">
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
		</RpgExpandableCard>
	);
	return <RpgVisualProvider theme={ritualCardTheme}>{card}</RpgVisualProvider>;
}
