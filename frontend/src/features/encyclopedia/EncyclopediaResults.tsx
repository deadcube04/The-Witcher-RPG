import { useCallback, useEffect, useRef, useState } from "react";
import { PiXThin } from "react-icons/pi";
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
	const sectionRef = useRef<HTMLElement>(null);
	const [wide, setWide] = useState(false);
	const [dismissed, setDismissed] = useState(false);
	useEffect(() => {
		const node = sectionRef.current;
		if (!node) return;
		const observer = new ResizeObserver(([entry]) => {
			setWide(entry.contentRect.width >= 760);
		});
		observer.observe(node);
		return () => observer.disconnect();
	}, []);
	const selected =
		list.data?.items.find((entry) => entry.id === expanded) ??
		(wide && !dismissed && !expanded ? list.data?.items[0] : undefined);
	const detailHeading = useRef<HTMLHeadingElement>(null);
	const selectedId = selected?.id;
	useEffect(() => {
		if (selectedId && expanded) detailHeading.current?.focus();
	}, [selectedId, expanded]);
	const closeDetail = (id: string) => {
		setDismissed(true);
		setExpanded(null);
		document.getElementById(`encyclopedia-entry-${id}`)?.focus();
	};
	return (
		<section
			ref={sectionRef}
			role="tabpanel"
			id="encyclopedia-results"
			aria-labelledby={`encyclopedia-tab-${filters.category}`}
			className="min-w-0"
		>
			<h2
				ref={heading}
				tabIndex={-1}
				className="mb-2 mt-3 flex flex-wrap items-center gap-3 border-b border-(--edge) pb-2 font-mono text-sm font-semibold uppercase tracking-widest outline-none focus-visible:outline-2 focus-visible:outline-(--accent)"
			>
				{categoryLabels[filters.category]}
				{list.data && (
					<span className="border-l border-(--edge) px-3 py-1 font-sans text-xs font-medium normal-case tracking-normal tabular-nums text-(--muted)">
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
					className="grid gap-4 @min-[40rem]:grid-cols-2"
				>
					{[1, 2, 3, 4, 5, 6].map((item) => (
						<div
							key={item}
							className="min-h-28 space-y-3 border border-(--edge) bg-(--surface) p-4"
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
				<div
					className={`grid items-start gap-3 ${selected ? "@min-[48rem]:grid-cols-[minmax(0,1fr)_minmax(16rem,0.50fr)]" : ""}`}
				>
					<div
						className={`grid items-stretch gap-2.5 ${selected ? "@min-[40rem]:grid-cols-2 @min-[48rem]:grid-cols-1 @min-[67rem]:grid-cols-2" : "@min-[40rem]:grid-cols-2 @min-[76rem]:grid-cols-3"}`}
					>
						{list.data.items.map((entry) => (
							<EncyclopediaEntry
								key={entry.id}
								entry={entry}
								expanded={selected?.id === entry.id}
								onRemovedFocus={focusHeading}
								onToggle={() =>
									selected?.id === entry.id
										? closeDetail(entry.id)
										: setExpanded(entry.id)
								}
							/>
						))}
					</div>
					{selected && (
						<aside
							id={`encyclopedia-detail-${selected.id}`}
							aria-labelledby={`encyclopedia-detail-heading-${selected.id}`}
							className="relative isolate -order-1 min-w-0 overflow-hidden border-[9px] border-(--archive-paper,var(--edge)) [border-image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))_40_stretch] bg-(--surface-raised) px-5 py-4 shadow-[inset_0_0_1.5rem_#000b] before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp')),url('/textures/ordem-paper.jpg')] before:bg-size-[100%_100%] before:bg-center before:opacity-80 [[data-theme=neutral]_&]:before:opacity-20 [[data-theme=neutral]_&]:before:mix-blend-soft-light [[data-color-mode=light]_&]:before:bg-[url('/textures/archive-grain.svg')] [[data-color-mode=light]_&]:before:opacity-10 [[data-color-mode=light]_&]:before:mix-blend-soft-light [[data-color-mode=light]_&]:border-2 [[data-color-mode=light]_&]:border-(--edge) [[data-color-mode=light]_&]:[border-image:none] [[data-color-mode=light]_&]:shadow-[inset_0_0_1rem_#65533a12] after:pointer-events-none after:absolute after:inset-0 after:-z-10 after:bg-[url('/textures/archive-grain.svg')] after:opacity-45 after:mix-blend-overlay [[data-color-mode=light]_&]:after:opacity-10 @min-[48rem]:order-0 @min-[48rem]:sticky @min-[48rem]:top-14 @min-[48rem]:max-h-[calc(100dvh-4.5rem)] @min-[48rem]:overflow-y-auto"
						>
							<div className="mb-3 flex items-start justify-between gap-3 border-b-2 border-(--edge) pb-3">
								<div className="min-w-0">
									<p className="mb-2 font-mono text-xs uppercase tracking-widest text-(--accent)">
										{categoryLabels[selected.category]}
									</p>
									<h3
										id={`encyclopedia-detail-heading-${selected.id}`}
										ref={detailHeading}
										tabIndex={-1}
										className="scroll-mt-20 font-serif text-[3.4rem] font-semibold leading-none wrap-anywhere focus-visible:outline-2"
									>
										{selected.name}
									</h3>
								</div>
								<button
									type="button"
									aria-label={`Fechar detalhes de ${selected.name}`}
									onClick={() => closeDetail(selected.id)}
									className="grid size-11 shrink-0 place-items-center border border-(--edge) text-(--accent) hover:bg-(--canvas) focus-visible:outline-2"
								>
									<PiXThin aria-hidden="true" className="size-6" />
								</button>
							</div>
							<EncyclopediaDetail
								key={selected.id}
								identity={identity}
								category={selected.category}
								id={selected.id}
							/>
						</aside>
					)}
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
