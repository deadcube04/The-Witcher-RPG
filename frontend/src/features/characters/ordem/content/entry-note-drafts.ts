type NoteDraft = Readonly<{
	value: string;
	state: "dirty" | "saving" | "failed";
}>;
type NoteSnapshot = ReadonlyMap<string, NoteDraft>;

export function noteDraftValue(
	snapshot: NoteSnapshot,
	entryId: string,
	persisted: string,
): string {
	return snapshot.get(entryId)?.value ?? persisted;
}

/**
 * Store owned by the content panel, not by the selected card. Only explicit
 * edits create a draft, so a remount or refetch cannot trigger a stale write.
 */
export function createEntryNoteDrafts() {
	let snapshot: NoteSnapshot = new Map();
	const listeners = new Set<() => void>();

	function set(entryId: string, draft?: NoteDraft) {
		const next = new Map(snapshot);
		if (draft) next.set(entryId, draft);
		else next.delete(entryId);
		snapshot = next;
		for (const listener of listeners) listener();
	}

	return {
		getSnapshot: () => snapshot,
		subscribe(listener: () => void) {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
		change(entryId: string, value: string) {
			if (snapshot.get(entryId)?.state === "saving") return;
			set(entryId, { value, state: "dirty" });
		},
		async commit(
			entryId: string,
			persisted: string,
			save: (notes: string) => Promise<unknown>,
			options?: { retry: boolean },
		) {
			const draft = snapshot.get(entryId);
			if (
				!draft ||
				draft.state === "saving" ||
				(draft.state === "failed" && !options?.retry)
			)
				return;
			if (draft.value === persisted) {
				set(entryId);
				return;
			}

			set(entryId, { value: draft.value, state: "saving" });
			try {
				// The caller updates the cache and awaits invalidation before
				// resolving, so the saved value survives a card remount.
				await save(draft.value);
				set(entryId);
			} catch {
				// The mutation reports its error. Retain the edit for retry.
				set(entryId, { value: draft.value, state: "failed" });
			}
		},
	};
}
