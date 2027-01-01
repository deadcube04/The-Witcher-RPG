import { useQuery } from "@tanstack/react-query";
import { queries } from "@/shared/api/queries";
import { can } from "@/shared/api/access";
import { useState } from "react";
import { RpgStatChip } from "@/components/data-display/RpgStatChip";
import {
	RpgButton,
	RpgCheckbox,
	RpgInput,
} from "@/components/primitives/RpgControls";
import type {
	CharacterInventoryItem,
	InventoryEntryPatch,
} from "@/shared/contracts/ordem-inventory";
import { parseDiceExpression } from "@/features/dice/roll";
import { ItemModifications } from "@/features/characters/ordem/content/ItemModifications";

import { inventoryKindLabel } from "@/features/characters/ordem/content/content-options";
import {
	inventoryCategory,
	inventorySpaces,
} from "@/features/characters/ordem/content/inventory-presentation";

export function InventoryCard({
	characterId,
	item,
	pending,
	onUpdate,
	onRemove,
	onCreateAttack,
	onEditDefinition,
	onRoll,
}: {
	characterId: string;
	item: CharacterInventoryItem;
	pending: boolean;
	onUpdate: (input: InventoryEntryPatch) => void;
	onRemove: () => void;
	onCreateAttack: () => void;
	onEditDefinition: () => void;
	onRoll: (label: string, expression: string) => void;
}) {
	const [notes, setNotes] = useState(item.entry.notes);
	const options = useQuery(queries.modifications(characterId, item.entry.id));
	const stats = options.data?.find((option) => option.selected)?.before;
	const definition = item.definition;
	const supplements = useQuery(queries.supplements);
	const damage =
		stats?.damage ??
		(definition.kind === "weapon" ? definition.damageExpression : null);
	const threshold =
		stats?.threshold ??
		(definition.kind === "weapon" ? definition.criticalThreshold : null);
	return (
		<article className="min-w-0 space-y-4">
			<header className="border-b border-(--edge) pb-3">
				<h2 className="font-serif text-3xl font-semibold leading-tight wrap-anywhere">
					{definition.name}
				</h2>
				<p className="mt-1 text-xs text-(--muted)">
					{inventoryKindLabel(definition.kind)} ·{" "}
					{definition.source.kind === "official" ? "Oficial" : "Homebrew"}
				</p>
				<p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-(--ink)">
					{definition.description || "Sem descrição."}
				</p>
			</header>
			<div className="grid grid-cols-2 items-start gap-3 @min-[23rem]/detail:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] border-b border-(--edge)/70 pb-3">
				<div className="min-w-0">
					<p className="mb-1 text-xs font-semibold text-(--muted)">Categoria</p>
					<p className="font-mono text-lg">{inventoryCategory(item)}</p>
				</div>
				<div className="col-span-2 row-start-2 min-w-0 @min-[23rem]/detail:col-span-1 @min-[23rem]/detail:row-start-auto">
					<p className="mb-1 text-xs font-semibold text-(--muted)">
						Quantidade
					</p>
					<div className="flex items-center gap-1">
						<RpgButton
							secondary
							disabled={pending || item.entry.quantity <= 1}
							onClick={() => onUpdate({ quantity: item.entry.quantity - 1 })}
						>
							<span aria-hidden="true">−</span>
							<span className="sr-only">Reduzir quantidade</span>
						</RpgButton>
						<span className="min-w-5 text-center font-mono">
							{item.entry.quantity}
						</span>
						<RpgButton
							secondary
							disabled={pending || item.entry.quantity >= 999}
							onClick={() => onUpdate({ quantity: item.entry.quantity + 1 })}
						>
							<span aria-hidden="true">+</span>
							<span className="sr-only">Aumentar quantidade</span>
						</RpgButton>
					</div>
				</div>
				<div className="min-w-0 text-right">
					<p className="mb-1 text-xs font-semibold text-(--muted)">Espaços</p>
					<p className="font-mono text-lg wrap-anywhere">
						{inventorySpaces(item)}
					</p>
				</div>
				<div className="col-span-2 @min-[23rem]/detail:col-span-3">
					<RpgCheckbox
						label="Equipado"
						checked={item.entry.equipped}
						onChange={(equipped) => onUpdate({ equipped })}
						disabled={pending}
					/>
				</div>
			</div>
			{definition.supplementId && (
				<div className="grid gap-2 border border-(--edge)/70 bg-(--panel) p-3 text-xs leading-5 @min-[27rem]/detail:grid-cols-2">
					<p>
						{supplements.data?.find(
							(entry) => entry.id === definition.supplementId,
						)?.name ?? "Suplemento"}{" "}
						· página {definition.sourcePage ?? "—"}
					</p>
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
						<p className="whitespace-pre-wrap @min-[27rem]/detail:col-span-2">
							{definition.specialRule}
						</p>
					)}
				</div>
			)}
			{definition.kind === "weapon" ? (
				<div className="grid grid-cols-2 gap-2 [&_span.truncate]:whitespace-normal [&_span.truncate]:wrap-anywhere @min-[34rem]/detail:grid-cols-4">
					<RpgStatChip
						label={
							definition.additionalDamage?.length
								? `Dano · ${definition.damageType}`
								: "Dano"
						}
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
					<RpgStatChip
						label="Tipo"
						value={
							[
								definition.damageType,
								...(definition.additionalDamage ?? []).map(
									(component) => component.damageType,
								),
							]
								.filter(Boolean)
								.join(" + ") || "-"
						}
					/>
					{definition.additionalDamage?.map((component, index) => (
						<RpgStatChip
							key={index}
							label={`Dano · ${component.damageType}`}
							value={component.expression}
							onActivate={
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
			<div className="flex flex-wrap gap-2 border-t border-(--edge) pt-4">
				{definition.kind === "weapon" ? (
					<RpgButton
						disabled={pending || item.linkedAttackCount > 0}
						onClick={onCreateAttack}
					>
						{item.linkedAttackCount > 0 ? "Ataque vinculado" : "Criar ataque"}
					</RpgButton>
				) : null}
				{can("homebrew") &&
					!(
						definition.kind === "weapon" && definition.additionalDamage?.length
					) && (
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
