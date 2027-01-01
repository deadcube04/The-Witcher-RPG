import {
	activeSupplementIds,
	campaignRuleIds,
	combinedSupplement,
} from "@/shared/lib/active-supplements";
import { enabledSupplements } from "@/shared/contracts/campaign";
import type { Supplement } from "@/shared/contracts/supplement";
import { expandSupplementRuleIds } from "@/shared/lib/supplement-rules";
import type { CharacterInput } from "@/shared/contracts/character-sheet";
import type { Campaign } from "@/shared/contracts/campaign";
import { assistedTrailAvailable, manualCreationPowers, reconcileFixedSkills } from "@/features/characters/creation/assisted-creation";
import {
	applyCampaignProgression,
	campaignProgression,
} from "@/shared/lib/campaign-progression";
import type {
	CreationContext,
	Draft,
} from "@/features/characters/creation/model";
export function normalizeInput(
	input: CharacterInput,
	campaign?: Campaign,
	supplements?: Supplement[],
): CharacterInput {
	if (input.systemData.kind !== "ordem-paranormal") return input;
	const active = activeSupplementIds(
		campaign,
		input.supplementId,
		input.supplementIds,
	);
	const supplement = combinedSupplement(supplements, active);
	const d = applyCampaignProgression(
		input.systemData,
		campaignProgression(campaign, supplement),
	);
	const rules = expandSupplementRuleIds(
		supplement?.rules ?? [],
		campaign ? campaignRuleIds(campaign) : input.supplementRuleIds,
	);
	const enabled = (slug: string) =>
		supplement?.rules.some((r) => r.slug === slug && rules.includes(r.id));
	const reset =
		!active.length ||
		(supplements !== undefined &&
			((d.progressionMode === "patent" &&
				(!enabled("evolucao-por-patentes") ||
					!enabled("jogando-sem-sanidade"))) ||
				(d.progressionMode === "level-nex" &&
					!enabled("nex-experiencia-p100-separando-nivel-e-nex")) ||
				(d.progressionMode === "survivor" &&
					(!supplement?.survivor ||
						(campaign &&
							!enabledSupplements(campaign.settings).some((entry) =>
								entry.categories.includes("survivor"),
							))))));
	const classId =
		campaign &&
		campaign.settings.classes.mode === "selected" &&
		!campaign.settings.classes.allowedIds.includes(d.classId ?? "")
			? null
			: d.classId;
	const originId =
		campaign &&
		campaign.settings.origins.mode === "selected" &&
		!campaign.settings.origins.allowedIds.includes(d.originId ?? "")
			? null
			: d.originId;
	return {
		...input,
		...(campaign
			? { supplementId: null, supplementIds: [], supplementRuleIds: [] }
			: {}),
		systemData: {
			...d,
			classId,
			originId,
			trailId: classId === d.classId ? d.trailId : null,
			...(d.progressionMode === "survivor" && supplement?.survivor
				? {
						survivorClassId: supplement.survivor.id,
						survivorTrailId:
							(d.survivorStage ?? 1) >= 2 &&
							supplement.survivor.trails.some((t) => t.id === d.survivorTrailId)
								? d.survivorTrailId
								: null,
					}
				: {}),
			...(reset && d.progressionMode !== "nex"
				? {
						progressionMode: "nex",
						nex: 5,
						level: null,
						patent: null,
						survivorClassId: null,
						survivorStage: null,
						survivorTrailId: null,
					}
				: {}),
			...(campaign?.settings.assistedLevelUp
				? {
						progressionMode:
							campaign.settings.assistedLevelUp.initialLevel == null
								? ("nex" as const)
								: ("level-nex" as const),
						nex: campaign.settings.assistedLevelUp.initialNex,
						level: campaign.settings.assistedLevelUp.initialLevel,
						trailId: assistedTrailAvailable(
							campaign.settings.assistedLevelUp.initialNex,
							campaign.settings.assistedLevelUp.initialLevel,
						) && classId === d.classId ? d.trailId : null,
						patent: null,
						survivorClassId: null,
						survivorStage: null,
						survivorTrailId: null,
					}
				: {}),
			resources: {
				...d.resources,
				...(!active.length ? { determination: null } : {}),
			},
		},
	};
}
export function reconcileDraft(draft: Draft, context: CreationContext, assistedScopeCurrent = true): Draft {
	const d = draft.input.systemData;
	const input =
		d.kind === "ordem-paranormal"
			? {
					...draft.input,
					systemData: {
						...d,
						classId:
							d.classId &&
							context.options.classes.some((c) => c.id === d.classId)
								? d.classId
								: null,
						originId:
							d.originId &&
							context.options.origins.some((c) => c.id === d.originId)
								? d.originId
								: null,
						trailId:
							d.trailId &&
							(!context.assistedCreation || context.assistedCreation.trailAvailable) &&
							context.options.trails.some(
								(t) => t.id === d.trailId && t.classId === d.classId,
							)
								? d.trailId
								: null,
					},
				}
			: draft.input;
	const assisted = assistedScopeCurrent && JSON.stringify(input) === JSON.stringify(draft.input)
		? context.assistedCreation
		: null;
	const skills = draft.selections.skills.filter(
				(s) =>
					context.options.skills.some((o) => o.id === s.id) &&
					context.options.attributes.some((o) => o.id === s.attributeId) &&
					(!s.trainingLevelId ||
						context.options.trainingLevels.some(
							(o) => o.id === s.trainingLevelId,
						)),
			);
	return {
		...draft,
		input,
		skipped: assisted ? draft.skipped.filter((key) => key !== "skills") : draft.skipped,
		selections: {
			skills: assisted ? reconcileFixedSkills(skills, context.options, assisted.skills) : skills,
			powers: assisted
				? manualCreationPowers(draft.selections.powers, context.powers, assisted.automaticPowers.map((power) => power.id))
				: draft.selections.powers.filter((id) => context.powers.some((p) => p.id === id)),
			rituals: draft.selections.rituals.filter((id) =>
				context.rituals.some((p) => p.id === id),
			),
			items: draft.selections.items.filter((i) =>
				context.items.some((p) => p.id === i.id),
			),
		},
	};
}
