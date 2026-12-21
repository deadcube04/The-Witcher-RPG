import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { EncyclopediaTabs } from "@/components/encyclopedia/EncyclopediaTabs";
import { EncyclopediaFilters } from "@/components/encyclopedia/EncyclopediaFilters";
import { EncyclopediaResults } from "@/features/encyclopedia/EncyclopediaResults";
import { RpgButton } from "@/components/primitives/RpgControls";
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
		<div className="mx-auto max-w-[1480px] min-w-0">
			<header className="mb-4 flex flex-wrap items-center justify-between gap-4">
				<div>
					<h1 className="font-serif text-4xl font-semibold tracking-tight md:text-5xl">
						Enciclopédia
					</h1>
					<p className="mt-2 text-sm text-(--muted)">
						Explore armas, rituais e as regras de Ordem Paranormal.
					</p>
				</div>
				<nav
					aria-label="Consultas da enciclopédia"
					className="flex flex-wrap gap-2"
				>
					<Link
						to="/encyclopedia/classes"
						className="inline-flex min-h-11 items-center rounded-lg border border-(--edge) px-5 text-sm font-semibold text-(--accent) hover:border-(--accent) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--accent)"
					>
						Classes e Trilhas
					</Link>
					<Link
						to="/bestiary"
						className="inline-flex min-h-11 items-center rounded-lg border border-(--edge) px-5 text-sm font-semibold text-(--accent) hover:border-(--accent) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--accent)"
					>
						Abrir Bestiário
					</Link>
				</nav>
			</header>
			<EncyclopediaTabs
				active={filters.category}
				onChange={(category) => apply({ ...filters, category, q: "" })}
			/>
			<EncyclopediaFilters
				key={filters.category}
				filters={filters}
				onApply={apply}
			/>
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
