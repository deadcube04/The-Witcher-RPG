import { encyclopediaValueLabel } from "@/components/encyclopedia/value-labels";
import type { EncyclopediaDetail } from "@/shared/contracts/encyclopedia";
const scalar = (value: string | number | boolean): string =>
	typeof value === "boolean"
		? value
			? "Sim"
			: "Não"
		: encyclopediaValueLabel(String(value));
export function EncyclopediaDetailContent({
	entry,
}: {
	entry: EncyclopediaDetail;
}) {
	const details = entry.details;
	return (
		<div className="space-y-4 break-words font-serif text-[1.05rem] leading-snug [overflow-wrap:anywhere]">
			{entry.description ? (
				<p className="max-w-[75ch] whitespace-pre-wrap">{entry.description}</p>
			) : (
				<p className="text-(--muted)">Não há descrição cadastrada.</p>
			)}
			{details.properties.length > 0 && (
				<dl className="grid grid-cols-1 gap-x-4 gap-y-2 border-y-2 border-(--edge) py-3 min-[360px]:grid-cols-2">
					{details.properties.map((property, index) => (
						<div key={index}>
							<dt className="font-mono text-[11px] font-semibold uppercase tracking-wide text-(--muted)">
								{property.label}
							</dt>
							<dd className="mt-0.5 whitespace-pre-wrap font-serif text-lg font-medium text-(--ink)">
								{scalar(property.value)}
							</dd>
						</div>
					))}
				</dl>
			)}
			{"abilities" in details && (
				<section>
					<h4 className="mb-3 text-lg font-semibold">Habilidades vinculadas</h4>
					{details.abilities.length === 0 ? (
						<p className="text-(--muted)">Não há habilidades cadastradas.</p>
					) : (
						<ul className="space-y-5">
							{details.abilities.map((ability) => (
								<li key={ability.id}>
									<h5 className="font-semibold">{ability.name}</h5>
									{ability.description && (
										<p className="whitespace-pre-wrap">{ability.description}</p>
									)}
									{ability.effect && ability.effect !== ability.description && (
										<p className="whitespace-pre-wrap">{ability.effect}</p>
									)}
									{ability.prerequisites && (
										<p>Pré-requisitos: {ability.prerequisites}</p>
									)}
								</li>
							))}
						</ul>
					)}
				</section>
			)}
			{"progression" in details && (
				<section>
					<h4 className="mb-3 text-lg font-semibold">Progressão</h4>
					{details.progression.length === 0 ? (
						<p className="text-(--muted)">Não há progressão cadastrada.</p>
					) : (
						<ol className="space-y-4">
							{[...details.progression]
								.sort(
									(a, b) =>
										a.unit.localeCompare(b.unit) ||
										a.value - b.value ||
										a.name.localeCompare(b.name),
								)
								.map((milestone, index) => (
									<li
										key={`${milestone.unit}-${milestone.value}-${milestone.abilityId ?? index}`}
									>
										<h5 className="font-semibold">
											{milestone.unit === "nex"
												? `NEX ${milestone.value}%`
												: milestone.unit === "stage" ||
														milestone.unit === "estagio"
													? `Estágio ${milestone.value}`
													: `${milestone.unit} ${milestone.value}`}{" "}
											· {milestone.name}
										</h5>
										{milestone.effect && (
											<p className="whitespace-pre-wrap">{milestone.effect}</p>
										)}
										{milestone.requirements && (
											<p>Requisitos: {milestone.requirements}</p>
										)}
									</li>
								))}
						</ol>
					)}
				</section>
			)}
			{"versions" in details && (
				<section>
					<h4 className="mb-3 text-lg font-semibold">Versões</h4>
					{details.versions.length === 0 ? (
						<p className="text-(--muted)">Não há versões cadastradas.</p>
					) : (
						<ul className="space-y-5">
							{details.versions.map((version, index) => (
								<li key={`${version.version}-${index}`}>
									<h5 className="font-semibold">{version.version}</h5>
									<p>
										{[
											version.peCost !== null
												? `Custo: ${version.peCost} PE`
												: null,
											version.additionalPeCost !== null
												? `Custo adicional: ${version.additionalPeCost} PE`
												: null,
											version.requiredCircle !== null
												? `Círculo exigido: ${version.requiredCircle}`
												: null,
											version.affinityRequired !== null
												? `Exige afinidade: ${scalar(version.affinityRequired)}`
												: null,
										]
											.filter(Boolean)
											.join(" · ")}
									</p>
									{version.effect && (
										<p className="whitespace-pre-wrap">{version.effect}</p>
									)}
								</li>
							))}
						</ul>
					)}
				</section>
			)}
			{"relatedRules" in details && details.relatedRules.length > 0 && (
				<section>
					<h4 className="font-semibold">Regras relacionadas</h4>
					<ul>
						{details.relatedRules.map((rule) => (
							<li key={`${rule.id}-${rule.relation}`}>
								{rule.name} · {encyclopediaValueLabel(rule.relation)}
							</li>
						))}
					</ul>
				</section>
			)}
			{"links" in details && details.links.length > 0 && (
				<section>
					<h4 className="font-semibold">Vínculos</h4>
					<ul>
						{details.links.map((link) => (
							<li key={`${link.category}-${link.id}`}>
								{link.category === "classes" ? "Classe" : "Trilha"}: {link.name}
							</li>
						))}
					</ul>
				</section>
			)}
		</div>
	);
}
