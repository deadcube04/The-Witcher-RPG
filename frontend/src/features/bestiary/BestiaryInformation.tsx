import type { BestiaryThreat } from "@/shared/contracts/bestiary";

function NarrativeSection({
	title,
	text,
}: {
	title: string;
	text?: string | null;
}) {
	return (
		<section className="border-t border-(--edge)/65 py-5 @min-[46rem]:grid @min-[46rem]:grid-cols-[10rem_minmax(0,1fr)] @min-[46rem]:gap-8">
			<h3 className="font-serif text-2xl font-semibold leading-tight text-(--accent)">
				{title}
			</h3>
			{text?.trim() ? (
				<p className="mt-3 max-w-[72ch] whitespace-pre-line text-sm leading-7 text-(--ink) @min-[46rem]:mt-0 @min-[46rem]:text-base">
					{text}
				</p>
			) : (
				<p className="mt-3 text-sm italic text-(--muted) @min-[46rem]:mt-0">
					Informação ainda não disponível.
				</p>
			)}
		</section>
	);
}

export function BestiaryInformation({ threat }: { threat: BestiaryThreat }) {
	return (
		<div className="mx-auto max-w-5xl pb-5">
			<div className="mb-6 max-w-2xl">
				<h2 className="font-serif text-4xl font-semibold leading-tight">
					Conheça a ameaça
				</h2>
				<p className="mt-1 text-sm leading-6 text-(--muted)">
					Relatos e observações sobre sua presença no mundo.
				</p>
			</div>
			<NarrativeSection title="Resumo" text={threat.description} />
			<NarrativeSection title="Aparência" text={threat.appearance} />
			<NarrativeSection title="Comportamento" text={threat.behavior} />
			<NarrativeSection title="História" text={threat.history} />
			{(threat.beingTypeDescription ||
				threat.descriptors.length > 0 ||
				threat.sourceRef) && (
				<div className="mt-5 border border-(--edge) bg-(--surface-raised) p-4 text-sm leading-6 text-(--muted)">
					{threat.beingTypeDescription && (
						<p className="max-w-[68ch]">{threat.beingTypeDescription}</p>
					)}
					{threat.descriptors.length > 0 && (
						<p className="mt-3">
							Descritores: {threat.descriptors.join(" · ")}
						</p>
					)}
					{threat.sourceRef && (
						<p className="mt-3">Fonte: {threat.sourceRef}</p>
					)}
				</div>
			)}
		</div>
	);
}
