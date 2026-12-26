import { NotificationAction } from "@/shared/lib/notification-messages";
import { storageKeyFor } from "@/shared/api/access";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { confirmationSchema } from "@/shared/contracts/combat";
import { useRef, useState } from "react";
import { ApiError } from "@/shared/api/client";
import { combatApi } from "@/shared/api/combat";
import { keys } from "@/shared/api/queries";
import { activeQuery, command, sceneQuery } from "@/features/combat/queries";
import type {
	Scene,
	Intent,
	Start,
	Confirmation,
} from "@/shared/contracts/combat";
export type Send = (intent: Intent, key?: string, done?: () => void) => void;
function recover(key: string): Confirmation | null {
	try {
		const raw: unknown = JSON.parse(
			sessionStorage.getItem(storageKeyFor(key)) ?? "null",
		);
		const parsed = confirmationSchema.safeParse(raw);
		return parsed.success ? parsed.data : null;
	} catch {
		return null;
	}
}
function remember(key: string, input: Confirmation | null) {
	try {
		if (input)
			sessionStorage.setItem(storageKeyFor(key), JSON.stringify(input));
		else sessionStorage.removeItem(storageKeyFor(key));
	} catch {
		/* Private browsing can restrict storage. The current tab retains the receipt key. */
	}
}
export function useCombatCommand(campaignId: string) {
	const key = "nexus:pending-combat:" + campaignId;
	const [recovered] = useState(() => recover(key));
	const client = useQueryClient();
	const pending = useRef<{ input: Confirmation; done?: () => void } | null>(
		recovered ? { input: recovered } : null,
	);
	const mutation = useMutation({
		meta: { notificationAction: NotificationAction.CombatAction },
		mutationFn: combatApi.confirm,
		retry: false,
		onSuccess: async ({ scene, receipt }) => {
			remember(key, null);
			await Promise.all([
				client.cancelQueries({ queryKey: sceneQuery(scene.id).queryKey }),
				client.cancelQueries({ queryKey: activeQuery.queryKey }),
			]);
			const q = sceneQuery(scene.id);
			client.setQueryData(q.queryKey, (old) =>
				old && old.revision > scene.revision ? old : scene,
			);
			client.setQueryData(activeQuery.queryKey, (old) => {
				if (
					old?.scene &&
					(old.scene.id !== scene.id || old.scene.revision > scene.revision)
				)
					return old;
				return { scene: scene.status === "active" ? scene : null };
			});
			void client.invalidateQueries({
				queryKey: ["combat", "events", scene.id],
			});
			void client.invalidateQueries({
				queryKey: ["combat", "list", scene.campaignId],
			});
			if (receipt.sheets.length)
				void client.invalidateQueries({
					queryKey: keys.characters,
					exact: true,
				});
			for (const id of receipt.sheets)
				void client.invalidateQueries({ queryKey: keys.character(id) });
			const done = pending.current?.done;
			pending.current = null;
			done?.();
		},
		onError: (error) => {
			if (error instanceof ApiError && error.code !== "INTERNAL_ERROR") {
				remember(key, null);
				pending.current = null;
				if (error.code === "CONFLICT")
					void client.invalidateQueries({ queryKey: ["combat"] });
			}
		},
	});
	const submit = (input: Confirmation, done?: () => void) => {
		if (pending.current) return;
		pending.current = { input, done };
		remember(key, input);
		mutation.mutate(input);
	};
	const uncertain =
		(mutation.isIdle && !!recovered) ||
		(mutation.isError &&
			(!(mutation.error instanceof ApiError) ||
				mutation.error.code === "INTERNAL_ERROR"));
	return {
		startConflict: !!mutation.variables && "start" in mutation.variables,
		restoring: !!recovered && mutation.isIdle,
		busy: mutation.isPending || uncertain,
		uncertain,
		error: mutation.error,
		status: mutation.status,
		retry: () => {
			if (pending.current && !mutation.isPending)
				mutation.mutate(pending.current.input);
		},
		start: (campaignId: string, start: Start, done?: () => void) =>
			submit({ campaignId, start, commandId: crypto.randomUUID() }, done),
		send:
			(scene: Scene): Send =>
			(intent, key, done) =>
				submit(
					{
						sceneId: scene.id,
						commandId: crypto.randomUUID(),
						command: command(scene, intent, key),
					},
					done,
				),
	};
}
