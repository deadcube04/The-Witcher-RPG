import { useState, useSyncExternalStore } from "react";
import {
	createEntryNoteDrafts,
	noteDraftValue,
} from "@/features/characters/ordem/content/entry-note-drafts";
import type { EntryNotesBinding } from "@/features/characters/ordem/content/EntryNotesInput";

export function useEntryNoteDrafts() {
	const [drafts] = useState(createEntryNoteDrafts);
	const snapshot = useSyncExternalStore(drafts.subscribe, drafts.getSnapshot);
	return {
		bind(
			entryId: string,
			persisted: string,
			save: (notes: string) => Promise<unknown>,
		): EntryNotesBinding {
			return {
				value: noteDraftValue(snapshot, entryId, persisted),
				failed: snapshot.get(entryId)?.state === "failed",
				onChange: (notes) => drafts.change(entryId, notes),
				onBlur: () => void drafts.commit(entryId, persisted, save),
				onRetry: () =>
					void drafts.commit(entryId, persisted, save, { retry: true }),
			};
		},
		pending: [...snapshot.values()].some((draft) => draft.state === "saving"),
	};
}
