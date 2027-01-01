type LevelUpState = "idle" | "running" | "refresh-required";
type Action = () => Promise<unknown>;

type LevelUpOperation = {
	isClean: () => boolean;
	drain: Action;
	mutate: Action;
	refresh: Action;
};

/**
 * Serializes assisted progression with editable sheet saves. A failed
 * refresh leaves the sheet locked so stale full-sheet writes cannot undo
 * an already committed progression change.
 */
export function createLevelUpCoordinator() {
	let state: LevelUpState = "idle";
	const listeners = new Set<() => void>();
	function set(next: LevelUpState) {
		state = next;
		for (const listener of listeners) listener();
	}
	return {
		getSnapshot: () => state,
		subscribe(listener: () => void) {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
		async run(operation: LevelUpOperation) {
			if (state !== "idle" || !operation.isClean())
				throw new Error("Salve as alterações da ficha antes de evoluir.");
			set("running");
			let nextState: LevelUpState = "idle";
			try {
				await operation.drain();
				if (!operation.isClean())
					throw new Error("Ainda há alterações pendentes na ficha.");
				let outcome: { ok: true } | { ok: false; error: unknown };
				try {
					await operation.mutate();
					outcome = { ok: true };
				} catch (error) {
					outcome = { ok: false, error };
				}
				// A request error may be ambiguous: reconcile with the server
				// even if no success response arrived.
				try {
					await operation.refresh();
				} catch (error) {
					nextState = "refresh-required";
					throw error;
				}
				if (!outcome.ok) throw outcome.error;
			} finally {
				set(nextState);
			}
		},
		async retryRefresh(refresh: Action) {
			if (state !== "refresh-required") return;
			set("running");
			try {
				await refresh();
				set("idle");
			} catch (error) {
				set("refresh-required");
				throw error;
			}
		},
	};
}
