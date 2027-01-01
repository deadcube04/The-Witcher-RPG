import { ArchiveImage } from "@/components/media/ArchiveImage";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { EncyclopediaTabs } from "@/components/encyclopedia/EncyclopediaTabs";
import { EncyclopediaFilters } from "@/components/encyclopedia/EncyclopediaFilters";
import { EncyclopediaResults } from "@/features/encyclopedia/EncyclopediaResults";
import { RpgButton } from "@/components/primitives/RpgControls";
import { archiveArt } from "@/shared/lib/system-art";
import { queries } from "@/shared/api/queries";
import {
	encyclopediaSearchSchema,
	type EncyclopediaSearch,
} from "@/shared/contracts/encyclopedia";
function EncyclopediaIdentity({
	identity,
	filters,
}: {
	identity: string;
	filters: EncyclopediaSearch;
}) {
	const client = useQueryClient();
	useEffect(
		() => () => {
			void client.cancelQueries({ queryKey: ["encyclopedia", identity] });
			client.removeQueries({ queryKey: ["encyclopedia", identity] });
		},
		[client, identity],
	);
	return (
		<EncyclopediaResults
			key={JSON.stringify(filters)}
			identity={identity}
			filters={filters}
		/>
	);
}
export function EncyclopediaPage() {
	const user = useQuery(queries.user);
	const search = useSearch({ strict: false });
	const filters: EncyclopediaSearch = {
		...encyclopediaSearchSchema.parse(search),
		provenance: "all",
	};
	const navigate = useNavigate();
	const apply = (next: EncyclopediaSearch) => {
		void navigate({
			to: "/encyclopedia",
			search: (previous: Record<string, unknown>) => ({ ...previous, ...next }),
			replace: true,
		});
	};
	return (
		<div className="mx-auto max-w-[1640px] min-w-0">
			<header className="relative isolate mb-1 overflow-hidden border-b-2 border-(--edge) py-3 sm:py-4">
				<ArchiveImage
					src="/textures/nexus-archive-header.webp"
					onError={(event) => {
						if (!event.currentTarget.src.endsWith(archiveArt.home))
							event.currentTarget.src = archiveArt.home;
					}}
					alt=""
					aria-hidden="true"
					className="absolute inset-y-0 right-0 -z-20 h-full w-3/5 object-cover object-[right_35%] opacity-95"
				/>
				<span
					aria-hidden="true"
					className="absolute inset-0 -z-10 bg-linear-to-r from-(--canvas) from-30% via-(--canvas)/75 via-50% to-transparent"
				/>
				<div>
					<p className="mb-1 font-mono text-sm font-semibold uppercase tracking-[0.24em] text-(--ink)">
						Ordem Paranormal RPG
					</p>
					<h1 className="font-serif text-4xl font-semibold leading-none tracking-tight md:text-[3.75rem]">
						Enciclopédia
					</h1>
					<p className="mt-1 font-serif text-xl leading-tight italic text-(--ink)">
						Explore armas, rituais e as regras de Ordem Paranormal.
					</p>
				</div>
			</header>
			<EncyclopediaTabs
				active={filters.category}
				onChange={(category) => apply({ ...filters, category, q: "" })}
			/>
			<div className="flex flex-wrap items-end gap-4 border-b border-(--edge) py-2">
				<div className="min-w-0 flex-1 basis-64">
					<EncyclopediaFilters
						key={filters.category}
						filters={filters}
						onApply={apply}
					/>
				</div>
				<nav
					aria-label="Consultas da enciclopédia"
					className="flex flex-wrap gap-2"
				>
					<Link
						to="/encyclopedia/classes"
						className="inline-flex min-h-11 items-center border-b border-(--edge) px-3 font-serif text-lg font-semibold text-(--ink) hover:border-(--accent) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--accent)"
					>
						Classes e Trilhas
					</Link>
					<Link
						to="/bestiary"
						className="inline-flex min-h-11 items-center border-b border-(--edge) px-3 font-serif text-lg font-semibold text-(--ink) hover:border-(--accent) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--accent)"
					>
						Abrir Bestiário
					</Link>
				</nav>
			</div>
			{user.isPending ? (
				<p role="status" className="py-8">
					Carregando sua consulta…
				</p>
			) : user.isError ? (
				<div role="alert" className="space-y-4 py-8">
					<p>Não foi possível identificar seu perfil.</p>
					<RpgButton onClick={() => void user.refetch()}>
						Tentar novamente
					</RpgButton>
				</div>
			) : (
				<EncyclopediaIdentity
					key={user.data.id}
					identity={user.data.id}
					filters={filters}
				/>
			)}
		</div>
	);
}
