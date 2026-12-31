import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { RpgButton, RpgSelect } from "@/components/primitives/RpgControls";
import { catalog, recordOptions } from "@/features/classes/catalog";
import { ClassPortrait } from "@/features/classes/ClassPortrait";
import { ClassTraits } from "@/features/classes/ClassTraits";
import { Progression } from "@/features/classes/Progression";
import type { EncyclopediaSummary } from "@/shared/contracts/encyclopedia";

function Description({ text }: { text: string }) {
	const [paragraph = ""] = text.split(/\n\s*\n/, 1);
	const boundary = paragraph.lastIndexOf(". ", 280);
	const first =
		paragraph.length > 320 && boundary > 0
			? paragraph.slice(0, boundary + 1)
			: paragraph;
	const more = text.slice(first.length).trim();
	return (
		<div className="max-w-[68ch] text-base leading-7 whitespace-pre-line">
			<p>{first}</p>
			{more.length > 0 && (
				<details className="mt-2">
					<summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-(--accent)">
						Descrição completa
					</summary>
					<p className="mt-2">{more}</p>
				</details>
			)}
		</div>
	);
}

export function ClassDetail({
	entry,
	user,
	trailId,
}: {
	entry: EncyclopediaSummary;
	user: string;
	trailId?: string;
}) {
	const navigate = useNavigate();
	const reduced = useReducedMotion();
	const record = useQuery(recordOptions(user, "classes", entry.id));
	const list = useQuery(catalog(user, "trails"));
	const options =
		list.data?.filter(
			(t) =>
				t.attributes.category === "trails" && t.attributes.classId === entry.id,
		) ?? [];
	const current = options.find((t) => t.id === trailId);
	const trail = useQuery(recordOptions(user, "trails", current?.id ?? ""));
	const rules =
		record.data?.details.category === "classes"
			? record.data.details
			: undefined;
	const selected =
		trail.data?.details.category === "trails" &&
		trail.data.attributes.category === "trails" &&
		trail.data.attributes.classId === entry.id
			? trail.data
			: undefined;
	const change = (id: string) =>
		void navigate({
			to: "/encyclopedia/classes/$classId",
			params: { classId: entry.id },
			search: { trailId: id || undefined },
			resetScroll: false,
		});
	return (
		<article>
			<div className="relative isolate grid items-start gap-5 border border-(--edge) bg-(--surface) p-4 before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] before:bg-cover before:bg-center before:opacity-45 before:mix-blend-luminosity [[data-archive-element]_&]:before:mix-blend-soft-light [[data-color-mode=light]_&]:before:opacity-10 sm:p-6 @min-[46rem]:grid-cols-[minmax(0,32%)_minmax(0,1fr)] @min-[62rem]:gap-8">
				<div className="relative h-72 overflow-hidden border-[6px] border-(--edge) [border-image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))_40_stretch] @min-[46rem]:h-[clamp(26rem,34cqw,34rem)]">
					<ClassPortrait entry={entry} detail />
				</div>
				<motion.div
					initial={reduced ? false : { opacity: 0, x: 18 }}
					animate={{ opacity: 1, x: 0 }}
					transition={{ duration: reduced ? 0 : 0.3 }}
					className="min-w-0 wrap-anywhere"
				>
					<h1
						tabIndex={-1}
						id="class-heading"
						className="mb-4 border-b border-(--edge) pb-3 font-serif text-[clamp(2.7rem,5cqw,5.3rem)] font-semibold leading-none tracking-tight outline-none"
					>
						{entry.name}
					</h1>
					{record.isPending ? (
						<p role="status">Carregando classe…</p>
					) : record.isError ? (
						<div role="alert">
							Não foi possível abrir a classe.{" "}
							<RpgButton onClick={() => void record.refetch()}>
								Tentar novamente
							</RpgButton>
						</div>
					) : (
						<>
							{record.data.description && (
								<Description text={record.data.description} />
							)}
							{rules && <ClassTraits rules={rules} />}
						</>
					)}
					<div className="mt-5 border border-(--edge) bg-(--surface-raised) p-4">
						{list.isPending ? (
							<p role="status">Carregando trilhas…</p>
						) : list.isError ? (
							<div role="alert">
								Não foi possível listar as trilhas.{" "}
								<RpgButton onClick={() => void list.refetch()}>
									Tentar novamente
								</RpgButton>
							</div>
						) : options.length === 0 ? (
							<p>Nenhuma trilha cadastrada.</p>
						) : (
							<RpgSelect
								label="Trilha"
								value={current?.id ?? ""}
								searchable={options.length > 6}
								onChange={change}
								options={[
									{ value: "", label: "Visão geral da classe" },
									...options.map((t) => ({ value: t.id, label: t.name })),
								]}
							/>
						)}
						{trailId && list.isSuccess && !current && (
							<p role="status">
								Trilha indisponível para esta classe. Exibindo a visão geral.
							</p>
						)}
						{current && (
							<motion.div
								key={current.id}
								initial={reduced ? false : { opacity: 0.3 }}
								animate={{ opacity: 1 }}
								transition={{ duration: 0.18 }}
								className="mt-4 border-t border-(--edge) pt-4"
							>
								<p role="status" className="sr-only">
									Trilha selecionada: {current.name}
								</p>
								{trail.isPending ? (
									<p role="status">Carregando trilha…</p>
								) : trail.isError ? (
									<div role="alert">
										Não foi possível abrir a trilha.{" "}
										<RpgButton onClick={() => void trail.refetch()}>
											Tentar novamente
										</RpgButton>
									</div>
								) : selected?.description ? (
									<Description text={selected.description} />
								) : (
									<p>Não há descrição cadastrada.</p>
								)}
							</motion.div>
						)}
					</div>
				</motion.div>
			</div>
			{rules && (
				<Progression
					rules={rules}
					trail={
						selected?.details.category === "trails"
							? selected.details
							: undefined
					}
					name={selected?.name}
				/>
			)}
		</article>
	);
}
