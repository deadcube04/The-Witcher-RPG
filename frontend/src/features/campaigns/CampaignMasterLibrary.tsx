import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { campaignApi } from "@/shared/api/domains";
import { RpgButton } from "@/components/primitives/RpgControls";

const labels = {
	dossie: "Dossiê",
	missao: "Missão",
	mecanica: "Mecânica",
	entrevista: "Entrevista",
	referencia: "Referência",
};

export function CampaignMasterLibrary({ campaignId }: { campaignId: string }) {
	const [open, setOpen] = useState(false);
	const library = useQuery({
		queryKey: ["campaign", campaignId, "master-library"],
		queryFn: ({ signal }) => campaignApi.masterLibrary(campaignId, signal),
		enabled: open,
	});
	return (
		<section className="border-y border-(--edge) py-3">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h2 className="font-serif text-xl font-semibold">
					Arquivo reservado do mestre
				</h2>
				<RpgButton
					secondary
					onClick={() => {
						setOpen(!open);
						if (!open) void library.refetch();
					}}
				>
					{open ? "Recolher" : "Abrir arquivo"}
				</RpgButton>
			</div>
			<p className="mt-2 text-sm text-(--muted)">
				Dossiês, aventuras e referências de preparação dos suplementos ativos.
				Exclusivo do mestre.
			</p>
			{open && (
				<div className="mt-3 space-y-2">
					{library.isPending ? (
						<p role="status">Carregando arquivo…</p>
					) : library.isError ? (
						<div role="alert">
							<p>Não foi possível consultar o arquivo.</p>
							<RpgButton secondary onClick={() => void library.refetch()}>
								Tentar novamente
							</RpgButton>
						</div>
					) : library.data.length === 0 ? (
						<p className="border border-dashed border-(--edge) p-3 text-sm">
							Nenhum suplemento com referências reservadas está habilitado.
						</p>
					) : (
						library.data.map((entry) => (
							<details
								key={entry.id}
								className="border border-(--edge) bg-(--surface) p-3"
							>
								<summary className="cursor-pointer font-serif text-lg font-semibold">
									{entry.title}
									<span className="block font-mono text-xs font-normal text-(--muted)">
										{entry.sourceName} · {labels[entry.kind]} · p.{" "}
										{entry.pageStart}
										{entry.pageEnd !== entry.pageStart
											? `–${entry.pageEnd}`
											: ""}
									</span>
								</summary>
								<p className="mt-2 text-sm leading-6">{entry.summary}</p>
								<p className="mt-2 text-xs text-(--muted)">
									Referência de preparação. Consulte o PDF autorizado para o
									conteúdo integral e os segredos da cena.
								</p>
							</details>
						))
					)}
				</div>
			)}
		</section>
	);
}
