import { CharacterLevelUpInbox } from "@/features/characters/CharacterLevelUpInbox";
import { can, current } from "@/shared/api/access";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDebouncer } from "@tanstack/react-pacer";
import {
	type ReactNode,
	useEffect,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { createLevelUpCoordinator } from "@/features/characters/level-up-coordinator";
import { refreshLevelUpSheet } from "@/features/characters/level-up-refresh";
import { levelUpQuery } from "@/shared/api/level-up";
import type {
	CharacterInput,
	CharacterSheet,
} from "@/shared/contracts/character-sheet";
import { AutoSaveIndicator } from "@/features/characters/AutoSaveIndicator";
import { CharacterDeleteAction } from "@/features/characters/CharacterDeleteAction";
import { CharacterIdentity } from "@/features/characters/CharacterIdentity";
import { CharacterPanels } from "@/features/characters/CharacterPanels";
import { characterSheetRegistry } from "@/features/characters/registry";
import type { CharacterSkill } from "@/shared/contracts/character-skill";
import { ApiError } from "@/shared/api/client";
import { RpgButton } from "@/components/primitives/RpgControls";
import { activeQuery } from "@/features/combat/queries";
import { useCombatSync } from "@/features/combat/useCombatSync";
import { characterApi } from "@/shared/api/domains";
import { keys, queries } from "@/shared/api/queries";
import { OrdemHeaderStats } from "@/features/characters/ordem/OrdemHeaderStats";
import { OrdemReadinessSheet } from "@/features/characters/ordem/OrdemReadinessSheet";
import { OrdemView } from "@/features/characters/ordem/OrdemView";
import { reconcileResources } from "@/features/characters/ordem/reconcile-resources";
import type { AutoSaveStatus } from "@/features/characters/useAutoSaveIndicator";

type Props = {
	character: CharacterSheet;
	sheetKey: string;
	campaignReference: ReactNode;
};

function createDraft(character: CharacterSheet): CharacterInput {
	return {
		name: character.name,
		imageUrl: character.imageUrl,
		systemId: character.systemId,
		campaignId: character.campaignId,
		supplementId: character.supplementId,
		supplementIds: character.supplementIds,
		supplementRuleIds: character.supplementRuleIds,
		description: character.description,
		appearance: character.appearance,
		personality: character.personality,
		background: character.background,
		objective: character.objective,
		systemData: character.systemData,
	};
}

export function EditableCharacterSheet({
	character,
	sheetKey,
	campaignReference,
}: Props) {
	const [draft, setDraft] = useState<CharacterInput>(() =>
		createDraft(character),
	);
	const queryClient = useQueryClient();
	const [levelUp] = useState(createLevelUpCoordinator);
	const levelUpState = useSyncExternalStore(
		levelUp.subscribe,
		levelUp.getSnapshot,
	);
	const enabledLevelUp = !!character.campaignId && !character.npc;
	const canResolveLevelUp =
		enabledLevelUp && character.ownerId === current()?.id;
	const progressionLocked = enabledLevelUp && !!character.assistedLevelUp;
	const levelUpEvents = useQuery({
		...levelUpQuery(sheetKey),
		enabled: enabledLevelUp,
	});
	const guidedBasePowers =
		!!character.assistedLevelUp ||
		(!!enabledLevelUp &&
			!!levelUpEvents.data?.some((event) => !event.completedAt));
	const scene = useQuery({ ...activeQuery, enabled: can("combat") }).data
		?.scene;
	const offline = useCombatSync(
		scene?.participants.some((p) => p.referenceId === character.id)
			? scene
			: null,
	);
	const skillsQuery = useQuery(queries.skills(sheetKey));
	const [skills, setSkills] = useState<CharacterSkill[]>([]);
	const [status, setStatus] = useState<AutoSaveStatus>("saved");
	const draftRef = useRef(draft);
	const generation = useRef(0);
	const revision = useRef(character.revision);
	const dirty = useRef(false);
	const [draftPending, setDraftPending] = useState(false);
	const [conflict, setConflict] = useState(false);
	useEffect(() => {
		if (character.revision <= revision.current) return;
		if (dirty.current) {
			setConflict(true);
			return;
		}
		revision.current = character.revision;
		draftRef.current = createDraft(character);
		setDraft(draftRef.current);
	}, [character]);
	const skillsRef = useRef(skills);
	const versionRef = useRef(0);
	const draftVersion = useRef(0);
	const queueRef = useRef<Promise<void>>(Promise.resolve());
	const skillsDirty = useRef(false);
	const [skillsPending, setSkillsPending] = useState(false);
	const skillsVersion = useRef(0);
	const skillsGeneration = useRef(0);
	useEffect(() => {
		if (!skillsDirty.current && skillsQuery.data) {
			setSkills(skillsQuery.data);
			skillsRef.current = skillsQuery.data;
		}
	}, [skillsQuery.data]);
	const saveDraft = useDebouncer(
		() => {
			const queued = generation.current;
			const version = draftVersion.current;
			queueRef.current = queueRef.current.then(async () => {
				try {
					if (
						queued !== generation.current ||
						version !== draftVersion.current ||
						!dirty.current
					)
						return;
					const snapshot = draftRef.current;
					const saved = await characterApi.update(sheetKey, {
						...snapshot,
						expectedRevision: revision.current,
					});
					if (queued !== generation.current) return;
					revision.current = saved.revision;
					const latest = draftRef.current;
					if (latest === snapshot) {
						dirty.current = false;
						setDraftPending(false);
						draftRef.current = createDraft(saved);
						setDraft(draftRef.current);
						setConflict(false);
					} else if (
						latest.systemData.kind === "ordem-paranormal" &&
						snapshot.systemData.kind === "ordem-paranormal" &&
						saved.systemData.kind === "ordem-paranormal"
					) {
						// Carry the calculated totals into edits queued during this save.
						draftRef.current = {
							...latest,
							systemData: {
								...latest.systemData,
								resources: reconcileResources(
									snapshot.systemData.resources,
									saved.systemData.resources,
									latest.systemData.resources,
								),
								peLimit: saved.systemData.peLimit,
							},
						};
						setDraft(draftRef.current);
					}

					queryClient.setQueryData(keys.character(sheetKey), saved);
					void queryClient.invalidateQueries({ queryKey: keys.characters });
					void queryClient.invalidateQueries({
						queryKey: keys.skills(sheetKey),
					});
					void queryClient.invalidateQueries({
						queryKey: keys.attacks(sheetKey),
					});
					if (!dirty.current && !skillsDirty.current) setStatus("saved");
				} catch (error: unknown) {
					if (queued !== generation.current) return;
					if (error instanceof ApiError && error.code === "CONFLICT") {
						setConflict(true);
						void queryClient.invalidateQueries({
							queryKey: keys.character(sheetKey),
						});
					}
					if (version === draftVersion.current) setStatus("error");
				}
			});
		},
		{ wait: 700 },
	);
	const saveSkills = useDebouncer(
		() => {
			const queued = skillsGeneration.current;
			const version = skillsVersion.current;
			queueRef.current = queueRef.current.then(async () => {
				try {
					if (
						queued !== skillsGeneration.current ||
						version !== skillsVersion.current ||
						!skillsDirty.current
					)
						return;
					const snapshot = skillsRef.current;
					const saved = await characterApi.updateSkills(
						sheetKey,
						snapshot.map((skill) => ({
							id: skill.id,
							attributeId: skill.attributeId,
							trainingLevelId: skill.trainingLevelId,
							otherBonus: skill.otherBonus,
						})),
					);
					if (queued !== skillsGeneration.current) return;
					if (skillsRef.current === snapshot) {
						skillsDirty.current = false;
						setSkillsPending(false);
						skillsRef.current = saved;
						setSkills(saved);
					}
					queryClient.setQueryData(keys.skills(sheetKey), saved);
					void queryClient.invalidateQueries({
						queryKey: keys.attacks(sheetKey),
					});
					if (!dirty.current && !skillsDirty.current) setStatus("saved");
				} catch {
					if (
						queued === skillsGeneration.current &&
						version === skillsVersion.current
					)
						setStatus("error");
				}
			});
		},
		{ wait: 700 },
	);
	const updateDraft = (next: CharacterInput) => {
		if (levelUp.getSnapshot() !== "idle") return;
		const previous = draftRef.current.systemData;
		const data = next.systemData;
		const progressionChanged =
			previous.kind === "ordem-paranormal" &&
			data.kind === "ordem-paranormal" &&
			(previous.level !== data.level || previous.nex !== data.nex);
		if (progressionLocked && progressionChanged) return;
		dirty.current = true;
		setDraftPending(true);
		setDraft(next);
		draftRef.current = next;
		versionRef.current += 1;
		draftVersion.current = versionRef.current;
		setStatus("pending");
		saveDraft.maybeExecute();
		if (progressionChanged) saveDraft.flush();
	};
	const updateSkills = (next: CharacterSkill[]) => {
		if (levelUp.getSnapshot() !== "idle") return;
		skillsDirty.current = true;
		setSkillsPending(true);
		setSkills(next);
		skillsRef.current = next;
		versionRef.current += 1;
		skillsVersion.current = versionRef.current;
		setStatus("pending");
		saveSkills.maybeExecute();
	};
	const refreshAfterLevelUp = async () => {
		const fresh = await refreshLevelUpSheet(queryClient, sheetKey);
		// Cancel stale debounces and adopt the server's authoritative character
		// and full skill list before the mutation gate releases.
		generation.current += 1;
		skillsGeneration.current += 1;
		saveDraft.cancel();
		saveSkills.cancel();
		revision.current = fresh.character.revision;
		draftRef.current = createDraft(fresh.character);
		skillsRef.current = fresh.skills;
		setDraft(draftRef.current);
		setSkills(fresh.skills);
		setConflict(false);
		setStatus("saved");
	};
	const runLevelUp = (action: () => Promise<unknown>) =>
		levelUp.run({
			isClean: () => !dirty.current && !skillsDirty.current && !conflict,
			drain: () => queueRef.current,
			mutate: action,
			refresh: refreshAfterLevelUp,
		});
	const retryLevelUpRefresh = () =>
		void levelUp.retryRefresh(refreshAfterLevelUp).catch(() => undefined);
	const levelUpBlocked =
		draftPending ||
		skillsPending ||
		conflict ||
		skillsQuery.isPending ||
		skillsQuery.isError ||
		levelUpState !== "idle";
	const retrySaves = () => {
		setStatus("pending");
		if (dirty.current) {
			saveDraft.maybeExecute();
			saveDraft.flush();
		}
		if (skillsDirty.current) {
			saveSkills.maybeExecute();
			saveSkills.flush();
		}
	};
	const isOrdem = draft.systemData.kind === "ordem-paranormal";
	const View = characterSheetRegistry.get(draft.systemData.kind)?.View;
	const identity = (
		<CharacterIdentity
			character={draft}
			readiness={isOrdem}
			campaignReference={campaignReference}
			onChange={updateDraft}
		/>
	);
	const systemView = View && (
		<View
			npc={character.npc}
			value={draft.systemData}
			onChange={(systemData) => updateDraft({ ...draft, systemData })}
		/>
	);
	const panels = (
		<CharacterPanels
			character={draft}
			characterId={sheetKey}
			readiness={isOrdem}
			guidedBasePowers={guidedBasePowers}
			skills={skills.length > 0 ? skills : (skillsQuery.data ?? [])}
			skillsStatus={
				skillsQuery.isPending
					? "loading"
					: skillsQuery.isError
						? "error"
						: "ready"
			}
			onSkillsRetry={() => void skillsQuery.refetch()}
			onCharacterChange={updateDraft}
			onSkillsChange={updateSkills}
		/>
	);
	const saveStatus = (
		<div className="flex shrink-0 items-center gap-1 sm:gap-2">
			<AutoSaveIndicator status={status} />
			<CharacterLevelUpInbox
				sheetRef={sheetKey}
				enabled={enabledLevelUp}
				canResolve={canResolveLevelUp}
				blocked={levelUpBlocked}
				busy={levelUpState === "running"}
				refreshRequired={levelUpState === "refresh-required"}
				run={runLevelUp}
				retryRefresh={retryLevelUpRefresh}
			/>
			{!character.campaignId && <CharacterDeleteAction character={character} />}
		</div>
	);
	return (
		<div
			data-readiness-sheet={isOrdem ? true : undefined}
			className={
				isOrdem
					? "@container mx-auto flex w-full max-w-[1640px] min-w-0 flex-col gap-2 font-sans [@media(min-width:1024px)_and_(min-height:700px)]:h-full [@media(min-width:1024px)_and_(min-height:700px)]:min-h-0"
					: "mx-auto max-w-[1480px] space-y-4 font-sans"
			}
		>
			<header
				className={
					isOrdem
						? "flex min-w-0 shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b border-(--edge) pb-1 [@media(min-width:1024px)_and_(min-height:700px)]:pb-0"
						: "flex min-w-0 items-center justify-between gap-3"
				}
			>
				<nav
					aria-label="Caminho da ficha"
					className="min-w-0 text-sm font-semibold text-(--accent)"
				>
					<ol className="flex min-w-0 items-center gap-2">
						<li className="max-w-32 truncate sm:max-w-56">
							{sheetKey !== character.id ? (
								campaignReference
							) : (
								<Link
									to="/characters"
									className={
										isOrdem
											? "inline-flex min-h-11 items-center hover:underline focus-visible:outline-2 focus-visible:outline-(--accent) [@media(min-width:1024px)_and_(min-height:700px)]:min-h-8"
											: "inline-flex min-h-11 items-center hover:underline focus-visible:outline-2 focus-visible:outline-(--accent)"
									}
								>
									Fichas
								</Link>
							)}
						</li>
						<li aria-hidden="true" className="opacity-50">
							/
						</li>
						<li
							aria-current="page"
							title={draft.name}
							className="max-w-32 truncate font-medium sm:max-w-56"
						>
							{character.npc && "NPC · "}
							{draft.name || "Sem nome"}
						</li>
					</ol>
				</nav>
				{isOrdem ? (
					<h1 className="sr-only">
						Ficha de agente{" "}
						<span aria-hidden="true" className="mx-2 text-(--edge)">
							/
						</span>
						<span className="text-(--accent)">Painel de prontidão</span>
					</h1>
				) : (
					saveStatus
				)}
			</header>
			{offline && (
				<p role="status">
					Reconectando à mesa. Confira os valores antes de editar.
				</p>
			)}
			{levelUpState === "refresh-required" && (
				<div
					role="alert"
					className="flex flex-wrap items-center gap-2 border border-(--danger) p-3"
				>
					Dados da evolução ainda não atualizados. Edição temporariamente
					bloqueada.
					<RpgButton secondary onClick={retryLevelUpRefresh}>
						Recarregar ficha
					</RpgButton>
				</div>
			)}
			{status === "error" && (draftPending || skillsPending) && !conflict && (
				<div role="alert" className="flex flex-wrap items-center gap-2">
					Alterações pendentes não salvas.
					<RpgButton
						secondary
						onClick={retrySaves}
						disabled={levelUpState !== "idle"}
					>
						Tentar salvar alterações
					</RpgButton>
				</div>
			)}
			{conflict && (
				<div role="alert">
					Ficha alterada em outra tela. Rascunho preservado.
					<RpgButton
						onClick={async () => {
							const fresh = await queryClient
								.fetchQuery({
									...queries.character(sheetKey),
									staleTime: 0,
								})
								.catch(() => undefined);
							if (!fresh) {
								setStatus("error");
								return;
							}
							generation.current += 1;
							saveDraft.cancel();
							revision.current = fresh.revision;
							setConflict(false);
							const {
								description,
								appearance,
								personality,
								background,
								objective,
							} = draftRef.current;
							updateDraft({
								...createDraft(fresh),
								description,
								appearance,
								personality,
								background,
								objective,
							});
						}}
					>
						Recarregar ficha e salvar narrativa pendente
					</RpgButton>
				</div>
			)}
			{draft.systemData.kind === "ordem-paranormal" ? (
				<OrdemReadinessSheet
					editingLocked={levelUpState !== "idle"}
					identity={identity}
					summary={
						<OrdemHeaderStats
							characterId={sheetKey}
							value={draft.systemData}
							readiness
							progressionLocked={progressionLocked}
							onChange={(systemData) => updateDraft({ ...draft, systemData })}
						/>
					}
					status={saveStatus}
					readiness={
						<OrdemView
							npc={character.npc}
							value={draft.systemData}
							readiness
							onChange={(systemData) => updateDraft({ ...draft, systemData })}
						/>
					}
					panels={panels}
				/>
			) : (
				<>
					<h1 className="sr-only">
						Ficha de {draft.name || "personagem sem nome"}
					</h1>
					<div className="min-w-0 rounded-xl border border-(--edge)/60">
						<div className="grid min-w-0 gap-5 rounded-xl bg-(--surface) p-4 sm:p-5 @min-[53rem]:grid-cols-[24rem_minmax(0,1fr)] @min-[53rem]:items-center">
							{identity}
						</div>
					</div>
					{systemView}
					{panels}
				</>
			)}
		</div>
	);
}
