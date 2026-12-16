import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { encyclopediaApi } from "@/shared/api/encyclopedia";
import type { EncyclopediaSearch } from "@/shared/contracts/encyclopedia";
export function useEncyclopediaPagination(
	identity: string,
	filters: EncyclopediaSearch,
	onPageChange: () => void,
) {
	const client = useQueryClient();
	const [cursors, setCursors] = useState<(string | null)[]>([null]);
	const [index, setIndex] = useState(0);
	const [expanded, setExpanded] = useState<string | null>(null);
	const [paging, setPaging] = useState(false);
	const lastAttempt = useRef<{
		direction: -1 | 1;
		cursor: string | null;
	} | null>(null);
	const [pageError, setPageError] = useState<Error | null>(null);
	const [emptyNext, setEmptyNext] = useState(false);
	const pending = useRef(false);
	const alive = useRef(true);
	const cursor = cursors[index] ?? null;
	const options = (target: string | null) => ({
		queryKey: ["encyclopedia", identity, "list", filters, target],
		queryFn: ({ signal }: { signal: AbortSignal }) =>
			encyclopediaApi.list(filters, target, signal),
		staleTime: 30_000,
		retry: false,
	});
	const list = useQuery(options(cursor));
	useEffect(() => {
		alive.current = true;
		return () => {
			alive.current = false;
			void client.cancelQueries({
				queryKey: [
					"encyclopedia",
					identity,
					"list",
					{
						category: filters.category,
						q: filters.q,
						provenance: filters.provenance,
					},
				],
			});
		};
	}, [client, identity, filters.category, filters.q, filters.provenance]);
	const changePage = async (direction: -1 | 1, retryCursor?: string | null) => {
		if (pending.current) return;
		const target =
			retryCursor !== undefined
				? retryCursor
				: direction === 1
					? list.data?.nextCursor
					: cursors[index - 1];
		if (target === undefined || (direction === 1 && target === null)) return;
		lastAttempt.current = { direction, cursor: target };
		pending.current = true;
		setPaging(true);
		setPageError(null);
		setEmptyNext(false);
		try {
			const next = await client.fetchQuery({
				...options(target),
				staleTime: 0,
			});
			if (!alive.current) return;
			if (direction === 1 && next.items.length === 0) {
				setEmptyNext(true);
				return;
			}
			setExpanded(null);
			if (direction === 1)
				setCursors((previous) => [...previous.slice(0, index + 1), target]);
			setIndex((previous) => previous + direction);
			onPageChange();
		} catch (error: unknown) {
			if (alive.current)
				setPageError(
					error instanceof Error
						? error
						: new Error("Não foi possível mudar de página."),
				);
		} finally {
			pending.current = false;
			if (alive.current) setPaging(false);
		}
	};
	const reset = () => {
		setExpanded(null);
		setIndex(0);
		setCursors([null]);
		setPageError(null);
		setEmptyNext(false);
		void client.invalidateQueries({
			queryKey: ["encyclopedia", identity, "list", filters],
		});
	};
	return {
		list,
		index,
		paging,
		pageError,
		emptyNext,
		expanded,
		setExpanded,
		changePage,
		reset,
		retryPage: () => {
			const attempt = lastAttempt.current;
			if (attempt) return changePage(attempt.direction, attempt.cursor);
		},
	};
}
