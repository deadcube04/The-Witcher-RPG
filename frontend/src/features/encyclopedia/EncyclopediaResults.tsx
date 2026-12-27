import { useCallback, useRef } from "react";
import { EncyclopediaEntry } from "@/components/encyclopedia/EncyclopediaEntry";
import { RpgButton } from "@/components/primitives/RpgControls";
import { EncyclopediaDetail } from "@/features/encyclopedia/EncyclopediaDetail";
import { useEncyclopediaPagination } from "@/features/encyclopedia/useEncyclopediaPagination";
import { ApiError } from "@/shared/api/client";
import {
	categoryLabels,
	type EncyclopediaSearch,
} from "@/shared/contracts/encyclopedia";
export function EncyclopediaResults({
	identity,
	filters,
}: {
	identity: string;
	filters: EncyclopediaSearch;
}) {
	const heading = useRef<HTMLHeadingElement>(null);
	const focusHeading = useCallback(() => heading.current?.focus(), []);
	const {
		list,
		index,
		paging,
		pageError,
		emptyNext,
		expanded,
		setExpanded,
		changePage,
		reset,
		retryPage,
	} = useEncyclopediaPagination(identity, filters, focusHeading);
	return (
		<section
			role="tabpanel"
			id="encyclopedia-results"
			aria-labelledby={`encyclopedia-tab-${filters.category}`}
			className="min-w-0"
		>
			<h2
				ref={heading}
				tabIndex={-1}
				className="mb-5 flex flex-wrap items-center gap-3 font-serif text-2xl outline-none focus-visible:outline-2 focus-visible:outline-(--accent)"
			>
				{categoryLabels[filters.category]}
				{list.data && (
					<span className="rounded-full bg-(--surface-raised) px-3 py-1 font-sans text-xs font-medium tabular-nums text-(--muted)">
						{list.data.items.length} nesta página
					</span>
				)}
			</h2>
			<div aria-live="polite" className="sr-only">
				{list.isPending
					? "Carregando conteúdos"
					: `${list.data?.items.length ?? 0} resultados nesta página`}
				{paging ? ". Carregando página…" : ""}
			</div>
			{list.isPending ? (
				<div
					role="status"
					aria-label="Carregando conteúdos"
					className="grid gap-4 @min-[35rem]:grid-cols-2 @min-[55rem]:grid-cols-3 @min-[76rem]:grid-cols-4"
				>
					{[1, 2, 3, 4, 5, 6].map((item) => (
						<div
							key={item}
							className="min-h-64 space-y-5 rounded-2xl border border-(--edge) bg-(--surface) p-6"
						>
							<div className="h-6 w-1/3 rounded bg-(--surface-raised)" />
							<div className="h-4 w-3/4 rounded bg-(--surface-raised)" />
							<div className="h-4 w-1/2 rounded bg-(--surface-raised)" />
						</div>
					))}
				</div>
			) : list.isError ? (
				<div role="alert" className="space-y-4 py-8">
					<p>Não foi possível carregar esta categoria.</p>
					<RpgButton onClick={() => void list.refetch()}>
						Tentar novamente
					</RpgButton>
					{index > 0 && (
						<RpgButton secondary onClick={reset}>
							Voltar à primeira página
						</RpgButton>
					)}
				</div>
			) : list.data.items.length === 0 ? (
				<div className="py-12">
					{index > 0 && (
						<RpgButton secondary onClick={reset}>
							Voltar à primeira página
						</RpgButton>
					)}
					<h3 className="font-serif text-2xl">
						{list.data.categoryHasEntries
							? "Nenhum resultado com estes filtros"
							: "Ainda não há conteúdo nesta categoria"}
					</h3>
					<p className="mt-3 text-sm text-(--muted)">
						{list.data.categoryHasEntries
							? "Tente outro nome ou explore uma categoria diferente."
							: "Você pode consultar as outras categorias."}
					</p>
				</div>
			) : (
				<div className="grid items-stretch gap-4 @min-[35rem]:grid-cols-2 @min-[55rem]:grid-cols-3 @min-[76rem]:grid-cols-4">
					{list.data.items.map((entry) => (
						<EncyclopediaEntry
							key={entry.id}
							entry={entry}
							expanded={expanded === entry.id}
							onRemovedFocus={focusHeading}
							onToggle={() =>
								setExpanded((current) =>
									current === entry.id ? null : entry.id,
								)
							}
						>
							{expanded === entry.id && (
								<EncyclopediaDetail
									identity={identity}
									category={entry.category}
									id={entry.id}
								/>
							)}
						</EncyclopediaEntry>
					))}
				</div>
			)}
			{(pageError || emptyNext) && (
				<div role="alert" className="my-5 space-y-3">
					<p>
						{emptyNext
							? "Esta página não tem mais conteúdo disponível."
							: "Não foi possível mudar de página. Sua página atual foi mantida."}
					</p>
					{emptyNext ||
					(pageError instanceof ApiError &&
						pageError.code === "INVALID_REQUEST") ? (
						<RpgButton secondary onClick={reset}>
							Voltar à primeira página
						</RpgButton>
					) : (
						<RpgButton secondary onClick={() => void retryPage()}>
							Tentar novamente
						</RpgButton>
					)}
				</div>
			)}
			{list.data && list.data.items.length > 0 && (
				<nav
					aria-label="Páginas de resultados"
					className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-(--edge) pt-5"
				>
					<RpgButton
						secondary
						disabled={index === 0 || paging}
						onClick={() => void changePage(-1)}
					>
						Anterior
					</RpgButton>
					<span className="text-sm tabular-nums text-(--muted)">
						Página {index + 1}
						{paging ? " · Carregando…" : ""}
					</span>
					<RpgButton
						secondary
						disabled={!list.data.nextCursor || paging}
						onClick={() => void changePage(1)}
					>
						Próxima
					</RpgButton>
				</nav>
			)}
		</section>
	);
}
