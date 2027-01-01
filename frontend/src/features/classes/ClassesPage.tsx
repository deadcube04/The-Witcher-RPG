import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams, useSearch } from "@tanstack/react-router";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { PiArrowLeft } from "react-icons/pi";
import { RpgButton } from "@/components/primitives/RpgControls";
import { ClassGallery } from "@/features/classes/ClassGallery";
import { ClassDetail } from "@/features/classes/ClassDetail";
import { catalog, recordOptions } from "@/features/classes/catalog";
import { queries } from "@/shared/api/queries";

const backLink =
	"inline-flex min-h-11 items-center gap-2 border border-(--edge) bg-(--surface) px-4 text-sm font-semibold text-(--ink) hover:border-(--accent) focus-visible:outline-2";

function Guide({ user }: { user: string }) {
	const { classId } = useParams({ strict: false });
	const { trailId } = useSearch({ strict: false });
	const client = useQueryClient();
	const list = useQuery(catalog(user, "classes"));
	const previous = useRef<string>(undefined);
	const entry = list.data?.find((item) => item.id === classId);
	useEffect(() => {
		if (!list.data) return;
		if (entry && previous.current !== entry.id) {
			document.querySelector("[data-theme]")?.scrollTo({ top: 0 });
			document.getElementById("class-heading")?.focus({ preventScroll: true });
		} else if (!entry && previous.current) {
			const card = document.getElementById("class-" + previous.current);
			card?.focus({ preventScroll: true });
			card?.scrollIntoView({ block: "nearest" });
		}
		previous.current = entry?.id;
	}, [entry, list.data]);
	const preview = (id: string) => {
		void client.prefetchQuery(recordOptions(user, "classes", id));
		void client.prefetchQuery(catalog(user, "trails"));
	};
	return (
		<div className="relative mx-auto max-w-[1480px]">
			<header
				className={
					classId
						? "mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-(--edge) pb-3"
						: "relative isolate mb-4 flex min-h-36 flex-wrap items-end justify-between gap-4 overflow-hidden border border-(--edge) bg-(--surface) p-5 before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-header-image,url('/textures/nexus-archive-header.webp'))] before:bg-cover before:bg-center before:opacity-60 before:mix-blend-luminosity [[data-archive-element]_&]:before:mix-blend-soft-light [[data-color-mode=light]_&]:before:opacity-10 sm:p-7"
				}
			>
				{classId ? (
					<Link to="/encyclopedia/classes" className={backLink}>
						<PiArrowLeft aria-hidden />
						Trocar classe
					</Link>
				) : (
					<h1 className="font-serif text-[clamp(2.7rem,5.3cqw,5.6rem)] font-semibold leading-none tracking-tight">
						Classes e Trilhas
					</h1>
				)}
				<Link to="/encyclopedia" className={backLink}>
					{!classId && <PiArrowLeft aria-hidden />}Voltar à Enciclopédia
				</Link>
			</header>
			{list.isPending ? (
				<p role="status">Carregando classes…</p>
			) : list.isError ? (
				<div role="alert">
					Não foi possível listar as classes.{" "}
					<RpgButton onClick={() => void list.refetch()}>
						Tentar novamente
					</RpgButton>
				</div>
			) : !list.data.length ? (
				<p>Nenhuma classe cadastrada.</p>
			) : classId && !entry ? (
				<h1 className="font-serif text-3xl">Classe não encontrada</h1>
			) : (
				<LayoutGroup>
					<AnimatePresence initial={false} mode="popLayout">
						{entry ? (
							<motion.div key={entry.id}>
								<ClassDetail user={user} entry={entry} trailId={trailId} />
							</motion.div>
						) : (
							<motion.div key="gallery">
								<ClassGallery items={list.data} preview={preview} />
							</motion.div>
						)}
					</AnimatePresence>
				</LayoutGroup>
			)}
		</div>
	);
}
export function ClassesPage() {
	const user = useQuery(queries.user);
	if (user.isPending) return <p role="status">Carregando sua consulta…</p>;
	if (user.isError)
		return (
			<div role="alert">
				Não foi possível identificar seu perfil.{" "}
				<RpgButton onClick={() => void user.refetch()}>
					Tentar novamente
				</RpgButton>
			</div>
		);
	return <Guide key={user.data.id} user={user.data.id} />;
}
