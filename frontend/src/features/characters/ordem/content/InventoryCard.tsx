import { useQuery } from "@tanstack/react-query";
import { queries } from "@/shared/api/queries";
import { can } from "@/shared/api/access";
import { useState } from "react";
import type { IconType } from "react-icons";
import {
	PiBackpackThin,
	PiCubeThin,
	PiDiamondThin,
	PiShieldThin,
	PiSwordThin,
	PiToolboxThin,
	PiTargetThin,
} from "react-icons/pi";
import { RpgExpandableCard } from "@/components/data-display/RpgExpandableCard";
import { RpgStatChip } from "@/components/data-display/RpgStatChip";
import {
	RpgButton,
	RpgCheckbox,
	RpgInput,
} from "@/components/primitives/RpgControls";
import type {
	CharacterInventoryItem,
	InventoryEntryPatch,
	InventoryKind,
} from "@/shared/contracts/ordem-inventory";
import { parseDiceExpression } from "@/features/dice/roll";
import { ItemModifications } from "@/features/characters/ordem/content/ItemModifications";

const kindDetails: Record<InventoryKind, { label: string; icon: IconType }> = {
	weapon: { label: "Arma", icon: PiSwordThin },
	protection: { label: "Proteção", icon: PiShieldThin },
	ammunition: { label: "Munição", icon: PiTargetThin },
	accessory: { label: "Acessório", icon: PiToolboxThin },
	equipment: { label: "Equipamento", icon: PiBackpackThin },
	paranormal: { label: "Paranormal", icon: PiDiamondThin },
	other: { label: "Outro", icon: PiCubeThin },
};

export function InventoryCard({
	characterId,
	item,
	expanded,
	pending,
	onToggle,
	onUpdate,
	onRemove,
	onCreateAttack,
	onEditDefinition,
	onRoll,
}: {
	characterId: string;
	item: CharacterInventoryItem;
	expanded: boolean;
	pending: boolean;
	onToggle: () => void;
	onUpdate: (input: InventoryEntryPatch) => void;
	onRemove: () => void;
	onCreateAttack: () => void;
	onEditDefinition: () => void;
	onRoll: (label: string, expression: string) => void;
}) {
	const [notes, setNotes] = useState(item.entry.notes);
	const options = useQuery({
		...queries.modifications(characterId, item.entry.id),
		enabled: expanded,
	});
	const stats = options.data?.find((option) => option.selected)?.before;
	const definition = item.definition;
	const damage =
		stats?.damage ??
		(definition.kind === "weapon" ? definition.damageExpression : null);
	const threshold =
		stats?.threshold ??
		(definition.kind === "weapon" ? definition.criticalThreshold : null);
	const details = kindDetails[definition.kind];
	const Icon = details.icon;
	const category =
		item.effectiveCategory === null ? "—" : String(item.effectiveCategory);
	return (
		<RpgExpandableCard
			id={`inventory-${item.entry.id}`}
			expanded={expanded}
			onToggle={onToggle}
			leading={<Icon aria-hidden="true" />}
			title={definition.name}
			subtitle={`${details.label} · ${definition.source.kind === "official" ? "Oficial" : "Homebrew"}`}
			animateLayout={false}
			summary={
				<div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
					<RpgStatChip label="Categoria" value={category} />
					<RpgStatChip label="Quantidade" value={String(item.entry.quantity)} />
					<RpgStatChip
						label="Espaços"
						value={
							definition.exactSpaces !== null
								? String(definition.exactSpaces * item.entry.quantity)
								: definition.spaces === null
									? "Não cadastrado"
									: String(definition.spaces * item.entry.quantity)
						}
					/>
					<div className="hidden sm:block">
						<RpgStatChip
							label="Estado"
							value={item.entry.equipped ? "Equipado" : "Guardado"}
						/>
					</div>
				</div>
			}
		>
			<p className="text-sm leading-6 opacity-75">
				{definition.description || "Sem descrição."}
			</p>
			{definition.supplementId && (
				<div className="grid gap-2 rounded-xl border border-(--accent)/25 bg-(--panel) p-4 text-xs leading-5 sm:grid-cols-2">
					<p>Sobrevivendo ao Horror · página {definition.sourcePage ?? "—"}</p>
					{definition.printedCategory && (
						<p>Categoria impressa: {definition.printedCategory}</p>
					)}
					{definition.ammunitionCapacity && (
						<p>Capacidade: {definition.ammunitionCapacity}</p>
					)}
					{definition.variantGroup && (
						<p>Variante: {definition.variantGroup}</p>
					)}
					{definition.itemGroup && <p>Grupo: {definition.itemGroup}</p>}
					{definition.specialRule && (
						<p className="whitespace-pre-wrap sm:col-span-2">
							{definition.specialRule}
						</p>
					)}
				</div>
			)}
			{definition.kind === "weapon" ? (
				<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
					<RpgStatChip
						label="Dano"
						value={damage ?? "Não cadastrado"}
						onActivate={
							damage && parseDiceExpression(damage)
								? () => onRoll(`Dano · ${definition.name}`, damage)
								: undefined
						}
					/>
					<RpgStatChip
						label="Crítico"
						value={
							threshold && definition.criticalMultiplier
								? `${threshold}/x${definition.criticalMultiplier}`
								: "Não cadastrado"
						}
					/>
					<RpgStatChip
						label="Alcance"
						value={(stats?.rangeText ?? definition.rangeText) || "—"}
					/>
					<RpgStatChip label="Tipo" value={definition.damageType || "—"} />
				</div>
			) : null}
			{options.isPending ? (
				<p role="status">Carregando modificações…</p>
			) : options.isError ? (
				<div role="alert">
					{options.error.message}{" "}
					<RpgButton secondary onClick={() => void options.refetch()}>
						Tentar novamente
					</RpgButton>
				</div>
			) : (
				<ItemModifications
					characterId={characterId}
					item={item}
					options={options.data}
					disabled={pending}
				/>
			)}
			<div className="flex flex-wrap items-center gap-3">
				<RpgButton
					secondary
					disabled={pending || item.entry.quantity <= 1}
					onClick={() => onUpdate({ quantity: item.entry.quantity - 1 })}
				>
					−
				</RpgButton>
				<span className="min-w-8 text-center font-mono">
					{item.entry.quantity}
				</span>
				<RpgButton
					secondary
					disabled={pending || item.entry.quantity >= 999}
					onClick={() => onUpdate({ quantity: item.entry.quantity + 1 })}
				>
					+
				</RpgButton>
				<RpgCheckbox
					label="Equipado"
					checked={item.entry.equipped}
					onChange={(equipped) => onUpdate({ equipped })}
					disabled={pending}
				/>
			</div>
			<RpgInput
				label="Notas da ficha"
				value={notes}
				onChange={setNotes}
				onBlur={() => {
					if (notes !== item.entry.notes) onUpdate({ notes });
				}}
				multiline
				disabled={pending}
			/>
			<div className="flex flex-wrap gap-3 border-t border-(--edge) pt-4">
				{definition.kind === "weapon" ? (
					<RpgButton
						secondary
						disabled={pending || item.linkedAttackCount > 0}
						onClick={onCreateAttack}
					>
						{item.linkedAttackCount > 0 ? "Ataque vinculado" : "Criar ataque"}
					</RpgButton>
				) : null}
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
}
