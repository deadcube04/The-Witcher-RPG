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
	"inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-(--accent) underline-offset-4 hover:underline focus-visible:outline-2";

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
			<header className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
				{classId ? (
					<Link to="/encyclopedia/classes" className={backLink}>
						<PiArrowLeft aria-hidden />
						Trocar classe
					</Link>
				) : (
					<h1 className="font-serif text-4xl tracking-tight md:text-5xl">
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
