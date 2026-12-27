import { useState } from "react";
import { Link, useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { RpgImage } from "@/components/media/RpgImage";
import { RpgErrorState, RpgSkeleton } from "@/components/feedback/RemoteState";
import { OrdemView } from "@/features/characters/ordem/OrdemView";
import { OrdemHeaderStats } from "@/features/characters/ordem/OrdemHeaderStats";
import { OrdemSheetPaper } from "@/features/characters/ordem/OrdemSheetPaper";
import { SupplementReferencePanel } from "@/features/characters/ordem/content/SupplementReferencePanel";
import { queries } from "@/shared/api/queries";
import { player } from "@/shared/api/access";
import { sheetRef } from "@/shared/api/sheet-path";

function Records({ title, rows }: { title: string; rows: string[] }) {
	return (
		<details className="border-t border-(--edge) py-2">
			<summary className="cursor-pointer py-3 font-serif text-2xl">
				{title} ({rows.length})
			</summary>
			{rows.length ? (
				<ul className="divide-y divide-(--edge)">
					{rows.map((row, index) => (
						<li
							key={index}
							className="whitespace-pre-wrap py-3 text-sm leading-6"
						>
							{row}
						</li>
					))}
				</ul>
			) : (
				<p>Nenhum registro.</p>
			)}
		</details>
	);
}
function Modifications({ id, entry }: { id: string; entry: string }) {
	const result = useQuery(queries.modifications(id, entry));
	if (result.isPending) return <RpgSkeleton />;
	if (result.isError)
		return (
			<RpgErrorState error={result.error} retry={() => void result.refetch()} />
		);
	return result.data
		.filter((m) => m.selected)
		.map((m) => (
			<p key={m.id}>
				{m.name} · {m.effectSummary}
			</p>
		));
}
function Contents({ id }: { id: string }) {
	const [inventoryOpen, showInventory] = useState(false);
	const skills = useQuery(queries.skills(id));
	const items = useQuery(queries.inventory(id));
	const attacks = useQuery(queries.attacks(id));
	const rituals = useQuery(queries.rituals(id));
	const powers = useQuery(queries.powers(id));
	return (
		<>
			{skills.isError ? (
				<section>
					<h3>Perícias</h3>
					<RpgErrorState
						error={skills.error}
						retry={() => void skills.refetch()}
					/>
				</section>
			) : skills.isPending ? (
				<RpgSkeleton />
			) : (
				<Records
					title="Perícias"
					rows={skills.data.map((s) =>
						[
							s.name,
							s.attributeSlug,
							s.trainingName,
							s.diceCount + "d20",
							"Bônus " + s.bonus,
						].join(" · "),
					)}
				/>
			)}
			{items.isError ? (
				<section>
					<h3>Inventário</h3>
					<RpgErrorState
						error={items.error}
						retry={() => void items.refetch()}
					/>
				</section>
			) : items.isPending ? (
				<RpgSkeleton />
			) : (
				<details
					onToggle={(event) => showInventory(event.currentTarget.open)}
					className="border-t border-(--edge) py-2"
				>
					<summary className="cursor-pointer py-3 font-serif text-2xl">
						Inventário ({items.data.length})
					</summary>
					{items.data.map(({ entry: e, definition: d }) => (
						<div key={e.id} className="py-3 text-sm">
							<strong>
								{d.name} × {e.quantity} {e.equipped ? "· Equipado" : ""}
							</strong>
							<p>{d.description}</p>
							<p>{e.notes}</p>
							{inventoryOpen && <Modifications id={id} entry={e.id} />}
						</div>
					))}
				</details>
			)}
			{powers.isError ? (
				<section>
					<h3>Poderes</h3>
					<RpgErrorState
						error={powers.error}
						retry={() => void powers.refetch()}
					/>
				</section>
			) : powers.isPending ? (
				<RpgSkeleton />
			) : (
				<Records
					title="Poderes"
					rows={powers.data
						.filter((p) => p.selected)
						.map((p) => p.name + "\n" + p.effectText)}
				/>
			)}
			{rituals.isError ? (
				<section>
					<h3>Rituais</h3>
					<RpgErrorState
						error={rituals.error}
						retry={() => void rituals.refetch()}
					/>
				</section>
			) : rituals.isPending ? (
				<RpgSkeleton />
			) : (
				<Records
					title="Rituais"
					rows={rituals.data.map(({ entry: e, definition: d }) =>
						[
							d.name,
							d.tiers?.normal.effect,
							...d.versions.map((v) => v.effectText),
							d.description,
							e.notes,
						]
							.filter(Boolean)
							.join("\n"),
					)}
				/>
			)}
			{attacks.isError ? (
				<section>
					<h3>Ataques</h3>
					<RpgErrorState
						error={attacks.error}
						retry={() => void attacks.refetch()}
					/>
				</section>
			) : attacks.isPending ? (
				<RpgSkeleton />
			) : (
				<Records
					title="Ataques"
					rows={attacks.data.map(({ entry: e, definition: d, test }) =>
						[
							d.name,
							test
								? "Teste " +
									test.diceCount +
									"d20 (" +
									(test.keep === "highest" ? "maior" : "menor") +
									") · Bônus " +
									test.bonus
								: d.testExpression,
							"Dano " + d.damageExpression,
							d.criticalThreshold && d.criticalMultiplier
								? "Crítico " + d.criticalThreshold + "/x" + d.criticalMultiplier
								: null,
							d.description,
							e.notes,
						]
							.filter(Boolean)
							.join("\n"),
					)}
				/>
			)}
			<details className="border-t border-(--edge) py-2">
				<summary className="cursor-pointer py-3 font-serif text-2xl">
					Suplemento
				</summary>
				<SupplementReferencePanel characterId={id} />
			</details>
		</>
	);
}
export function SheetReview() {
	const { userId = "", characterId = "" } = useParams({ strict: false });
	const id = sheetRef(characterId, userId, true);
	const owner = useQuery(player(userId));
	const sheet = useQuery({ ...queries.character(id), gcTime: 0 });
	if (owner.isPending || sheet.isPending) return <RpgSkeleton />;
	if (owner.isError || sheet.isError)
		return (
			<RpgErrorState
				error={owner.error ?? sheet.error ?? new Error("Falha na consulta")}
				retry={() => {
					void owner.refetch();
					void sheet.refetch();
				}}
			/>
		);
	const c = sheet.data;
	return (
		<article className="mx-auto max-w-6xl wrap-anywhere">
			<header className="sticky top-12 z-10 mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-(--edge) bg-(--canvas) py-2">
				<Link
					className="inline-flex min-h-11 items-center underline"
					to="/admin/users/$userId/characters"
					params={{ userId }}
				>
					Fichas de {owner.data.name}
				</Link>
				<strong className="text-(--accent)">Somente leitura</strong>
			</header>
			<OrdemSheetPaper>
				<div className="grid gap-8 @min-[58rem]:grid-cols-2">
					<div className="@container min-w-0 space-y-5">
						<h2 className="mt-5 font-serif text-4xl">{c.name}</h2>
						{c.imageUrl && (
							<RpgImage src={c.imageUrl} alt={c.name} className="h-48" />
						)}
						{c.systemData.kind === "ordem-paranormal" && (
							<>
								<OrdemHeaderStats characterId={id} value={c.systemData} />
								<OrdemView value={c.systemData} />
							</>
						)}
					</div>
					<div className="min-w-0">
						<Records
							title="História e aparência"
							rows={Object.entries({
								Descrição: c.description,
								Aparência: c.appearance,
								Personalidade: c.personality,
								História: c.background,
								Objetivo: c.objective,
							})
								.filter(([, text]) => text)
								.map(([label, text]) => label + "\n" + text)}
						/>
						<Contents id={id} />
					</div>
				</div>
			</OrdemSheetPaper>
		</article>
	);
}
