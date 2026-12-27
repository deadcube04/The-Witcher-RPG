import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import { RpgImage } from "@/components/media/RpgImage";
import { RpgErrorState, RpgSkeleton } from "@/components/feedback/RemoteState";
import { client, player, roster, can, type Summary } from "@/shared/api/access";

export function SheetList({
	items,
	campaign,
}: {
	items: Summary[];
	campaign?: string;
}) {
	const showPortrait = items.some((item) => item.imageUrl);
	return items.length ? (
		<ul className="divide-y divide-(--edge) border-y border-(--edge)">
			{items.map((s) => (
				<li key={s.id} className="flex flex-wrap items-center gap-4 py-5">
					{showPortrait && (
						<RpgImage
							src={s.imageUrl}
							alt=""
							className="size-16 rounded-lg [&_img]:object-cover [&>div]:min-h-0 [&>div]:p-0"
						/>
					)}
					<div className="min-w-36 flex-1 wrap-anywhere">
						<h3 className="font-serif text-2xl">{s.name}</h3>
						<p className="text-sm">
							{campaign ? (s.npc ? "NPC" : s.owner) : s.campaign || "Avulsa"} ·{" "}
							{s.system}
						</p>
						<p className="mt-1 text-xs text-(--muted)">
							Atualizada em {new Date(s.updatedAt).toLocaleString("pt-BR")}
						</p>
					</div>
					<Link
						className="inline-flex min-h-11 items-center font-semibold text-(--accent) underline"
						to={
							campaign
								? `/campaigns/${campaign}/characters/${s.id}`
								: `/admin/users/${s.ownerId}/characters/${s.id}`
						}
					>
						{campaign ? "Abrir e editar" : "Visualizar"}
					</Link>
				</li>
			))}
		</ul>
	) : (
		<p className="py-6 text-(--muted)">Nenhuma ficha encontrada.</p>
	);
}
export function CampaignRoster({
	id,
	systemId,
}: {
	id: string;
	systemId: string;
}) {
	const result = useQuery(roster(id));
	if (result.isPending) return <RpgSkeleton />;
	if (result.isError)
		return (
			<RpgErrorState error={result.error} retry={() => void result.refetch()} />
		);
	return (
		<section>
			<header className="mb-4 flex flex-wrap items-center justify-between gap-3">
				<h2 className="font-serif text-3xl">Personagens da campanha</h2>
				{can("linked") && can("sheets") && (
					<Link
						className="inline-flex min-h-11 items-center text-(--accent) underline"
						to="/characters/new"
						search={{ campaignId: id, systemId }}
					>
						Adicionar personagem
					</Link>
				)}
			</header>
			<SheetList items={result.data.filter((s) => !s.npc)} campaign={id} />
		</section>
	);
}
export function PlayerSheets() {
	const { userId = "" } = useParams({ strict: false });
	const owner = useQuery(player(userId));
	const result = useQuery(roster(userId, true));
	const key = ["admin", userId, "sheet-filter"];
	const [filter, changeFilter] = useState(
		() => client.getQueryData<string>(key) ?? "Todas",
	);
	const set = (label: string) => {
		client.setQueryData(key, label);
		changeFilter(label);
	};
	if (result.isPending || owner.isPending) return <RpgSkeleton />;
	if (result.isError || owner.isError)
		return (
			<RpgErrorState
				error={result.error ?? owner.error ?? new Error("Falha na consulta")}
				retry={() => {
					void result.refetch();
					void owner.refetch();
				}}
			/>
		);
	return (
		<div className="mx-auto max-w-5xl">
			<Link
				className="inline-flex min-h-11 items-center text-(--accent) underline"
				to="/admin/users"
			>
				Usuários
			</Link>
			<h1 className="wrap-anywhere font-serif text-4xl">
				Fichas de {owner.data.name}
			</h1>
			<div className="my-5 flex flex-wrap gap-4">
				{["Todas", "Avulsas", "Em campanha"].map((label) => (
					<button
						type="button"
						key={label}
						className="min-h-11 cursor-pointer border-b-2 border-transparent aria-pressed:border-(--accent) aria-pressed:text-(--accent)"
						aria-pressed={filter === label}
						onClick={() => set(label)}
					>
						{label}
					</button>
				))}
			</div>
			<SheetList
				items={result.data.filter(
					(s) =>
						filter === "Todas" ||
						Boolean(s.campaign) === (filter === "Em campanha"),
				)}
			/>
		</div>
	);
}
