import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDebouncer } from "@tanstack/react-pacer";
import { type ReactNode, useEffect, useRef, useState } from "react";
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
import { OrdemSheetPaper } from "@/features/characters/ordem/OrdemSheetPaper";
import type { AutoSaveStatus } from "@/features/characters/useAutoSaveIndicator";

type Props = {
	character: CharacterSheet;
	campaignReference: ReactNode;
};

function createDraft(character: CharacterSheet): CharacterInput {
	return {
		name: character.name,
		imageUrl: character.imageUrl,
		systemId: character.systemId,
		campaignId: character.campaignId,
		supplementId: character.supplementId,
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
	campaignReference,
}: Props) {
	const [draft, setDraft] = useState<CharacterInput>(() =>
		createDraft(character),
	);
	const queryClient = useQueryClient();
	const scene = useQuery(activeQuery).data?.scene;
	const offline = useCombatSync(
		scene?.participants.some((p) => p.referenceId === character.id)
			? scene
			: null,
	);
	const skillsQuery = useQuery(queries.skills(character.id));
	const [skills, setSkills] = useState<CharacterSkill[]>([]);
	const [status, setStatus] = useState<AutoSaveStatus>("saved");
	const draftRef = useRef(draft);
	const generation = useRef(0);
	const revision = useRef(character.revision);
	const dirty = useRef(false);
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
	const queueRef = useRef<Promise<void>>(Promise.resolve());
	const initializedSkills = useRef(false);
	useEffect(() => {
		if (!initializedSkills.current && skillsQuery.data) {
			setSkills(skillsQuery.data);
			skillsRef.current = skillsQuery.data;
			initializedSkills.current = true;
		}
	}, [skillsQuery.data]);
	const saveDraft = useDebouncer(
		() => {
			const snapshot = draftRef.current;
			const queued = generation.current;
			const version = versionRef.current;
			queueRef.current = queueRef.current.then(async () => {
				try {
					if (queued !== generation.current) return;
					const saved = await characterApi.update(character.id, {
						...snapshot,
						expectedRevision: revision.current,
					});
					if (queued !== generation.current) return;
					revision.current = saved.revision;
					if (draftRef.current === snapshot) {
						dirty.current = false;
						draftRef.current = createDraft(saved);
						setDraft(draftRef.current);
						setConflict(false);
					}

					queryClient.setQueryData(keys.character(character.id), saved);
					void queryClient.invalidateQueries({ queryKey: keys.characters });
					void queryClient.invalidateQueries({
						queryKey: keys.skills(character.id),
					});
					void queryClient.invalidateQueries({
						queryKey: keys.attacks(character.id),
					});
					if (version === versionRef.current) setStatus("saved");
				} catch (error: unknown) {
					if (queued !== generation.current) return;
					if (error instanceof ApiError && error.code === "CONFLICT") {
						setConflict(true);
						void queryClient.invalidateQueries({
							queryKey: keys.character(character.id),
						});
					}
					if (version === versionRef.current) setStatus("error");
				}
			});
		},
		{ wait: 700 },
	);
	const saveSkills = useDebouncer(
		() => {
			const snapshot = skillsRef.current;
			const version = versionRef.current;
			queueRef.current = queueRef.current.then(async () => {
				try {
					const saved = await characterApi.updateSkills(
						character.id,
						snapshot.map((skill) => ({
							id: skill.id,
							attributeId: skill.attributeId,
							trainingLevelId: skill.trainingLevelId,
							otherBonus: skill.otherBonus,
						})),
					);
					queryClient.setQueryData(keys.skills(character.id), saved);
					void queryClient.invalidateQueries({
						queryKey: keys.attacks(character.id),
					});
					if (version === versionRef.current) setStatus("saved");
				} catch {
					if (version === versionRef.current) setStatus("error");
				}
			});
		},
		{ wait: 700 },
	);
	const updateDraft = (next: CharacterInput) => {
		dirty.current = true;
		setDraft(next);
		draftRef.current = next;
		versionRef.current += 1;
		setStatus("pending");
		saveDraft.maybeExecute();
	};
	const updateSkills = (next: CharacterSkill[]) => {
		setSkills(next);
		skillsRef.current = next;
		versionRef.current += 1;
		setStatus("pending");
		saveSkills.maybeExecute();
	};
	const View = characterSheetRegistry.get(draft.systemData.kind)?.View;
	const identity = (
		<CharacterIdentity
			character={draft}
			campaignReference={campaignReference}
			onChange={updateDraft}
		/>
	);
	const systemView = View && (
		<View
			value={draft.systemData}
			onChange={(systemData) => updateDraft({ ...draft, systemData })}
		/>
	);
	const panels = (
		<CharacterPanels
			character={draft}
			characterId={character.id}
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
	return (
		<div className="mx-auto max-w-[1480px] space-y-4 font-sans">
			<header className="flex min-w-0 items-center justify-between gap-3">
				<nav
					aria-label="Caminho da ficha"
					className="min-w-0 text-sm font-semibold text-(--accent)"
				>
					<ol className="flex min-w-0 items-center gap-2">
						<li className="shrink-0">
							<Link
								to="/characters"
								className="inline-flex min-h-11 items-center hover:underline focus-visible:outline-2 focus-visible:outline-(--accent)"
							>
								Fichas
							</Link>
						</li>
						<li aria-hidden="true" className="opacity-50">
							/
						</li>
						<li
							aria-current="page"
							title={draft.name}
							className="max-w-32 truncate font-medium sm:max-w-56"
						>
							{draft.name || "Sem nome"}
						</li>
					</ol>
				</nav>
				<div className="flex shrink-0 items-center gap-1 sm:gap-2">
					<AutoSaveIndicator status={status} />
					<CharacterDeleteAction character={character} />
				</div>
			</header>
			{offline && (
				<p role="status">
					Reconectando à mesa. Confira os valores antes de editar.
				</p>
			)}
			{conflict && (
				<div role="alert">
					Ficha alterada em outra tela. Rascunho preservado.
					<RpgButton
						onClick={async () => {
							const fresh = await queryClient
								.fetchQuery({
									...queries.character(character.id),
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
				<OrdemSheetPaper>
					<div className="mt-4 grid min-w-0 items-start gap-5 @min-[56rem]:grid-cols-[minmax(22rem,2fr)_minmax(0,3fr)] @min-[56rem]:gap-6">
						<div className="grid min-w-0 gap-4">
							{identity}
							<OrdemHeaderStats
								value={draft.systemData}
								onChange={(systemData) => updateDraft({ ...draft, systemData })}
							/>
							{systemView}
						</div>
						{panels}
					</div>
				</OrdemSheetPaper>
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
