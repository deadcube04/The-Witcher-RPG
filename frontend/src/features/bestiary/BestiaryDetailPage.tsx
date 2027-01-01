import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearch } from "@tanstack/react-router";
import { useBestiaryTheme } from "@/app/layout/BestiaryThemeContext";
import { BestiaryDetailCover } from "@/features/bestiary/BestiaryDetailCover";
import { BestiaryInformation } from "@/features/bestiary/BestiaryInformation";
import { BestiaryDetailSections } from "@/features/bestiary/BestiaryDetailSections";
import { RpgTabs, type RpgTabKey } from "@/components/primitives/RpgTabs";
import { BestiarySystemGate } from "@/features/bestiary/BestiarySystemGate";
import {
	BestiaryError,
	BestiaryLoading,
} from "@/features/bestiary/BestiaryRemoteState";
import { primaryElementKey } from "@/features/bestiary/element-visuals";
import { filtersFromSearch } from "@/features/bestiary/search-state";
import { bestiaryApi } from "@/shared/api/domains";
import { keys } from "@/shared/api/queries";
import type { BestiaryThreat } from "@/shared/contracts/bestiary";

function BestiaryDetailTabs({ threat }: { threat: BestiaryThreat }) {
	const [activeTab, setActiveTab] = useState<RpgTabKey>("information");
	return (
		<div className="relative isolate mt-4 border border-(--edge) bg-(--surface) px-4 pb-5 before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[url('/textures/archive-grain.svg')] before:opacity-30 before:mix-blend-overlay sm:px-7">
			<RpgTabs
				activeKey={activeTab}
				onChange={setActiveTab}
				information={<BestiaryInformation threat={threat} />}
				sheet={<BestiaryDetailSections threat={threat} />}
			/>
		</div>
	);
}

function BestiaryDetailContent() {
	const { threatId } = useParams({ from: "/bestiary/$threatId" });
	const search = useSearch({ strict: false });
	const filters = filtersFromSearch(search);
	const detail = useQuery({
		queryKey: keys.bestiaryEntry(threatId, filters),
		queryFn: ({ signal }) => bestiaryApi.get(threatId, filters, signal),
	});
	const element = primaryElementKey(detail.data?.creature.elements ?? []);
	useBestiaryTheme(element);
	useEffect(() => {
		const scrollContainer = document.querySelector<HTMLElement>("[data-theme]");
		if (scrollContainer) scrollContainer.scrollTop = 0;
	}, [threatId]);
	if (detail.isPending) return <BestiaryLoading variant="detail" />;
	if (detail.isError)
		return (
			<BestiaryError error={detail.error} retry={() => void detail.refetch()} />
		);
	const { creature, navigation } = detail.data;
	const listSearch = {
		q: filters.q ?? "",
		elementId: filters.elementId ?? "",
		sourceId: filters.sourceId ?? "",
		beingTypeId: filters.beingTypeId ?? "",
		sizeId: filters.sizeId ?? "",
		vdMin: filters.vdMin ?? "",
		vdMax: filters.vdMax ?? "",
		sort: filters.sort ?? "name",
	};
	const detailSearch = (previous: typeof search) => ({
		...previous,
		...listSearch,
	});
	return (
		<div className="mx-auto max-w-[1480px]">
			<nav
				aria-label="Retorno ao arquivo"
				className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-(--edge) pb-2"
			>
				<Link
					to="/bestiary"
					search={(previous: Record<string, unknown>) => ({
						...previous,
						...listSearch,
					})}
					className="inline-flex min-h-11 items-center border border-(--edge) bg-(--surface) px-4 py-2 text-sm font-semibold text-(--ink) hover:border-(--accent) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
				>
					← Voltar ao bestiário
				</Link>
				{navigation.position !== null && (
					<p className="font-mono text-xs uppercase tracking-wide tabular-nums text-(--muted)">
						Ameaça {navigation.position} de {navigation.total}
					</p>
				)}
			</nav>
			<BestiaryDetailCover key={threatId} threat={creature} element={element} />
			<BestiaryDetailTabs key={threatId} threat={creature} />
			{navigation.position === null && (
				<p
					role="status"
					className="mb-6 mt-4 border border-(--edge) bg-(--surface) p-4 text-sm text-(--ink)"
				>
					Este registro não corresponde aos filtros atuais. O link direto
					permanece disponível.
				</p>
			)}
			<nav
				aria-label="Percorrer ameaças"
				className="mt-4 grid gap-3 border-t border-(--edge) pt-4 sm:grid-cols-2"
			>
				{navigation.previous ? (
					<Link
						to="/bestiary/$threatId"
						params={{ threatId: navigation.previous.id }}
						search={detailSearch}
						className="relative isolate border border-(--edge) bg-(--surface) p-5 before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] before:bg-cover before:opacity-35 before:mix-blend-luminosity [[data-archive-element]_&]:before:mix-blend-soft-light [[data-theme=neutral]_&]:before:opacity-20 [[data-theme=neutral]_&]:before:mix-blend-soft-light [[data-color-mode=light]_&]:before:bg-[url('/textures/archive-grain.svg')] [[data-color-mode=light]_&]:before:opacity-10 [[data-color-mode=light]_&]:before:mix-blend-soft-light hover:border-(--accent) focus-visible:outline-2 focus-visible:outline-(--accent)"
					>
						<span className="block font-mono text-[10px] uppercase tracking-[0.15em] text-(--muted)">
							Registro anterior
						</span>
						<span className="mt-2 block font-serif text-2xl">
							← {navigation.previous.name}
						</span>
					</Link>
				) : (
					<span
						aria-disabled="true"
						className="border border-(--edge)/50 p-5 opacity-55"
					>
						<span className="block font-mono text-[10px] uppercase tracking-[0.15em] text-(--muted)">
							Registro anterior
						</span>
						<span className="mt-2 block text-sm text-(--muted)">
							Início do catálogo
						</span>
					</span>
				)}
				{navigation.next ? (
					<Link
						to="/bestiary/$threatId"
						params={{ threatId: navigation.next.id }}
						search={detailSearch}
						className="relative isolate border border-(--edge) bg-(--surface) p-5 before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] before:bg-cover before:opacity-35 before:mix-blend-luminosity [[data-archive-element]_&]:before:mix-blend-soft-light [[data-theme=neutral]_&]:before:opacity-20 [[data-theme=neutral]_&]:before:mix-blend-soft-light [[data-color-mode=light]_&]:before:bg-[url('/textures/archive-grain.svg')] [[data-color-mode=light]_&]:before:opacity-10 [[data-color-mode=light]_&]:before:mix-blend-soft-light text-right hover:border-(--accent) focus-visible:outline-2 focus-visible:outline-(--accent)"
					>
						<span className="block font-mono text-[10px] uppercase tracking-[0.15em] text-(--muted)">
							Próximo registro
						</span>
						<span className="mt-2 block font-serif text-2xl">
							{navigation.next.name} →
						</span>
					</Link>
				) : (
					<span
						aria-disabled="true"
						className="border border-(--edge)/50 p-5 text-right opacity-55"
					>
						<span className="block font-mono text-[10px] uppercase tracking-[0.15em] text-(--muted)">
							Próximo registro
						</span>
						<span className="mt-2 block text-sm text-(--muted)">
							Fim do catálogo
						</span>
					</span>
				)}
			</nav>
		</div>
	);
}

export function BestiaryDetailPage() {
	return (
		<BestiarySystemGate>
			<BestiaryDetailContent />
		</BestiarySystemGate>
	);
}
