import { deepEqual, equal, rejects } from "node:assert/strict";
import { test } from "node:test";
import { createLevelUpCoordinator } from "@/features/characters/level-up-coordinator";

function deferred() {
	let resolve: () => void = () => {};
	const promise = new Promise<void>((yes) => {
		resolve = yes;
	});
	return { promise, resolve };
}

test("dirty skill or sheet changes prevent resolving an assisted level-up", async () => {
	const gate = createLevelUpCoordinator();
	const calls: string[] = [];
	await rejects(
		gate.run({
			isClean: () => false,
			drain: async () => {},
			mutate: async () => { calls.push("choice"); },
			refresh: async () => { calls.push("refresh"); },
		}),
	);
	deepEqual(calls, []);
	equal(gate.getSnapshot(), "idle");
});

test("the choice waits for queued saves, then holds the lock through refresh", async () => {
	const gate = createLevelUpCoordinator();
	const queuedSave = deferred();
	const refreshing = deferred();
	const refreshStarted = deferred();
	const calls: string[] = [];
	const pending = gate.run({
		isClean: () => true,
		drain: () => queuedSave.promise,
		mutate: async () => { calls.push("choice"); },
		refresh: async () => {
			calls.push("refresh");
			refreshStarted.resolve();
			await refreshing.promise;
		},
	});
	equal(gate.getSnapshot(), "running");
	deepEqual(calls, []);
	await rejects(gate.run({
		isClean: () => true,
		drain: async () => {},
		mutate: async () => {},
		refresh: async () => {},
	}));
	queuedSave.resolve();
	await refreshStarted.promise;
	deepEqual(calls, ["choice", "refresh"]);
	equal(gate.getSnapshot(), "running");
	refreshing.resolve();
	await pending;
	equal(gate.getSnapshot(), "idle");
});

test("queued saves are checked again before any change to progression", async () => {
	const gate = createLevelUpCoordinator();
	const queuedSave = deferred();
	let clean = true;
	let mutationCalled = false;
	const pending = gate.run({
		isClean: () => clean,
		drain: () => queuedSave.promise,
		mutate: async () => { mutationCalled = true; },
		refresh: async () => {},
	});
	clean = false;
	queuedSave.resolve();
	await rejects(pending);
	equal(mutationCalled, false);
	equal(gate.getSnapshot(), "idle");
});

test("failed refresh after mutation keeps edits locked until explicit refresh retry", async () => {
	const gate = createLevelUpCoordinator();
	const calls: string[] = [];
	const input = {
		isClean: () => true,
		drain: async () => {},
		mutate: async () => { calls.push("choice"); },
		refresh: async () => { throw new Error("offline"); },
	};
	await rejects(gate.run(input));
	equal(gate.getSnapshot(), "refresh-required");
	await rejects(gate.run(input));
	await rejects(gate.retryRefresh(input.refresh));
	equal(gate.getSnapshot(), "refresh-required");
	await gate.retryRefresh(async () => { calls.push("refresh"); });
	equal(gate.getSnapshot(), "idle");
	deepEqual(calls, ["choice", "refresh"]);
});

test("failed mutation still refreshes before the sheet becomes editable", async () => {
	const gate = createLevelUpCoordinator();
	let refreshed = false;
	await rejects(
		gate.run({
			isClean: () => true,
			drain: async () => {},
			mutate: async () => { throw new Error("request failed"); },
			refresh: async () => { refreshed = true; },
		}),
		/request failed/,
	);
	equal(refreshed, true);
	equal(gate.getSnapshot(), "idle");
});
