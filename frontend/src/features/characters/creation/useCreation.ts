import {
	activeSupplementIds,
	combinedSupplement,
} from "@/shared/lib/active-supplements";
import { useEffect, useState } from "react";
import { assessAssistedSkills, canChangeAssistedSkills, manualCreationPowers, assistedAuthorityMismatch } from "@/features/characters/creation/assisted-creation";
import { useForm } from "@tanstack/react-form";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queries } from "@/shared/api/queries";
import { current } from "@/shared/api/access";
import {
	characterInputSchema,
	type CharacterInput,
} from "@/shared/contracts/character-sheet";
import type { Campaign } from "@/shared/contracts/campaign";
import {
	normalizeInput,
	reconcileDraft,
} from "@/features/characters/creation/validation";
import {
	readDraft,
	useDraftPersistence,
} from "@/features/characters/creation/persistence";
import {
	creationApi,
	emptySelections,
	phases,
	tabs,
	countSelected,
	pendingChoices,
	type Draft,
	type Decision,
	type Go,
	type OptionalChoice,
	type Selections,
} from "@/features/characters/creation/model";

export type CreationProps = {
	initial: CharacterInput;
	campaigns: Campaign[];
	pending: boolean;
	onSave: (draft: Draft) => Promise<string | undefined>;
};
function fresh(input: CharacterInput): Draft {
	if (input.systemData.kind === "ordem-paranormal")
		input = {
			...input,
			systemData: {
				...input.systemData,
				attributes: {
					agility: 1,
					strength: 1,
					intellect: 1,
					presence: 1,
					vigor: 1,
				},
			},
		};
	return {
		version: 2,
		creationId: crypto.randomUUID(),
		input,
		selections: emptySelections,
		phase: "identity",
		completed: [],
		skipped: [],
	};
}
function useCreationContext(
	{
		systemId,
		campaignId,
		supplementId,
		supplementIds,
		supplementRuleIds,
		systemData,
	}: CharacterInput,
	enabled: boolean,
	settings?: Campaign["settings"],
) {
	const scope = JSON.stringify([
		current()?.id,
		settings,
		systemId,
		campaignId,
		supplementId,
		supplementIds,
		supplementRuleIds,
	]);
	const profile =
		systemData.kind === "ordem-paranormal"
			? JSON.stringify([
					systemData.progressionMode,
					systemData.classId,
					systemData.survivorClassId,
					systemData.survivorStage,
					systemData.nex,
					systemData.patent,
					systemData.level,
				])
			: systemData.kind;
	return useQuery({
		queryKey: ["character-creation", scope, profile, systemData],
		queryFn: ({ signal }) =>
			creationApi.context(
				{
					systemId,
					campaignId,
					supplementId,
					supplementIds,
					supplementRuleIds,
					systemData,
				},
				signal,
			),
		enabled,
		placeholderData: (old, query) => {
			if (!old || query?.queryKey[1] !== scope) return undefined;
			if (settings?.assistedLevelUp)
				return { ...old, resources: null, powers: [], assistedCreation: null };
			return query.queryKey[2] === profile
				? old
				: { ...old, resources: null, powers: [] };
		},
		gcTime: 60000,
		staleTime: 0,
	});
}
export function useCreation({
	initial,
	campaigns,
	pending,
	onSave,
}: CreationProps) {
	const queryClient = useQueryClient();
	const [recovery, setRecovery] = useState(() =>
		readDraft(initial.systemId, initial.campaignId),
	);
	const [draft, setDraft] = useState<Draft>(
		() => recovery.draft ?? fresh(initial),
	);
	const [navigation, setNavigation] = useState<{
		decision?: Decision;
		direction: number;
		key: number;
	}>({ direction: 1, key: 0 });
	const [notice, setNotice] = useState("");
	const [photoBusy, setPhotoBusy] = useState(false);
	const [savedId, setSavedId] = useState<string>();
	const [enlarged, setEnlarged] = useState(false);
	const busy = pending || photoBusy || !!savedId;
	const ready = !recovery.draft;
	const { input, phase } = draft;
	const campaign = campaigns.find((c) => c.id === input.campaignId);
	const assisted = !!campaign?.settings.assistedLevelUp;
	const supplements = useQuery(queries.supplements);
	const authorityKey = JSON.stringify([campaign?.id, campaign?.settings.assistedLevelUp ?? null]);
	const [previousAuthority, setPreviousAuthority] = useState(authorityKey);
	if (ready && previousAuthority !== authorityKey) {
		setPreviousAuthority(authorityKey);
		const normalized = normalizeInput(input, campaign, supplements.data);
		if (JSON.stringify(normalized) !== JSON.stringify(input)) {
			setDraft((d) => ({ ...d, input: normalized }));
			setNotice("A campanha mudou. Recalculamos a progressão inicial; revise as escolhas.");
		}
	}
	const supplement = combinedSupplement(
		supplements.data,
		activeSupplementIds(campaign, input.supplementId, input.supplementIds),
	);
	const [untouched, setUntouched] = useState(
		recovery.draft ? undefined : draft,
	);
	const started = draft !== untouched;
	const persistence = useDraftPersistence(draft, started && ready && !savedId);
	const context = useCreationContext(input, ready, campaign?.settings);
	const currentContext = context.data && !context.isPlaceholderData &&
		!context.isFetching && !context.isError ? context.data : undefined;
	const contextForAuthority = context.data && !context.isPlaceholderData && !context.isError
		? context.data : undefined;
	const authorityMismatch = !!input.campaignId && !!contextForAuthority &&
		assistedAuthorityMismatch(
			campaign?.settings.assistedLevelUp ?? null,
			contextForAuthority.assistedCreation,
		);
	const [waitingForAgreement, setWaitingForAgreement] = useState(false);
	if (authorityMismatch && !waitingForAgreement) setWaitingForAgreement(true);
	else if (waitingForAgreement && currentContext && !authorityMismatch)
		setWaitingForAgreement(false);
	const modeMismatch = authorityMismatch || (waitingForAgreement && !currentContext);
	useEffect(() => {
		if (authorityMismatch)
			void queryClient.invalidateQueries({ queryKey: queries.characterCampaigns.queryKey, exact: true });
	}, [queryClient, authorityMismatch, authorityKey]);
	const refreshCampaignRules = async () => {
		await queryClient.invalidateQueries({
			queryKey: queries.characterCampaigns.queryKey,
			exact: true,
		});
		await context.refetch();
	};
	const assistedCreation = assisted && !modeMismatch ? currentContext?.assistedCreation ?? null : null;
	const assessment = assistedCreation && currentContext
		? assessAssistedSkills(draft.selections.skills, currentContext.options, assistedCreation.skills)
		: null;
	const issues = pendingChoices(input);
	if (modeMismatch || (assisted && !assistedCreation))
		issues.push({
			phase: "attributes",
			decision: "skills",
			label: "Aguardar as regras atualizadas da criação assistida",
		});
	else if (assessment && !assessment.valid)
		issues.push({
			phase: "attributes",
			decision: "skills",
			label: assessment.remaining < 0
				? "Ajustar as perícias treinadas acima do limite"
				: assessment.remaining > 0
					? "Completar as perícias treinadas obrigatórias"
					: "Revisar os treinamentos e grupos obrigatórios",
		});
	const missingAssistedRules = assisted && !!currentContext && !assistedCreation && !modeMismatch;
	const displayContext = !context.data
		? undefined
		: !assisted
			? { ...context.data, assistedCreation: null }
			: !assistedCreation
				? { ...context.data, assistedCreation: null, resources: null, powers: [] }
				: context.data;
	if (!assisted && context.data && input.systemData.kind === "ordem-paranormal") {
		const options = context.data.options;
		const originId = input.systemData.originId;
		const origin = options.origins.find((item) => item.id === originId);
		if (origin?.slug === "as09-treinado-pela-hell-hunters") {
			const trained = (slug: string) => {
				const skill = options.skills.find((item) => item.slug === slug);
				const selected = draft.selections.skills.find(
					(item) => item.id === skill?.id,
				);
				return (
					(options.trainingLevels.find(
						(level) => level.id === selected?.trainingLevelId,
					)?.bonus ?? 0) >= 5
				);
			};
			if (
				!(trained("luta") && trained("fortitude")) &&
				!(trained("pontaria") && trained("reflexos"))
			) {
				issues.push({
					phase: "attributes",
					decision: "skills",
					label: "Escolher o par de perícias da Hell Hunters",
				});
			}
		}
	}
	const [last, setLast] = useState<{
		context: typeof context.data;
		rules: typeof supplements.data;
		creationId: string;
	}>();
	if (
		ready &&
		context.data &&
		!context.isPlaceholderData &&
		!context.isFetching &&
		!context.isError &&
		!modeMismatch &&
		(!assisted || !!assistedCreation) &&
		(last?.context !== context.data ||
			last?.rules !== supplements.data ||
			last?.creationId !== draft.creationId)
	) {
		setLast({
			creationId: draft.creationId,
			context: context.data,
			rules: supplements.data,
		});
		const normalized = normalizeInput(input, campaign, supplements.data);
		const checked = reconcileDraft(
			{ ...draft, input: normalized },
			{ ...context.data, assistedCreation: assistedCreation },
			JSON.stringify(normalized) === JSON.stringify(input),
		);
		if (JSON.stringify(checked) !== JSON.stringify(draft)) {
			const changed =
				JSON.stringify(checked.input) !== JSON.stringify(draft.input);
			setDraft({
				...checked,
				completed: draft.completed.filter(
					(p) =>
						p !== "review" &&
						!(changed && p === "class") &&
						!(
							p === "attributes" &&
							checked.selections.skills.length !==
								draft.selections.skills.length
						) &&
						!(
							p === "arsenal" &&
							tabs.some(
								(t) =>
									checked.selections[t].length !== draft.selections[t].length,
							)
						),
				),
			});
			setNotice(
				assisted
					? "Recalculamos as concessões obrigatórias. As escolhas manuais ainda disponíveis foram mantidas; ajuste eventuais excedentes."
					: "As regras mudaram. Removemos as escolhas que deixaram de estar disponíveis.",
			);
		}
	}
	const advanceBlocked = modeMismatch || (assisted && phase === "attributes" && !assessment?.valid);
	const blocked =
		!!issues.length ||
		modeMismatch ||
		(assisted && !assessment?.valid) ||
		!context.data ||
		context.isFetching ||
		context.isError ||
		context.isPlaceholderData ||
		!context.data.resources;
	const form = useForm({
		defaultValues: input,
		validators: { onSubmit: characterInputSchema },
		onSubmit: async () => {
			if (blocked || busy) return;
			persistence.flush();
			const id = await onSave(draft);
			if (id) {
				persistence.discard();
				setSavedId(id);
			}
		},
	});
	const go: Go = (next, decision) => {
		if (busy || modeMismatch) return;
		setEnlarged(false);
		setNavigation((n) => ({
			decision,
			direction: phases.indexOf(next) >= phases.indexOf(phase) ? 1 : -1,
			key: n.key + 1,
		}));
		setDraft((d) => ({ ...d, phase: next }));
	};
	const update = (next: CharacterInput) => {
		if (modeMismatch) return;
		const normalized = normalizeInput(
			next,
			campaigns.find((c) => c.id === next.campaignId),
			supplements.data,
		);
		if (
			JSON.stringify(normalized.systemData) !== JSON.stringify(next.systemData)
		)
			setNotice("Ajustamos a progressão e as escolhas às regras disponíveis.");
		if (
			input.systemId !== next.systemId ||
			input.campaignId !== next.campaignId
		) {
			persistence.flush();
			const found = readDraft(next.systemId, next.campaignId);
			setRecovery(found);
			setDraft(
				found.draft ?? {
					...draft,
					input: normalized,
					creationId: crypto.randomUUID(),
				},
			);
			return;
		}
		setDraft((d) => ({ ...d, input: normalized }));
	};
	const select = (selections: Selections, key: OptionalChoice) => {
		if (modeMismatch) return;
		if (assisted && (key === "skills" || key === "powers")) {
			if (!assistedCreation || !currentContext) return;
			if (key === "skills" && !canChangeAssistedSkills(
				draft.selections.skills, selections.skills, currentContext.options, assistedCreation.skills,
			)) return;
			if (key === "powers") selections = {
				...selections,
				powers: manualCreationPowers(
					selections.powers,
					currentContext.powers,
					assistedCreation.automaticPowers.map((power) => power.id),
				),
			};
		}
		setDraft((d) => ({
			...d,
			selections,
			skipped: d.skipped.filter((k) => k !== key),
		}));
	};
	const advance = (skip = false) => {
		const next = phases[phases.indexOf(phase) + 1];
		if (!next || busy || advanceBlocked || (assisted && phase === "attributes" && skip)) return;
		setDraft((d) => ({
			...d,
			completed: [...new Set([...d.completed, phase])],
			skipped: skip
				? [
						...new Set([
							...d.skipped,
							...(phase === "attributes" ? ["skills" as const] : tabs).filter(
								(k) => !countSelected(d.selections, k),
							),
						]),
					]
				: d.skipped,
		}));
		go(next);
	};
	const skipTab = (key: OptionalChoice) => {
		if (assisted && key === "skills") return;
		if (!countSelected(draft.selections, key))
			setDraft((d) => ({ ...d, skipped: [...new Set([...d.skipped, key])] }));
		if (key === "items") advance();
	};
	const resume = (restart = false) => {
		if (restart) {
			persistence.discard();
			const blank = fresh({
				...initial,
				systemId: input.systemId,
				campaignId: input.campaignId,
			});
			const normalizedBlank = assisted
				? { ...blank, input: normalizeInput(blank.input, campaign, supplements.data) }
				: blank;
			setDraft(normalizedBlank);
			setUntouched(normalizedBlank);
		} else if (assisted) {
			setDraft((d) => ({ ...d, input: normalizeInput(d.input, campaign, supplements.data) }));
		}
		setRecovery({ draft: null, error: recovery.error });
	};
	return {
		started,
		draft,
		navigation,
		notice,
		setNotice,
		setPhotoBusy,
		savedId,
		enlarged,
		setEnlarged,
		busy,
		ready,
		campaign,
		supplement,
		persistence,
		context,
		displayContext,
		assisted,
		assistedCreation,
		missingAssistedRules,
		modeMismatch,
		refreshCampaignRules,
		advanceBlocked,
		issues,
		blocked,
		go,
		update,
		select,
		advance,
		skipTab,
		resume,
		recovery,
		submit: () => {
			form.reset(draft.input);
			void form.handleSubmit();
		},
	};
}
