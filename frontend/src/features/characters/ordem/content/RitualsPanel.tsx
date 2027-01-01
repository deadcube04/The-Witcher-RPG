import { RitualRetentionPanel } from "@/features/characters/ordem/content/RitualRetentionPanel";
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
import { parseDiceExpression, rollDice } from "@/features/dice/roll";
import { ritualApi } from "@/shared/api/domains";
import { keys, queries, useDomainMutation } from "@/shared/api/queries";
import type {
	CharacterRitual,
	OrdemRitualDefinition,
	OrdemRitualInput,
} from "@/shared/contracts/ordem-ritual";
import { CatalogPickerModal } from "@/features/characters/ordem/content/CatalogPickerModal";
import { ContentPanelHeader } from "@/features/characters/ordem/content/ContentPanelHeader";
import {
	RitualCard,
	RitualListItem,
} from "@/features/characters/ordem/content/RitualCard";
import { RitualForm } from "@/features/characters/ordem/content/RitualForm";
import { useEntryNoteDrafts } from "@/features/characters/ordem/content/useEntryNoteDrafts";
import { emptyRitualInput } from "@/features/characters/ordem/content/content-defaults";
import {
	ritualElementLabel,
	ritualElementOptions,
} from "@/features/characters/ordem/content/content-options";
import { matchesName } from "@/shared/lib/search";

type EditorState = {
	definition: OrdemRitualDefinition;
	entryId: string | null;
	mode: "edit" | "duplicate";
};

function toInput(definition: OrdemRitualDefinition): OrdemRitualInput {
	return {
		name: definition.name,
		description: definition.description,
		element: definition.element,
		additionalElements: definition.elements?.filter(
			(value) => value !== definition.element,
		),
		circle: definition.circle,
		execution: definition.execution,
		rangeText: definition.rangeText,
		targetText: definition.targetText,
		areaText: definition.areaText,
		durationText: definition.durationText,
		resistanceText: definition.resistanceText,
		tiers: definition.tiers ?? emptyRitualInput.tiers,
	};
}

export function RitualsPanel({ characterId }: { characterId: string }) {
	const feedback = useRpgRollFeedback();
	const queryClient = useQueryClient();
	const noteDrafts = useEntryNoteDrafts();
	const [query, setQuery] = useState("");
	const [element, setElement] = useState("all");
	const [catalogQuery, setCatalogQuery] = useState("");
	const [catalogOpen, setCatalogOpen] = useState(false);
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const detailPane = useRef<HTMLDivElement>(null);
	const [editor, setEditor] = useState<EditorState | null>(null);
	const [deleteDefinition, setDeleteDefinition] =
		useState<OrdemRitualDefinition | null>(null);
	const rituals = useQuery(queries.rituals(characterId));
	const catalog = useQuery({
		...queries.ritualCatalog(catalogQuery, characterId),
		enabled: catalogOpen,
	});
	const domains = [
		keys.rituals(characterId),
		["ordem", "catalog", "rituals"] as const,
	];
	const add = useDomainMutation(
		(definitionId: string) => ritualApi.add(characterId, definitionId),
		domains,
		NotificationAction.RitualAdd,
	);
	const updateEntry = useDomainMutation(
		async (input: { entryId: string; definitionId?: string; notes?: string }) => {
			const saved = await ritualApi.updateEntry(characterId, input.entryId, {
				definitionId: input.definitionId,
				notes: input.notes,
			});
			if (input.notes !== undefined) {
				queryClient.setQueryData<CharacterRitual[]>(
					keys.rituals(characterId),
					(rituals) =>
						rituals?.map((ritual) =>
							ritual.entry.id === saved.id
								? { ...ritual, entry: { ...ritual.entry, notes: saved.notes } }
								: ritual,
						),
				);
			}
			return saved;
		},
		[keys.rituals(characterId)],
		NotificationAction.RitualSave,
	);
	const removeEntry = useDomainMutation(
		(entryId: string) => ritualApi.removeEntry(characterId, entryId),
		[keys.rituals(characterId)],
		NotificationAction.RitualRemove,
	);
	const createHomebrew = useDomainMutation(
		ritualApi.createHomebrew,
		domains,
		NotificationAction.RitualHomebrewCreate,
	);
	const updateHomebrew = useDomainMutation(
		(input: { id: string; value: OrdemRitualInput }) =>
			ritualApi.updateHomebrew(input.id, input.value),
		domains,
		NotificationAction.RitualHomebrewSave,
	);
	const removeHomebrew = useDomainMutation(
		ritualApi.removeHomebrew,
		domains,
		NotificationAction.RitualHomebrewDelete,
	);
	const pending =
		noteDrafts.pending ||
		add.isPending ||
		updateEntry.isPending ||
		removeEntry.isPending ||
		createHomebrew.isPending ||
		updateHomebrew.isPending ||
		removeHomebrew.isPending;
	const mutationError =
		add.error ??
		updateEntry.error ??
		removeEntry.error ??
		createHomebrew.error ??
		updateHomebrew.error ??
		removeHomebrew.error;
	const visible = (rituals.data ?? []).filter((ritual) => {
		return (
			matchesName(ritual.definition.name, query) &&
			(element === "all" ||
				(ritual.definition.elements ?? [ritual.definition.element]).some(
					(value) => value === element,
				))
		);
	});
	const selected =
		visible.find((ritual) => ritual.entry.id === selectedId) ?? visible[0];
	const roll = (label: string, expression: string) => {
		const input = parseDiceExpression(expression);
		if (input) feedback.show(label, rollDice(input));
	};
	const saveNew = async (input: OrdemRitualInput) => {
		const definition = await createHomebrew.mutateAsync(input);
		await add.mutateAsync(definition.id);
		setCatalogOpen(false);
	};
	const saveEditor = async (input: OrdemRitualInput) => {
		if (!editor) return;
		if (editor.mode === "edit") {
			await updateHomebrew.mutateAsync({
				id: editor.definition.id,
				value: input,
			});
		} else {
			const definition = await createHomebrew.mutateAsync(input);
			if (editor.entryId)
				await updateEntry.mutateAsync({
					entryId: editor.entryId,
					definitionId: definition.id,
				});
		}
		setEditor(null);
	};

	if (rituals.isPending) return <RpgSkeleton />;
	if (rituals.isError)
		return (
			<RpgErrorState
				error={rituals.error}
				retry={() => void rituals.refetch()}
			/>
		);
	return (
		<section
			aria-label="Rituais da ficha"
			className="flex min-h-0 min-w-0 flex-col [@media(min-width:1024px)_and_(min-height:700px)]:flex-1 [@media(min-width:1024px)_and_(min-height:700px)]:overflow-hidden"
		>
			{feedback.holder}
			<div className="shrink-0 border-b border-(--edge) pb-2">
				<ContentPanelHeader
					title="Rituais do agente"
					readiness
					count={rituals.data.length}
					query={query}
					onQueryChange={setQuery}
					filter={element}
					onFilterChange={setElement}
					filterLabel="Elemento"
					filterOptions={ritualElementOptions}
					onAdd={() => setCatalogOpen(true)}
				/>
				<RitualRetentionPanel characterId={characterId} />
			</div>
			{mutationError ? (
				<p
					role="alert"
					className="my-2 shrink-0 border border-(--danger) p-2 text-sm"
				>
					{mutationError.message}
				</p>
			) : null}
			{visible.length === 0 ? (
				<RpgEmptyState
					title={
						rituals.data.length === 0
							? "Nenhum ritual conhecido"
							: "Nenhum ritual encontrado"
					}
				>
					<p className="text-sm opacity-70">
						Adicione um ritual do catálogo ou registre um homebrew.
					</p>
				</RpgEmptyState>
			) : (
				<div className="grid min-h-0 min-w-0 gap-3 pt-3 [@media(min-width:1024px)_and_(min-height:700px)]:flex-1 [@media(min-width:1024px)_and_(min-height:700px)]:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] [@media(min-width:1024px)_and_(min-height:700px)]:grid-rows-[minmax(0,1fr)]">
					<section
						aria-label="Rituais conhecidos"
						className="min-h-0 min-w-0 space-y-2 border border-(--edge) bg-(--panel)/60 p-2 [@media(min-width:1024px)_and_(min-height:700px)]:overflow-y-auto [scrollbar-width:thin] [scrollbar-color:var(--edge)_var(--canvas)]"
					>
						{visible.map((ritual) => (
							<RitualListItem
								key={ritual.entry.id}
								ritual={ritual}
								selected={selected?.entry.id === ritual.entry.id}
								onSelect={() => {
									setSelectedId(ritual.entry.id);
									if (
										window.matchMedia(
											"(min-width: 1024px) and (min-height: 700px)",
										).matches
									)
										detailPane.current?.scrollTo({ top: 0 });
									else detailPane.current?.scrollIntoView({ block: "start" });
								}}
							/>
						))}
					</section>
					{selected && (
						<div
							ref={detailPane}
							id="ritual-detail"
							role="region"
							aria-labelledby="ritual-detail-heading"
							className="relative isolate min-h-0 min-w-0 scroll-mt-16 border border-(--edge) bg-(--panel) p-3 before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[url('/textures/archive-grain.svg')] before:opacity-35 before:mix-blend-overlay [@media(min-width:1024px)_and_(min-height:700px)]:overflow-y-auto [scrollbar-width:thin] [scrollbar-color:var(--edge)_var(--canvas)]"
						>
							<RitualCard
								key={selected.entry.id}
								ritual={selected}
								pending={pending}
								notes={noteDrafts.bind(
									selected.entry.id,
									selected.entry.notes,
									(notes) =>
										updateEntry.mutateAsync({
											entryId: selected.entry.id,
											notes,
										}),
								)}
								onRoll={roll}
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
								onRemove={() => removeEntry.mutate(selected.entry.id)}
							/>
						</div>
					)}
				</div>
			)}
			<CatalogPickerModal
				open={catalogOpen}
				title="Adicionar ritual"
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
					`${definition.circle}º círculo · ${(definition.elements ?? [definition.element]).map(ritualElementLabel).join(" + ")}`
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
					<RitualForm
						initial={emptyRitualInput}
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
								: "A cópia será adicionada ao seu catálogo pessoal e substituirá apenas este ritual da ficha."}
						</p>
						<RitualForm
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
			<RpgConfirmDialog
				open={deleteDefinition !== null}
				title="Excluir homebrew do catálogo?"
				description={`“${deleteDefinition?.name ?? "Este ritual"}” deixará de aparecer no seu catálogo pessoal. A exclusão será bloqueada se alguma ficha ainda usar o conteúdo.`}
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
		</section>
	);
}
