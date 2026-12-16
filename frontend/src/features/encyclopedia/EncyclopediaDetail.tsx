import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { EncyclopediaDetailContent } from "@/components/encyclopedia/EncyclopediaDetailContent";
import { RpgButton } from "@/components/primitives/RpgControls";
import { ApiError } from "@/shared/api/client";
import { encyclopediaApi } from "@/shared/api/encyclopedia";
import type { EncyclopediaCategory } from "@/shared/contracts/encyclopedia";
export function EncyclopediaDetail({
	identity,
	category,
	id,
}: {
	identity: string;
	category: EncyclopediaCategory;
	id: string;
}) {
	const client = useQueryClient();
	const detail = useQuery({
		queryKey: ["encyclopedia", identity, "detail", category, id],
		queryFn: ({ signal }) => encyclopediaApi.detail(category, id, signal),
		staleTime: 0,
		gcTime: 0,
		retry: false,
	});
	const unavailable =
		detail.error instanceof ApiError &&
		detail.error.code === "CONTENT_NOT_FOUND";
	useEffect(() => {
		if (unavailable) {
			client.removeQueries({
				queryKey: ["encyclopedia", identity, "detail", category, id],
				type: "inactive",
			});
			void client.invalidateQueries({
				queryKey: ["encyclopedia", identity, "list"],
			});
		}
	}, [unavailable, client, identity, category, id]);
	if (unavailable)
		return (
			<p role="status" className="text-(--muted)">
				Este conteúdo não está mais disponível.
			</p>
		);
	if (detail.isError)
		return (
			<div role="alert">
				<p className="mb-3">Não foi possível carregar os detalhes.</p>
				<RpgButton secondary onClick={() => void detail.refetch()}>
					Tentar novamente
				</RpgButton>
			</div>
		);
	if (detail.isPending)
		return (
			<p role="status" className="text-(--muted)">
				Carregando detalhes…
			</p>
		);
	return <EncyclopediaDetailContent entry={detail.data} />;
}
