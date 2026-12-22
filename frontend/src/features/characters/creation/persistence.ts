import { useCallback, useEffect, useState, useRef } from "react";
import { useDebouncer } from "@tanstack/react-pacer";
import { storageKeyFor } from "@/shared/api/access";
import {
	draftSchema,
	legacySchema,
	phases,
	pendingChoices,
	type Draft,
	type OptionalChoice,
	type Phase,
} from "@/features/characters/creation/model";

const previousPhases: Phase[] = [
	"identity",
	"identity",
	"identity",
	"class",
	"class",
	"class",
	"attributes",
	"attributes",
	"arsenal",
	"arsenal",
	"arsenal",
	"identity",
	"review",
];
const previousChoices: OptionalChoice[] = [
	"skills",
	"powers",
	"rituals",
	"items",
];
function draftKey(
	prefix: string,
	system: string,
	campaign: string | null,
	version = 2,
): string {
	return `${prefix}:v${version}:${system}:${campaign ?? "standalone"}`;
}
function migrate(raw: unknown): Draft | null {
	const parsed = legacySchema.safeParse(raw);
	if (!parsed.success) return null;
	const { creationId, input, selections, step, completed, skipped } =
		parsed.data;
	const d = input.systemData;
	const survivor =
		d.kind === "ordem-paranormal" && d.progressionMode === "survivor";
	const required: Record<Phase, number[]> = {
		identity: input.campaignId ? [2, 11] : [0, 1, 2, 11],
		class: survivor ? ((d.survivorStage ?? 1) < 2 ? [4] : [4, 5]) : [3, 4, 5],
		attributes: [6, 7],
		arsenal: [8, 9, 10],
		review: [12],
	};
	const pending = pendingChoices(input);
	return {
		creationId,
		input,
		selections,
		version: 2,
		phase: previousPhases[step],
		completed: phases.filter(
			(p) =>
				!pending.some((i) => i.phase === p) &&
				required[p].every((n) => completed.includes(n) || skipped.includes(n)),
		),
		skipped: previousChoices.filter((_, i) => skipped.includes(i + 7)),
	};
}
type Recovery = { draft: Draft | null; error: string | null };
export function readDraft(system: string, campaign: string | null): Recovery {
	try {
		const prefix = storageKeyFor("character-creation");
		const key = draftKey(prefix, system, campaign);
		const oldKey = draftKey(prefix, system, campaign, 1);
		const current = localStorage.getItem(key);
		const raw = current ?? localStorage.getItem(oldKey);
		if (raw === null) return { draft: null, error: null };
		const data: unknown = JSON.parse(raw);
		const draft =
			current === null ? migrate(data) : draftSchema.safeParse(data).data;
		if (
			!draft ||
			draft.input.systemId !== system ||
			draft.input.campaignId !== campaign
		)
			return {
				draft: null,
				error: "O rascunho salvo é incompatível. Comece uma nova criação.",
			};
		if (current === null) {
			try {
				localStorage.setItem(key, JSON.stringify(draft));
				localStorage.removeItem(oldKey);
			} catch {
				return {
					draft,
					error:
						"O rascunho anterior foi mantido. Não foi possível concluir a migração.",
				};
			}
		}
		return { draft, error: null };
	} catch {
		return {
			draft: null,
			error: "Não foi possível recuperar o rascunho local.",
		};
	}
}
export function useDraftPersistence(draft: Draft, enabled: boolean) {
	const [prefix] = useState(() => storageKeyFor("character-creation"));
	const [saved, setSaved] = useState<Draft>();
	const [error, setError] = useState<string | null>(null);
	const pending = useRef<Draft | null>(null);
	const save = useCallback(
		(value: Draft) => {
			try {
				localStorage.setItem(
					draftKey(prefix, value.input.systemId, value.input.campaignId),
					JSON.stringify(value),
				);
				pending.current = null;
				setSaved(value);
				setError(null);
			} catch {
				setError(
					"Não foi possível salvar neste navegador. Mantenha a página aberta até concluir.",
				);
			}
		},
		[prefix],
	);
	const debouncer = useDebouncer(save, { wait: 400 });
	useEffect(() => {
		if (enabled) {
			pending.current = draft;
			debouncer.maybeExecute(draft);
		}
		return () => debouncer.cancel();
	}, [draft, enabled, debouncer]);
	useEffect(() => {
		const flush = () => {
			if (pending.current) save(pending.current);
		};
		window.addEventListener("pagehide", flush);
		return () => {
			window.removeEventListener("pagehide", flush);
			flush();
		};
	}, [save]);
	return {
		error,
		saved: saved === draft,
		flush: () => {
			if (pending.current) save(pending.current);
		},
		discard: () => {
			pending.current = null;
			debouncer.cancel();
			try {
				for (const v of [1, 2])
					localStorage.removeItem(
						draftKey(prefix, draft.input.systemId, draft.input.campaignId, v),
					);
			} catch {
				setError("Não foi possível excluir o rascunho local.");
			}
		},
	};
}
