import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PiArrowUpRight, PiCheck } from "react-icons/pi";
import { RpgButton, RpgInput } from "@/components/primitives/RpgControls";
import { RpgErrorState, RpgSkeleton } from "@/components/feedback/RemoteState";
import {
	ChoiceDetails,
	TrailHighlights,
} from "@/features/characters/creation/ChoiceDetails";
import { classArt } from "@/features/characters/creation/artwork";
import { can } from "@/shared/api/access";
import { queries } from "@/shared/api/queries";
import { enabledSupplements } from "@/shared/contracts/campaign";

export function LevelUpTrailChoice({
	sheetRef,
	disabled,
	onResolve,
}: {
	sheetRef: string;
	disabled: boolean;
	onResolve: (value: string) => void;
}) {
	const sheet = useQuery(queries.character(sheetRef));
	const catalog = useQuery(queries.characterOptions);
	const campaigns = useQuery(queries.campaigns);
	const linked = useQuery({
		...queries.characterCampaigns,
		enabled: can("linked"),
	});
	const [selection, setSelection] = useState("");
	const [search, setSearch] = useState("");
	const [detail, setDetail] = useState<{ id: string; name: string }>();
	if (
		sheet.isPending ||
		catalog.isPending ||
		campaigns.isPending ||
		(can("linked") && linked.isPending)
	)
		return <RpgSkeleton />;
	if (sheet.isError || catalog.isError) {
		const error = sheet.error ?? catalog.error;
		return error ? (
			<RpgErrorState
				error={error}
				retry={() => {
					void sheet.refetch();
					void catalog.refetch();
				}}
			/>
		) : null;
	}
	if (sheet.data.systemData.kind !== "ordem-paranormal") return null;
	const data = sheet.data.systemData;
	const campaign =
		linked.data?.find((entry) => entry.id === sheet.data.campaignId) ??
		campaigns.data?.find((entry) => entry.id === sheet.data.campaignId);
	const sources = campaign
		? enabledSupplements(campaign.settings).filter((entry) =>
				entry.categories.includes("trails"),
			)
		: [];
	const trails = catalog.data.trails.filter(
		(entry) =>
			entry.classId === data.classId &&
			(!entry.supplementId ||
				sources.some((source) => source.id === entry.supplementId)),
	);
	const agentClass = catalog.data.classes.find(
		(entry) => entry.id === data.classId,
	);
	const existing = data.trailId
		? catalog.data.trails.find((entry) => entry.id === data.trailId)
		: undefined;
	const chosen = existing ?? trails.find((entry) => entry.id === selection);
	const filtered = trails.filter((entry) =>
		entry.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
	);
	const art = classArt(agentClass?.slug);
	const read = can("encyclopedia");
	return (
		<section
			aria-label="Escolher trilha"
			className="@container space-y-4 border border-(--edge) bg-(--surface) p-3 sm:p-4"
		>
			<header className="relative min-h-28 overflow-hidden border border-(--edge) bg-(--canvas)">
				{art && (
					<img
						src={art}
						alt=""
						className="absolute right-0 top-0 h-full w-32 object-cover object-[50%_15%] opacity-80 @min-[32rem]:w-48"
					/>
				)}
				<div className="relative max-w-[calc(100%-7rem)] space-y-1 p-3 @min-[32rem]:max-w-[calc(100%-11rem)]">
					<h3 className="font-serif text-2xl leading-tight">
						Qual será sua trilha?
					</h3>
					<p className="text-sm text-(--muted)">
						{agentClass?.name ?? "Sua classe"} · Escolha sua especialização.
					</p>
				</div>
			</header>
			{!campaign && (
				<p role="status" className="text-sm text-(--muted)">
					A lista de suplementos da campanha ainda não está disponível. As
					trilhas do livro base continuam visíveis.{" "}
					<RpgButton
						secondary
						onClick={() => {
							void campaigns.refetch();
							if (can("linked")) void linked.refetch();
						}}
					>
						Atualizar opções
					</RpgButton>
				</p>
			)}
			<div className="grid min-w-0 gap-3 @min-[40rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
				<div className="min-w-0 space-y-2">
					{existing ? (
						<p className="border border-(--edge) p-3 text-sm">
							Trilha já registrada: <strong>{existing.name}</strong>. Confirme
							para concluir esta escolha na evolução.
						</p>
					) : (
						<>
							<RpgInput
								label="Buscar trilha"
								value={search}
								onChange={setSearch}
							/>
							<div className="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto overscroll-contain">
								{filtered.map((entry) => (
									<button
										type="button"
										key={entry.id}
										aria-pressed={chosen?.id === entry.id}
										disabled={disabled}
										onClick={() => setSelection(entry.id)}
										className="flex min-h-20 items-center justify-between gap-3 border border-(--edge) bg-(--canvas) px-3 py-2 text-left hover:border-(--accent) focus-visible:outline-2 focus-visible:outline-(--accent) aria-pressed:border-(--accent) aria-pressed:bg-(--accent)/15 disabled:opacity-60"
									>
										<span className="min-w-0">
											<span className="block font-serif text-xl leading-tight">
												{entry.name}
											</span>
											<span className="mt-1 block text-xs text-(--muted)">
												{entry.supplementId ? "Suplemento ativo" : "Livro base"}
											</span>
										</span>
										{chosen?.id === entry.id && (
											<PiCheck
												aria-hidden
												className="size-5 shrink-0 text-(--accent)"
											/>
										)}
									</button>
								))}
								{!filtered.length && (
									<p className="p-3 text-sm text-(--muted)">
										{trails.length
											? "Nenhuma trilha corresponde à busca."
											: "Nenhuma trilha disponível para esta classe."}
									</p>
								)}
							</div>
						</>
					)}
				</div>
				{chosen ? (
					<div className="min-w-0 space-y-2 border-t border-(--edge) pt-3 @min-[40rem]:border-l @min-[40rem]:border-t-0 @min-[40rem]:pt-0 @min-[40rem]:pl-3">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<h4 className="font-serif text-2xl">{chosen.name}</h4>
							{read && (
								<RpgButton secondary onClick={() => setDetail(chosen)}>
									Conhecer trilha <PiArrowUpRight aria-hidden />
								</RpgButton>
							)}
						</div>
						{read && (
							<div className="max-h-52 overflow-y-auto overscroll-contain pr-1">
								<TrailHighlights id={chosen.id} />
							</div>
						)}
						<p className="text-sm text-(--muted)">
							As habilidades fixas já disponíveis serão adicionadas
							automaticamente.
						</p>
					</div>
				) : (
					<div className="grid min-h-32 place-items-center border border-dashed border-(--edge) p-4 text-center text-sm text-(--muted)">
						Selecione uma trilha para ver seus detalhes e a habilidade inicial.
					</div>
				)}
			</div>
			<div className="flex justify-end">
				<RpgButton
					disabled={disabled || !chosen}
					onClick={() => chosen && onResolve("trail:" + chosen.id)}
				>
					Confirmar trilha
				</RpgButton>
			</div>
			<ChoiceDetails
				category="trails"
				entry={detail}
				close={() => setDetail(undefined)}
			/>
		</section>
	);
}
