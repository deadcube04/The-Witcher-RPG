import { normalizeInput } from "@/features/characters/creation/validation";
import { NotificationAction } from "@/shared/lib/notification-messages";
import { CharacterInviteModal } from "@/features/characters/CharacterInviteModal";
import { CharacterCreation } from "@/features/characters/creation/CharacterCreation";
import { creationApi, type Draft } from "@/features/characters/creation/model";
import { can } from "@/shared/api/access";
import { useQuery } from "@tanstack/react-query";
import {
	Link,
	useNavigate,
	useParams,
	useSearch,
} from "@tanstack/react-router";
import { RpgErrorState, RpgSkeleton } from "@/components/feedback/RemoteState";
import { PageHeader } from "@/components/navigation/PageHeader";
import { ApiError } from "@/shared/api/client";
import { characterApi } from "@/shared/api/domains";
import { keys, queries, useDomainMutation } from "@/shared/api/queries";
import type { CharacterInput } from "@/shared/contracts/character-sheet";
import { createCharacterInput } from "@/shared/contracts/defaults";
import { useListFilters } from "@/shared/hooks/useListFilters";
import { CharacterForm } from "@/features/characters/CharacterForm";
import { characterSheetRegistry } from "@/features/characters/registry";
import {
	ArchiveEyebrow,
	ArchivePanel,
} from "@/components/layout/ArchiveSurface";
import { CharacterArchivePortrait } from "@/features/characters/CharacterArchivePortrait";

export function CharacterEditorPage() {
	const { characterId = "" } = useParams({ strict: false });
	const { filters } = useListFilters();
	const search = useSearch({ strict: false });
	const navigate = useNavigate();
	const systems = useQuery(queries.systems);
	const campaigns = useQuery(queries.characterCampaigns);
	const preferences = useQuery(queries.preferences);
	const character = useQuery({
		...queries.character(characterId),
		enabled: !!characterId,
	});
	const creation = useDomainMutation(
		(draft: Draft) => creationApi.complete(draft),
		[keys.characters, keys.campaigns],
		NotificationAction.CharacterCreate,
	);
	const mutation = useDomainMutation(
		({ input, revision }: { input: CharacterInput; revision?: number }) => {
			if (!characterId) return characterApi.create(input);
			if (!revision) throw new ApiError("CONFLICT");
			return characterApi.update(characterId, {
				...input,
				expectedRevision: revision,
			});
		},
		[keys.characters, keys.campaigns],
		characterId
			? NotificationAction.CharacterSave
			: NotificationAction.CharacterCreate,
	);
	if (
		systems.isPending ||
		campaigns.isPending ||
		preferences.isPending ||
		(characterId && character.isPending)
	)
		return <RpgSkeleton />;
	const error =
		systems.error ??
		campaigns.error ??
		preferences.error ??
		(characterId && !character.data ? character.error : null);
	if (error)
		return (
			<RpgErrorState
				error={error}
				retry={() => {
					void systems.refetch();
					void campaigns.refetch();
					void preferences.refetch();
					if (characterId) void character.refetch();
				}}
			/>
		);
	if (!systems.data || !campaigns.data || !preferences.data) return null;
	if (!characterId && search.creation !== "ready")
		return (
			<CharacterInviteModal
				open
				onClose={() => {
					void navigate({ to: "/characters" });
				}}
				onContinue={(selected) => {
					void navigate({
						to: "/characters/new",
						search: {
							creation: "ready",
							campaignId: selected?.id ?? "",
							systemId: selected?.systemId ?? "",
						},
						replace: true,
					});
				}}
			/>
		);
	const campaign = campaigns.data.find(
		(entry) => entry.id === filters.campaignId,
	);
	if (!characterId && filters.campaignId && !campaign)
		return <RpgErrorState error={new ApiError("CAMPAIGN_NOT_FOUND")} />;
	if (
		!characterId &&
		campaign &&
		filters.systemId &&
		campaign.systemId !== filters.systemId
	)
		return <RpgErrorState error={new ApiError("SYSTEM_MISMATCH")} />;
	const systemId =
		character.data?.systemId ??
		campaign?.systemId ??
		(filters.systemId || preferences.data.activeSystemId);
	const system = systems.data.find((entry) => entry.id === systemId);
	if (!characterId && system?.status === "preview")
		return (
			<div className="relative isolate space-y-4 border border-(--edge) bg-(--surface) before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[url('/textures/archive-grain.svg')] before:opacity-[0.13] before:mix-blend-soft-light p-6">
				<h1 className="font-serif text-4xl">Sistema em prévia</h1>
				<p>A criação de fichas está disponível em Ordem Paranormal 1.1.</p>
				<Link to="/characters" className="underline">
					Voltar para fichas
				</Link>
			</div>
		);
	const definition = system && characterSheetRegistry.get(system.slug);
	if (!definition)
		return <RpgErrorState error={new ApiError("RPG_SYSTEM_NOT_FOUND")} />;
	const initial = character.data
		? characterInput(character.data)
		: createCharacterInput(
				systemId,
				campaign?.id ?? null,
				definition.createData(),
			);
	if (!characterId)
		return (
			<CharacterCreation
				key={`${initial.systemId}:${initial.campaignId}`}
				initial={
					campaign?.settings.assistedLevelUp
						? normalizeInput(initial, campaign)
						: initial
				}
				systems={systems.data.filter((s) => s.status === "available")}
				campaigns={can("linked") ? campaigns.data : []}
				systemLocked={!!campaign}
				pending={creation.isPending}
				error={creation.error}
				onSave={async (draft) => {
					const saved = await creation
						.mutateAsync(draft)
						.catch(() => undefined);
					return saved?.id;
				}}
			/>
		);
	return (
		<>
			<Link
				to={
					characterId
						? `/characters/${characterId}`
						: campaign
							? `/campaigns/${campaign.id}`
							: "/characters"
				}
				className="mb-3 inline-flex min-h-11 items-center border-b border-(--edge) py-2 text-sm underline-offset-4 hover:underline"
			>
				← Voltar
			</Link>
			<PageHeader
				eyebrow="Fichas / Registro"
				title={characterId ? "Editar personagem" : "Dê vida a um personagem"}
			/>
			<div className="grid gap-6 @min-[48rem]:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
				<ArchivePanel
					className="relative isolate rounded-none! border-(--edge)! bg-(--surface)! before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[url('/textures/archive-grain.svg')] before:opacity-[0.13] before:mix-blend-soft-light p-4 md:p-6"
					label="Dados do personagem"
				>
					<CharacterForm
						key={characterId}
						revision={character.data?.revision}
						assistedLevelUp={character.data?.assistedLevelUp}
						initial={initial}
						campaigns={can("linked") ? campaigns.data : []}
						systems={systems.data.filter(
							(entry) => entry.status === "available",
						)}
						pending={mutation.isPending}
						error={mutation.error}
						systemLocked={!!characterId || !!campaign}
						onSave={async (input, revision) => {
							const saved = await mutation
								.mutateAsync({ input, revision })
								.catch((error: unknown) => {
									if (error instanceof ApiError && error.code === "CONFLICT")
										void character.refetch();
									return undefined;
								});
							if (saved) await navigate({ to: `/characters/${saved.id}` });
						}}
					/>
				</ArchivePanel>
				<aside className="relative isolate border-[8px] border-[color:var(--archive-paper,#b9a587)] [border-image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))_40_stretch] bg-[color:var(--archive-dossier,#29241e)] p-5 text-[color:var(--archive-photo-ink,#f4e8d4)] before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] before:bg-size-[100%_100%] xl:sticky xl:top-24">
					<ArchiveEyebrow>Resumo da ficha</ArchiveEyebrow>
					<div className="my-8 grid place-items-center">
						<CharacterArchivePortrait
							src={initial.imageUrl}
							name={initial.name}
							className="h-48 w-36 rounded-none"
						/>
					</div>
					<p className="font-serif text-3xl leading-none">
						{initial.name || "Personagem sem nome"}
					</p>
					<p className="mt-3 text-sm text-[color:var(--archive-photo-muted,#d9c9b2)]">
						{system.name}
					</p>
					<p className="mt-6 border-t border-[color:var(--archive-paper,#b9a587)]/60 pt-5 text-sm leading-6 text-[color:var(--archive-photo-muted,#d9c9b2)]">
						Identidade, regras e narrativa permanecem em uma única página
						contínua.
					</p>
				</aside>
			</div>
		</>
	);
}
function characterInput(value: CharacterInput): CharacterInput {
	return {
		name: value.name,
		imageUrl: value.imageUrl,
		systemId: value.systemId,
		campaignId: value.campaignId,
		supplementId: value.supplementId,
		supplementIds: value.supplementIds,
		supplementRuleIds: value.supplementRuleIds,
		description: value.description,
		appearance: value.appearance,
		personality: value.personality,
		background: value.background,
		objective: value.objective,
		systemData: value.systemData,
	};
}
