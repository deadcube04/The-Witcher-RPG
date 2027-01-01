import { NotificationAction } from "@/shared/lib/notification-messages";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
	RpgEmptyState,
	RpgErrorState,
	RpgSkeleton,
} from "@/components/feedback/RemoteState";
import { useRpgRollFeedback } from "@/components/feedback/RpgRollFeedback";
import { RpgModal } from "@/components/overlay/RpgModal";
import { RpgConfirmDialog } from "@/components/overlay/RpgConfirmDialog";
import { RpgButton } from "@/components/primitives/RpgControls";
import { attackApi, inventoryApi } from "@/shared/api/domains";
import { keys, queries, useDomainMutation } from "@/shared/api/queries";
import type {
	CharacterInventoryItem,
	InventoryEntryPatch,
	OrdemInventoryDefinition,
	OrdemInventoryInput,
} from "@/shared/contracts/ordem-inventory";
import { CatalogPickerModal } from "@/features/characters/ordem/content/CatalogPickerModal";
import { ContentPanelHeader } from "@/features/characters/ordem/content/ContentPanelHeader";
import { InventoryCard } from "@/features/characters/ordem/content/InventoryCard";
import { InventoryList } from "@/features/characters/ordem/content/InventoryList";
import { useEntryNoteDrafts } from "@/features/characters/ordem/content/useEntryNoteDrafts";
import { InventoryForm } from "@/features/characters/ordem/content/InventoryForm";
import { emptyInventoryInput } from "@/features/characters/ordem/content/content-defaults";
import {
	inventoryKindLabel,
	inventoryKindOptions,
} from "@/features/characters/ordem/content/content-options";
import { parseDiceExpression, rollDice } from "@/features/dice/roll";
import { matchesName } from "@/shared/lib/search";

type EditorState = {
	definition: OrdemInventoryDefinition;
	entryId: string | null;
	mode: "edit" | "duplicate";
};

function toInput(definition: OrdemInventoryDefinition): OrdemInventoryInput {
	const base = {
		name: definition.name,
		description: definition.description,
		category: definition.category,
		spaces: definition.spaces ?? 0,
	};
	if (definition.kind === "weapon") {
		return {
			...base,
			kind: "weapon",
			damageExpression: definition.damageExpression ?? "",
			criticalThreshold: definition.criticalThreshold ?? 20,
			criticalMultiplier: definition.criticalMultiplier ?? 2,
			rangeText: definition.rangeText ?? "",
			damageType: definition.damageType ?? "",
		};
	}
	return { ...base, kind: definition.kind };
}

export function InventoryPanel({ characterId }: { characterId: string }) {
	const feedback = useRpgRollFeedback();
	const queryClient = useQueryClient();
	const noteDrafts = useEntryNoteDrafts();
	const [query, setQuery] = useState("");
	const [kind, setKind] = useState("all");
	const [catalogQuery, setCatalogQuery] = useState("");
	const [catalogOpen, setCatalogOpen] = useState(false);
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const layoutRef = useRef<HTMLDivElement>(null);
	const detailRef = useRef<HTMLDivElement>(null);
	const [editor, setEditor] = useState<EditorState | null>(null);
	const [removeTarget, setRemoveTarget] =
		useState<CharacterInventoryItem | null>(null);
	const [deleteDefinition, setDeleteDefinition] =
		useState<OrdemInventoryDefinition | null>(null);
	const inventory = useQuery(queries.inventory(characterId));
	const supplements = useQuery(queries.supplements);
	const catalog = useQuery({
		...queries.inventoryCatalog(catalogQuery, characterId),
		enabled: catalogOpen,
	});
	const domains = [
		keys.attacks(characterId),
		["ordem", "catalog", "attacks"] as const,
		keys.inventory(characterId),
		["ordem", "catalog", "inventory"] as const,
	];
	const add = useDomainMutation(
		(definitionId: string) => inventoryApi.add(characterId, definitionId),
		domains,
		NotificationAction.ItemAdd,
	);
	const updateEntry = useDomainMutation(
		async (input: { entryId: string; patch: InventoryEntryPatch }) => {
			const saved = await inventoryApi.updateEntry(
				characterId,
				input.entryId,
				input.patch,
			);
			if (input.patch.notes !== undefined) {
				queryClient.setQueryData<CharacterInventoryItem[]>(
					keys.inventory(characterId),
					(items) =>
						items?.map((item) =>
							item.entry.id === saved.id
								? { ...item, entry: { ...item.entry, notes: saved.notes } }
								: item,
						),
				);
			}
			return saved;
		},
		[keys.inventory(characterId), keys.attacks(characterId)],
		NotificationAction.ItemSave,
	);
	const removeEntry = useDomainMutation(
		(input: { entryId: string; attackPolicy?: "detach" | "remove" }) =>
			inventoryApi.removeEntry(characterId, input.entryId, input.attackPolicy),
		[keys.inventory(characterId), keys.attacks(characterId)],
		NotificationAction.ItemRemove,
	);
	const createHomebrew = useDomainMutation(
		inventoryApi.createHomebrew,
		domains,
		NotificationAction.ItemHomebrewCreate,
	);
	const updateHomebrew = useDomainMutation(
		(input: { id: string; value: OrdemInventoryInput }) =>
			inventoryApi.updateHomebrew(input.id, input.value),
		domains,
		NotificationAction.ItemHomebrewSave,
	);
	const removeHomebrew = useDomainMutation(
		inventoryApi.removeHomebrew,
		domains,
		NotificationAction.ItemHomebrewDelete,
	);
	const addAttack = useDomainMutation(
		(entryId: string) => attackApi.addFromInventory(characterId, entryId),
		[keys.attacks(characterId), keys.inventory(characterId)],
		NotificationAction.AttackAdd,
	);

	const pending =
		noteDrafts.pending ||
		add.isPending ||
		updateEntry.isPending ||
		removeEntry.isPending ||
		createHomebrew.isPending ||
		updateHomebrew.isPending ||
		removeHomebrew.isPending ||
		addAttack.isPending;
	const mutationError =
		add.error ??
		updateEntry.error ??
		removeEntry.error ??
		createHomebrew.error ??
		updateHomebrew.error ??
		removeHomebrew.error ??
		addAttack.error;
	const visible = (inventory.data ?? []).filter((item) => {
		return (
			matchesName(item.definition.name, query) &&
			(kind === "all" || item.definition.kind === kind)
		);
	});

	const selected =
		visible.find((item) => item.entry.id === selectedId) ?? visible[0];
	const detailId = `inventory-detail-${characterId}`;

	function selectItem(id: string) {
		setSelectedId(id);
		if (
			layoutRef.current &&
			(layoutRef.current.clientWidth < 832 ||
				!window.matchMedia("(min-width: 1024px) and (min-height: 700px)")
					.matches)
		) {
			detailRef.current?.focus({ preventScroll: true });
			detailRef.current?.scrollIntoView({ block: "start" });
		}
	}

	const saveNew = async (input: OrdemInventoryInput) => {
		const definition = await createHomebrew.mutateAsync(input);
		await add.mutateAsync(definition.id);
		setCatalogOpen(false);
	};
	const saveEditor = async (input: OrdemInventoryInput) => {
		if (!editor) return;
		if (editor.mode === "edit") {
			await updateHomebrew.mutateAsync({
				id: editor.definition.id,
				value: input,
			});
		} else {
			const definition = await createHomebrew.mutateAsync(input);
			if (editor.entryId) {
				await updateEntry.mutateAsync({
					entryId: editor.entryId,
					patch: { definitionId: definition.id },
				});
				if (!matchesName(definition.name, query)) setQuery("");
				if (kind !== "all" && kind !== definition.kind) setKind("all");
			}
		}
		setEditor(null);
	};

	if (inventory.isPending) return <RpgSkeleton />;
	if (inventory.isError)
		return (
			<RpgErrorState
				error={inventory.error}
				retry={() => void inventory.refetch()}
			/>
		);
	return (
		<div
			ref={layoutRef}
			className="@container/inventory flex min-h-0 min-w-0 flex-col [@media(min-width:1024px)_and_(min-height:700px)]:h-full"
		>
			{feedback.holder}
			{mutationError ? (
				<p
					role="alert"
					className="mb-3 shrink-0 border border-(--danger)/60 px-3 py-2 text-sm text-(--danger)"
				>
					{mutationError.message}
				</p>
			) : null}
			<div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 [@media(min-width:1024px)_and_(min-height:700px)]:overflow-y-auto [@media(min-width:1024px)_and_(min-height:700px)]:@min-[52rem]/inventory:grid [@media(min-width:1024px)_and_(min-height:700px)]:@min-[52rem]/inventory:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] [@media(min-width:1024px)_and_(min-height:700px)]:@min-[52rem]/inventory:grid-rows-[minmax(0,1fr)] [@media(min-width:1024px)_and_(min-height:700px)]:@min-[52rem]/inventory:overflow-hidden">
				<section
					aria-label="Inventário do agente"
					className="flex min-h-0 min-w-0 shrink-0 flex-col border border-(--edge) bg-(--surface) bg-[url('/textures/archive-grain.svg')] bg-blend-overlay [@media(min-width:1024px)_and_(min-height:700px)]:@min-[52rem]/inventory:overflow-hidden"
				>
					<div className="shrink-0 border-b border-(--edge)/70 px-3 pt-2">
						<ContentPanelHeader
							readiness
							title="Inventário do agente"
							count={inventory.data.length}
							query={query}
							onQueryChange={setQuery}
							filter={kind}
							onFilterChange={setKind}
							filterLabel="Tipo"
							filterOptions={inventoryKindOptions}
							onAdd={() => setCatalogOpen(true)}
						/>
					</div>
					<div className="min-h-0 min-w-0 flex-1 px-2 pb-3 [@media(min-width:1024px)_and_(min-height:700px)]:@min-[52rem]/inventory:overflow-y-auto">
						{visible.length === 0 ? (
							<RpgEmptyState
								title={
									inventory.data.length === 0
										? "Inventário vazio"
										: "Nenhum item encontrado"
								}
							>
								<p className="text-sm text-(--muted)">
									{inventory.data.length === 0
										? "Adicione conteúdo do catálogo ou crie um item homebrew."
										: "Tente outra busca ou altere o filtro de tipo."}
								</p>
							</RpgEmptyState>
						) : (
							<InventoryList
								items={visible}
								selectedId={selected?.entry.id}
								detailId={detailId}
								onSelect={selectItem}
							/>
						)}
					</div>
				</section>
				<div
					ref={detailRef}
					id={detailId}
					tabIndex={-1}
					role="region"
					aria-label="Detalhes do item"
					className="@container/detail min-h-0 min-w-0 shrink-0 scroll-mt-4 border border-(--edge) bg-(--surface) bg-[url('/textures/archive-grain.svg')] bg-blend-overlay p-3 focus-visible:outline-2 focus-visible:outline-(--accent) [@media(min-width:1024px)_and_(min-height:700px)]:@min-[52rem]/inventory:overflow-y-auto"
				>
					{selected ? (
						<>
							<button
								type="button"
								onClick={() =>
									document
										.getElementById(`inventory-row-${selected.entry.id}`)
										?.focus()
								}
								className="mb-3 min-h-9 text-sm font-semibold underline underline-offset-4 focus-visible:outline-2 [@media(min-width:1024px)_and_(min-height:700px)]:@min-[52rem]/inventory:hidden"
							>
								Voltar ao item no inventário
							</button>
							<InventoryCard
								key={selected.entry.id}
								characterId={characterId}
								item={selected}
								pending={pending}
								notes={noteDrafts.bind(
									selected.entry.id,
									selected.entry.notes,
									(notes) =>
										updateEntry.mutateAsync({
											entryId: selected.entry.id,
											patch: { notes },
										}),
								)}
								onUpdate={(patch) =>
									updateEntry.mutate({ entryId: selected.entry.id, patch })
								}
								onRemove={() =>
									selected.linkedAttackCount > 0
										? setRemoveTarget(selected)
										: removeEntry.mutate({ entryId: selected.entry.id })
								}
								onCreateAttack={() => addAttack.mutate(selected.entry.id)}
								onEditDefinition={() =>
									setEditor({
										definition: selected.definition,
										entryId: selected.entry.id,
										mode:
											selected.definition.source.kind === "official"
												? "duplicate"
												: "edit",
									})
								}
								onRoll={(label, expression) => {
									const input = parseDiceExpression(expression);
									if (input) feedback.show(label, rollDice(input));
								}}
							/>
						</>
					) : (
						<p className="text-sm leading-6 text-(--muted)">
							Nenhum item para consultar.
						</p>
					)}
				</div>
			</div>
			<CatalogPickerModal
				open={catalogOpen}
				title="Adicionar item"
				query={catalogQuery}
				onQueryChange={setCatalogQuery}
				items={catalog.data ?? []}
				loading={catalog.isPending}
				error={catalog.error}
				actionError={add.error ?? removeHomebrew.error}
				pending={pending}
				onRetry={() => void catalog.refetch()}
				onAdd={(definition) =>
					add.mutate(definition.id, { onSuccess: () => setCatalogOpen(false) })
				}
				renderMeta={(definition) =>
					`${inventoryKindLabel(definition.kind)} · ${definition.exactSpaces ?? definition.spaces ?? "—"} espaço(s)${definition.supplementId ? ` · ${supplements.data?.find((entry) => entry.id === definition.supplementId)?.name ?? "Suplemento"}, p. ${definition.sourcePage ?? "—"}` : ""}`
				}
				renderActions={(definition) => (
					<>
						<RpgButton
							secondary
							disabled={pending}
							onClick={() => {
								setCatalogOpen(false);
								setEditor({ definition, entryId: null, mode: "edit" });
							}}
						>
							Editar
						</RpgButton>
						<RpgButton
							danger
							disabled={pending}
							onClick={() => setDeleteDefinition(definition)}
						>
							Excluir do catálogo
						</RpgButton>
					</>
				)}
				createForm={
					<InventoryForm
						initial={emptyInventoryInput}
						pending={pending}
						error={createHomebrew.error}
						onSave={saveNew}
					/>
				}
				onClose={() => setCatalogOpen(false)}
			/>
			<RpgModal
				open={editor !== null}
				title={
					editor?.mode === "duplicate"
						? "Duplicar como homebrew"
						: "Editar homebrew"
				}
				onClose={() => setEditor(null)}
				pending={pending}
			>
				{editor ? (
					<>
						<p className="mb-5 border-l-2 border-(--accent) pl-3 text-sm">
							{editor.mode === "edit"
								? "Esta alteração será refletida em todas as fichas que usam este homebrew."
								: "A cópia será adicionada ao seu catálogo pessoal e substituirá apenas este registro da ficha."}
						</p>
						<InventoryForm
							initial={toInput(editor.definition)}
							pending={pending}
							error={mutationError}
							onSave={saveEditor}
							submitLabel={
								editor.mode === "duplicate"
									? "Criar cópia"
									: "Salvar alterações"
							}
						/>
					</>
				) : null}
			</RpgModal>
			<RpgModal
				open={removeTarget !== null}
				title="Remover arma vinculada"
				onClose={() => setRemoveTarget(null)}
				pending={removeEntry.isPending}
			>
				<p className="mb-5 text-sm leading-6">
					Esta arma possui ataque vinculado. Escolha o que fazer com esse
					ataque.
				</p>
				<div className="flex flex-wrap gap-3">
					<RpgButton
						secondary
						disabled={removeEntry.isPending}
						onClick={() => {
							if (!removeTarget) return;
							removeEntry.mutate(
								{ entryId: removeTarget.entry.id, attackPolicy: "detach" },
								{ onSuccess: () => setRemoveTarget(null) },
							);
						}}
					>
						Manter ataque sem vínculo
					</RpgButton>
					<RpgButton
						danger
						disabled={removeEntry.isPending}
						onClick={() => {
							if (!removeTarget) return;
							removeEntry.mutate(
								{ entryId: removeTarget.entry.id, attackPolicy: "remove" },
								{ onSuccess: () => setRemoveTarget(null) },
							);
						}}
					>
						Remover arma e ataque
					</RpgButton>
				</div>
			</RpgModal>
			<RpgConfirmDialog
				open={deleteDefinition !== null}
				title="Excluir homebrew do catálogo?"
				description={`“${deleteDefinition?.name ?? "Este item"}” deixará de aparecer no seu catálogo pessoal. A exclusão será bloqueada se alguma ficha ainda usar o conteúdo.`}
				pending={removeHomebrew.isPending}
				onCancel={() => setDeleteDefinition(null)}
				onConfirm={() => {
					if (!deleteDefinition) return;
					removeHomebrew.mutate(deleteDefinition.id, {
						onSuccess: () => setDeleteDefinition(null),
					});
				}}
				error={removeHomebrew.error?.message}
			/>
		</div>
	);
}
