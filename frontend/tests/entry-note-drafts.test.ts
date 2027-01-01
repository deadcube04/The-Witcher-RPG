import { equal, deepEqual } from "node:assert/strict";
import { test } from "node:test";
import {
	createEntryNoteDrafts,
	noteDraftValue,
} from "@/features/characters/ordem/content/entry-note-drafts";

function deferred() {
	let resolve: () => void = () => {};
	let reject: (reason: Error) => void = () => {};
	const promise = new Promise<void>((yes, no) => {
		resolve = yes;
		reject = no;
	});
	return { promise, resolve, reject };
}

test("revisiting notes while the first save is pending preserves the edited value", async () => {
	const drafts = createEntryNoteDrafts();
	const request = deferred();
	const saved: string[] = [];
	const save = (notes: string) => {
		saved.push(notes);
		return request.promise;
	};
	const render = (id: string, notes: string) =>
		noteDraftValue(drafts.getSnapshot(), id, notes);

	drafts.change("a", "nova");
	const pending = drafts.commit("a", "antiga", save);

	// Select B and return to A while its PATCH and query refetch are pending.
	equal(render("b", "outra nota"), "outra nota");
	equal(render("a", "antiga"), "nova");
	equal(drafts.getSnapshot().get("a")?.state, "saving");
	await drafts.commit("a", "antiga", save);
	deepEqual(saved, ["nova"]);

	// A successful mutation refreshes the query before clearing the draft.
	request.resolve();
	await pending;
	equal(render("a", "nova"), "nova");

	// Focusing and blurring now doesn't send the old cached text.
	await drafts.commit("a", "nova", save);
	deepEqual(saved, ["nova"]);
});

test("unmodified notes always follow a newer committed server value", async () => {
	const drafts = createEntryNoteDrafts();
	const saved: string[] = [];
	equal(noteDraftValue(drafts.getSnapshot(), "a", "old"), "old");
	equal(noteDraftValue(drafts.getSnapshot(), "a", "updated"), "updated");
	await drafts.commit("a", "updated", async (notes) => {
		saved.push(notes);
	});
	deepEqual(saved, []);
});

test("a rejected save leaves the draft available after selection and allows retry", async () => {
	const drafts = createEntryNoteDrafts();
	const request = deferred();
	drafts.change("a", "nova");
	const pending = drafts.commit("a", "antiga", () => request.promise);
	request.reject(new Error("offline"));
	await pending;

	equal(noteDraftValue(drafts.getSnapshot(), "b", "outra"), "outra");
	equal(noteDraftValue(drafts.getSnapshot(), "a", "antiga"), "nova");
	const saved: string[] = [];
	const save = async (notes: string) => {
		saved.push(notes);
	};
	// A later blur alone is not an explicit retry of a failed mutation.
	await drafts.commit("a", "antiga", save);
	deepEqual(saved, []);
	equal(drafts.getSnapshot().get("a")?.state, "failed");
	await drafts.commit("a", "antiga", save, { retry: true });
	deepEqual(saved, ["nova"]);
	equal(noteDraftValue(drafts.getSnapshot(), "a", "nova"), "nova");
	equal(drafts.getSnapshot().has("a"), false);
});

test("a draft changed back to its server value is not saved", async () => {
	const drafts = createEntryNoteDrafts();
	const saved: string[] = [];
	drafts.change("a", "temp");
	drafts.change("a", "original");
	await drafts.commit("a", "original", async (notes) => {
		saved.push(notes);
	});
	deepEqual(saved, []);
	equal(drafts.getSnapshot().has("a"), false);
});

test("an emptied note is preserved as an explicit draft", async () => {
	const drafts = createEntryNoteDrafts();
	const saved: string[] = [];
	drafts.change("a", "");
	equal(noteDraftValue(drafts.getSnapshot(), "a", "original"), "");
	await drafts.commit("a", "original", async (notes) => {
		saved.push(notes);
	});
	deepEqual(saved, [""]);
});
