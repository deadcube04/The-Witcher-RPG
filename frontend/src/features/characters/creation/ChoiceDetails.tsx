import { useQuery } from "@tanstack/react-query";
import { can, current } from "@/shared/api/access";
import { encyclopediaApi } from "@/shared/api/encyclopedia";
import { RpgModal } from "@/components/overlay/RpgModal";
import { RpgErrorState } from "@/components/feedback/RemoteState";
import { ClassTraits } from "@/features/classes/ClassTraits";
import { Progression } from "@/features/classes/Progression";

type Category = "classes" | "origins" | "trails";
type Entry = { id: string; name: string };
function useRecord(category: Category, id: string) {
	return useQuery({
		queryKey: ["creation-details", current()?.id, category, id],
		queryFn: ({ signal }) => encyclopediaApi.detail(category, id, signal),
		enabled: !!id && can("encyclopedia"),
		staleTime: 60000,
		retry: false,
	});
}
export function ChoiceDetails({
	category,
	entry,
	close,
}: {
	category: Category;
	entry?: Entry;
	close: () => void;
}) {
	const query = useRecord(category, entry?.id ?? "");
	const details = query.data?.details;
	return (
		<RpgModal
			width={860}
			open={!!entry}
			title={entry?.name ?? "Detalhes"}
			onClose={close}
		>
			{query.isPending ? (
				<p role="status">Carregando detalhes…</p>
			) : query.isError ? (
				<RpgErrorState error={query.error} retry={() => void query.refetch()} />
			) : (
				<div className="@container space-y-5 leading-7 wrap-anywhere">
					<p className="whitespace-pre-line">{query.data.description}</p>
					{details?.category === "classes" && (
						<>
							<ClassTraits rules={details} />
							<Progression rules={details} />
						</>
					)}
					{(details?.category === "origins" ||
						details?.category === "trails") && (
						<>
							{details.properties
								.filter(
									(p) =>
										p.value &&
										!(p.label.endsWith("escolhas") && p.value === "0"),
								)
								.map(({ label, value }, index) => (
									<p key={label + index}>
										<strong>{label}</strong> · {value}
									</p>
								))}
							{details.abilities.map((ability) => {
								const gain = details.progression.find(
									(g) => g.abilityId === ability.id,
								);
								return (
									<article
										key={ability.id}
										className="border-t border-(--edge) pt-3"
									>
										<h3 className="font-serif text-2xl">{ability.name}</h3>
										{gain && (
											<p className="font-mono text-sm">
												{gain.unit === "stage" ? "Estágio" : "NEX"} {gain.value}
												{gain.unit !== "stage" && "%"}
											</p>
										)}
										<p>{ability.prerequisites ?? gain?.requirements}</p>
										<p>{ability.description}</p>
										<p>{ability.effect ?? gain?.effect}</p>
									</article>
								);
							})}
						</>
					)}
				</div>
			)}
		</RpgModal>
	);
}
export function TrailHighlights({ id }: { id: string }) {
	const record = useRecord("trails", id);
	if (record.isPending)
		return (
			<p role="status" className="text-sm">
				Carregando detalhes da trilha.
			</p>
		);
	if (record.isError)
		return (
			<RpgErrorState error={record.error} retry={() => void record.refetch()} />
		);
	const details = record.data.details;
	if (details?.category !== "trails") return null;
	const initial = [...details.progression].sort((a, b) => a.value - b.value)[0];
	const ability = details.abilities.find(
		(entry) => entry.id === initial?.abilityId,
	);
	return (
		<div className="space-y-2 text-sm leading-relaxed">
			<p>{record.data.description}</p>
			{initial && (
				<div className="border border-(--edge) bg-(--canvas) p-3">
					<p className="text-xs text-(--muted)">Habilidade inicial</p>
					<h5 className="font-serif text-xl">
						{ability?.name ?? initial.name}
					</h5>
					<p>{ability?.description || initial.effect}</p>
				</div>
			)}
		</div>
	);
}

export function ClassHighlights({ id }: { id: string }) {
	const record = useRecord("classes", id);
	const details = record.data?.details;
	if (
		details?.category !== "classes" ||
		record.data?.attributes.category !== "classes"
	)
		return null;
	const { initialPv, initialPe, initialSan } = record.data.attributes;
	return (
		<details className="text-sm">
			<summary className="min-h-11 cursor-pointer py-3 font-semibold">
				{initialPv != null && initialPe != null && initialSan != null
					? `Base · ${initialPv} PV · ${initialPe} PE · ${initialSan} SAN`
					: "Características da classe"}
			</summary>
			<ClassTraits rules={details} />
		</details>
	);
}
