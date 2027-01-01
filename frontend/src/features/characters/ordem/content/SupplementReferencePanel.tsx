import type { CompanionReference } from "@/shared/contracts/supplement";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { RpgErrorState, RpgSkeleton } from "@/components/feedback/RemoteState";
import { queries } from "@/shared/api/queries";

function Companions({
	companions,
	sourceName,
	title = "Aliados e companheiros ativos",
}: {
	companions: CompanionReference[];
	sourceName: (id: string) => string;
	title?: string;
}) {
	if (!companions.length) return null;
	return (
		<section
			className="my-3 space-y-2 border-2 border-(--edge) bg-(--surface) p-3"
			aria-label={title}
		>
			<h4 className="font-serif text-2xl font-semibold">{title}</h4>
			<p className="text-sm text-(--muted)">
				Vínculos designados pelo mestre. Aplique os bônus e custos da regra ao
				jogar.
			</p>
			{companions.map((item) => (
				<article key={item.id} className="border-t border-(--edge) pt-2">
					<h5 className="font-serif text-lg font-semibold">{item.name}</h5>
					<p className="font-mono text-xs text-(--muted)">
						{sourceName(item.supplementId)} · p. {item.sourcePage}
					</p>
					<p className="mt-1 text-sm leading-6">{item.ruleSummary}</p>
					<p className="text-xs text-(--muted)">
						{item.metricLabel}: {item.progress} / {item.goal}
					</p>
				</article>
			))}
		</section>
	);
}
export function SupplementReferencePanel({
	characterId,
	readiness = false,
}: {
	characterId: string;
	readiness?: boolean;
}) {
	const reference = useQuery(queries.supplementReference(characterId));
	const sources = useQuery(queries.supplements);
	if (reference.isPending) return <RpgSkeleton />;
	if (reference.error)
		return (
			<RpgErrorState
				error={reference.error}
				retry={() => void reference.refetch()}
			/>
		);
	if (!reference.data.supplementId)
		return (
			<p
				className={
					readiness
						? "border-2 border-(--edge) bg-(--surface) p-6 font-serif text-lg text-(--muted)"
						: "rounded-2xl bg-(--panel) p-6 text-sm text-(--muted)"
				}
			>
				Ative um suplemento na campanha ou nesta ficha para consultar suas
				regras.
			</p>
		);
	const sourceName = (id?: string) =>
		sources.data?.find((entry) => entry.id === id)?.name ?? "Suplemento";
	const title = (reference.data.supplementIds ?? [reference.data.supplementId])
		.map(sourceName)
		.join(" + ");
	if (readiness)
		return (
			<section
				aria-label="Referência do suplemento"
				className="@container min-w-0"
			>
				<div className="grid min-w-0 items-start gap-3 @min-[54rem]:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
					<article className="relative isolate min-w-0 border-2 border-(--edge) bg-(--surface) p-3 sm:p-4 before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] before:bg-cover before:opacity-20 before:mix-blend-soft-light">
						<header className="border-b-2 border-(--edge) pb-3">
							<div className="flex flex-wrap items-center gap-3">
								<h3 className="font-serif text-3xl font-semibold leading-none">
									{title}
								</h3>
								<span className="border border-(--accent) bg-[color:var(--archive-action,var(--accent))] px-2 py-1 text-xs font-semibold text-[color:var(--archive-action-ink,var(--on-accent))]">
									Suplemento ativo
								</span>
							</div>
							<p className="mt-1 font-serif italic text-(--muted)">
								Consulte as regras em uso nesta ficha.
							</p>
						</header>
						<Companions
							companions={reference.data.companions ?? []}
							sourceName={sourceName}
						/>
						<Companions
							companions={reference.data.links ?? []}
							sourceName={sourceName}
							title="Vínculos de Transmissão"
						/>
						<h4 className="my-2 border-b border-(--edge) pb-2 font-serif text-2xl font-semibold">
							Regras em jogo
						</h4>
						{reference.data.rules.length === 0 ? (
							<p className="py-3 text-(--muted)">Nenhuma regra liberada.</p>
						) : (
							<div className="space-y-1.5">
								{reference.data.rules.map((rule) => (
									<details
										key={rule.id}
										className="group border border-(--edge) bg-(--canvas)"
									>
										<summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-3 py-2 focus-visible:outline-2 group-open:bg-[#e8d5b4] group-open:text-[#201a14]">
											<div className="min-w-0 flex-1">
												<div className="flex flex-wrap items-center gap-2">
													<span className="font-serif text-xl font-semibold leading-tight wrap-anywhere">
														{rule.name}
													</span>
													{(rule.referenceOnly || rule.optional) && (
														<span className="border border-current px-1.5 py-0.5 text-[11px]">
															{rule.referenceOnly
																? "Somente consulta"
																: "Opcional"}
														</span>
													)}
												</div>
												<span className="mt-1 block font-mono text-[10px] uppercase tracking-wide">
													{sourceName(rule.supplementId)} · p. {rule.sourcePage}
												</span>
												{rule.text && (
													<span className="mt-1 line-clamp-1 block font-serif text-base italic group-open:hidden">
														{rule.text}
													</span>
												)}
											</div>
											<span className="shrink-0 text-sm font-semibold group-open:hidden">
												Abrir
											</span>
											<span className="hidden shrink-0 text-sm font-semibold group-open:inline">
												Fechar
											</span>
										</summary>
										<p className="border-t border-(--edge)/60 p-3 text-sm leading-6 whitespace-pre-wrap text-(--ink) wrap-anywhere">
											{rule.text}
										</p>
									</details>
								))}
							</div>
						)}
					</article>
					<aside className="relative isolate min-w-0 border-2 border-(--edge) bg-(--surface) p-3 sm:p-4 before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] before:bg-cover before:opacity-20 before:mix-blend-soft-light">
						<h4 className="font-serif text-3xl font-semibold leading-none">
							Ameaças
						</h4>
						<p className="mt-1 border-b-2 border-(--edge) pb-3 font-serif italic text-(--muted)">
							Referências disponíveis no bestiário.
						</p>
						{reference.data.threats.length === 0 ? (
							<p className="py-3 text-sm text-(--muted)">
								Nenhuma ameaça liberada para esta campanha.
							</p>
						) : (
							<ul className="divide-y divide-(--edge)/80">
								{reference.data.threats.map((threat) => (
									<li
										key={threat.id}
										className="flex flex-wrap items-center gap-2 py-3"
									>
										<div className="min-w-0 flex-1 basis-36">
											<p className="font-serif text-lg font-semibold leading-tight wrap-anywhere">
												{threat.name}
											</p>
											<p className="mt-1 font-mono text-[10px] uppercase text-(--muted)">
												{sourceName(threat.supplementId)} · p.{" "}
												{threat.sourcePage}
											</p>
											<p className="mt-1 line-clamp-2 text-xs leading-5 text-(--muted)">
												{threat.description}
											</p>
										</div>
										<Link
											to="/bestiary/$threatId"
											params={{ threatId: threat.id }}
											aria-label={"Abrir " + threat.name + " no bestiário"}
											className="inline-flex min-h-10 items-center justify-center border border-(--accent) bg-[color:var(--archive-action,var(--surface-raised))] px-2 font-serif text-sm font-semibold text-[color:var(--archive-action-ink,var(--ink))]! hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2"
										>
											Abrir no bestiário
										</Link>
									</li>
								))}
							</ul>
						)}
					</aside>
				</div>
			</section>
		);
	return (
		<section className="space-y-8" aria-label="Referência do suplemento">
			<header className="border-b border-(--edge)/60 pb-5">
				<p className="font-mono text-[10px] uppercase tracking-[0.2em] text-(--accent)">
					{title}
				</p>
				<h3 className="mt-2 font-serif text-3xl">Regras e ameaças</h3>
				<p className="mt-2 max-w-2xl text-sm leading-6 text-(--muted)">
					Consulte regras ativas e referências de aplicação manual nesta ficha.
				</p>
			</header>
			<Companions
				companions={reference.data.companions ?? []}
				sourceName={sourceName}
			/>
			<Companions
				companions={reference.data.links ?? []}
				sourceName={sourceName}
				title="Vínculos de Transmissão"
			/>
			<div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="space-y-3">
					<h4 className="font-serif text-2xl">Regras em jogo</h4>
					{reference.data.rules.length === 0 ? (
						<p className="text-sm text-(--muted)">Nenhuma regra liberada.</p>
					) : (
						reference.data.rules.map((rule) => (
							<details
								key={rule.id}
								className="group rounded-2xl border border-(--edge)/55 bg-(--panel) p-4"
							>
								<summary className="cursor-pointer list-none">
									<span className="font-mono text-[10px] uppercase tracking-wider text-(--accent)">
										{sourceName(rule.supplementId)} · p. {rule.sourcePage}{" "}
										{rule.referenceOnly
											? "· somente consulta"
											: rule.optional
												? "· opcional"
												: ""}
									</span>
									<span className="mt-1 block font-serif text-xl">
										{rule.name}
									</span>
								</summary>
								<p className="mt-4 whitespace-pre-wrap border-t border-(--edge)/50 pt-4 text-sm leading-7 text-(--muted)">
									{rule.text}
								</p>
							</details>
						))
					)}
				</div>
				<aside className="space-y-3">
					<h4 className="font-serif text-2xl">Ameaças</h4>
					{reference.data.threats.length === 0 ? (
						<p className="text-sm text-(--muted)">
							Nenhuma ameaça liberada para esta campanha.
						</p>
					) : (
						reference.data.threats.map((threat) => (
							<Link
								key={threat.id}
								to="/bestiary/$threatId"
								params={{ threatId: threat.id }}
								className="block rounded-2xl border border-(--edge)/55 bg-(--panel) p-4 transition-colors hover:border-(--accent) focus-visible:outline-2 focus-visible:outline-(--accent)"
							>
								<span className="font-mono text-[10px] uppercase tracking-wider text-(--accent)">
									{sourceName(threat.supplementId)} · p. {threat.sourcePage}
								</span>
								<span className="mt-1 block font-serif text-xl">
									{threat.name}
								</span>
								<span className="mt-2 line-clamp-3 block text-xs leading-5 text-(--muted)">
									{threat.description}
								</span>
							</Link>
						))
					)}
				</aside>
			</div>
		</section>
	);
}
