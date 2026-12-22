import { sheetRef } from "@/shared/api/sheet-path";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { apiURL } from "@/shared/api/client";
import { keys } from "@/shared/api/queries";
import { changeSchema, type Scene } from "@/shared/contracts/combat";
import type { CharacterSheet } from "@/shared/contracts/character-sheet";
import { activeQuery, sceneQuery } from "@/features/combat/queries";
export function useCombatSync(scene?: Scene | null) {
	const id = scene?.status === "active" ? scene.id : "";
	const client = useQueryClient();
	const [offline, setOffline] = useState(false);
	useEffect(() => {
		if (!id) return;
		const stream = new EventSource(apiURL(`/combats/${id}/changes`));
		stream.addEventListener("revision", (message: MessageEvent<string>) => {
			let raw: unknown;
			try {
				raw = JSON.parse(message.data);
			} catch {
				setOffline(true);
				return;
			}
			const parsed = changeSchema.safeParse(raw);
			if (!parsed.success) {
				setOffline(true);
				return;
			}
			setOffline(false);
			const { revision, sheets, ended } = parsed.data;
			const q = sceneQuery(id);
			const stored = client.getQueryData(q.queryKey);
			const active = client.getQueryData(activeQuery.queryKey)?.scene;
			if (
				(stored && stored.revision < revision) ||
				active?.id !== id ||
				active.revision < revision ||
				ended
			) {
				void client.invalidateQueries({ queryKey: q.queryKey });
				void client.invalidateQueries({ queryKey: activeQuery.queryKey });
				void client.invalidateQueries({ queryKey: ["combat", "events", id] });
			}
			for (const sheet of sheets) {
				if (scene?.campaignId)
					void client.invalidateQueries({
						queryKey: keys.character(sheetRef(sheet.id, scene.campaignId)),
					});
				const key = keys.character(sheet.id);
				const saved = client.getQueryData<CharacterSheet>(key);
				if (saved && saved.revision < sheet.revision)
					void client.invalidateQueries({ queryKey: key });
			}
			const list = client.getQueryData<CharacterSheet[]>(keys.characters);
			if (
				list?.some((c) =>
					sheets.some((s) => s.id === c.id && s.revision > c.revision),
				)
			)
				void client.invalidateQueries({
					queryKey: keys.characters,
					exact: true,
				});
			if (ended) stream.close();
		});
		stream.onerror = () => {
			setOffline(!navigator.onLine || stream.readyState === EventSource.CLOSED);
			void client.invalidateQueries({ queryKey: activeQuery.queryKey });
			void client.invalidateQueries({ queryKey: sceneQuery(id).queryKey });
		};
		return () => stream.close();
	}, [id, client, scene?.campaignId]);
	return !!id && offline;
}
