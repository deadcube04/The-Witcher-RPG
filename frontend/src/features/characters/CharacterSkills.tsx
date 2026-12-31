import { NexusDiceIcon } from "@/components/primitives/NexusFieldIcon";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
	RpgInlineNumber,
	RpgInlineSelect,
} from "@/components/primitives/RpgControls";
import { RpgSearchInput } from "@/components/primitives/RpgSearchInput";
import { useRpgRollFeedback } from "@/components/feedback/RpgRollFeedback";
import { rollOrdemTest } from "@/features/dice/roll";
import { queries } from "@/shared/api/queries";
import type { CharacterSkill } from "@/shared/contracts/character-skill";
import type { OrdemData } from "@/shared/contracts/character-sheet";
import { matchesName } from "@/shared/lib/search";
import { rollParameters } from "@/features/characters/skill-test";

const attributeNames: Record<string, string> = {
	agilidade: "Agilidade",
	forca: "Força",
	intelecto: "Intelecto",
	presenca: "Presença",
	vigor: "Vigor",
};

export function CharacterSkills({
	skills,
	attributes,
	onChange,
	paper = false,
	readiness = false,
}: {
	skills: CharacterSkill[];
	attributes?: OrdemData["attributes"];
	onChange: (skills: CharacterSkill[]) => void;
	paper?: boolean;
	readiness?: boolean;
}) {
	const options = useQuery(queries.characterOptions);
	const feedback = useRpgRollFeedback();
	const [search, setSearch] = useState("");
	const visibleSkills = skills.filter((skill) =>
		matchesName(skill.name, search),
	);
	const update = (id: string, change: Partial<CharacterSkill>) => {
		onChange(
			skills.map((skill) =>
				skill.id === id ? { ...skill, ...change } : skill,
			),
		);
	};
	return (
		<section
			aria-label="Perícias"
			className={
				readiness
					? "@container min-w-0 [@media(min-width:1024px)_and_(min-height:700px)]:h-full [@media(min-width:1024px)_and_(min-height:700px)]:min-h-0"
					: "min-w-0"
			}
		>
			<div
				className={
					readiness
						? "grid gap-3 [@media(min-width:1024px)_and_(min-height:700px)]:h-full [@media(min-width:1024px)_and_(min-height:700px)]:min-h-0 @min-[64rem]:grid-cols-[minmax(0,2.2fr)_minmax(16rem,1fr)]"
						: ""
				}
			>
				<div
					className={
						readiness
							? "relative isolate flex min-w-0 min-h-0 flex-col border-2 border-(--edge) bg-(--surface) before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] before:bg-cover before:opacity-20 before:mix-blend-soft-light"
							: ""
					}
				>
					{feedback.holder}
					<div
						className={
							readiness
								? "flex shrink-0 flex-wrap items-end justify-between gap-3 border-b-2 border-(--edge) p-3"
								: "mb-4"
						}
					>
						{readiness && (
							<div className="min-w-0">
								<h2 className="font-serif text-3xl font-semibold leading-none">
									Perícias do agente
								</h2>
								<p className="mt-1 font-serif text-base italic text-(--muted)">
									Atributos, treinamento e bônus totais.
								</p>
							</div>
						)}
						<div className="w-full sm:w-64">
							<RpgSearchInput
								appearance={paper || readiness ? "paper" : undefined}
								archiveSearch={readiness}
								label="Buscar perícia"
								value={search}
								onChange={setSearch}
							/>
						</div>
					</div>
					{options.error && (
						<p role="alert" className="mb-4 text-sm">
							Não foi possível carregar as opções das perícias.
						</p>
					)}
					{visibleSkills.length === 0 ? (
						<div
							className={`bg-(--panel) px-5 py-10 text-center text-sm text-(--muted) ${paper ? "border border-(--edge)" : "rounded-2xl"}`}
						>
							{skills.length === 0
								? "Nenhuma perícia disponível nesta ficha."
								: "Nenhuma perícia corresponde à busca."}
						</div>
					) : (
						<div
							className={
								readiness
									? "@container/skills min-w-0 flex-1 [@media(min-width:1024px)_and_(min-height:700px)]:min-h-0 [@media(min-width:1024px)_and_(min-height:700px)]:overflow-y-auto focus-visible:outline-2"
									: paper
										? "min-w-0 overflow-x-auto border border-(--edge) focus-visible:outline-2"
										: "min-w-0 overflow-x-auto rounded-2xl ring-1 ring-(--edge)/50"
							}
							role="region"
							aria-label="Tabela de perícias"
							tabIndex={0}
						>
							<table
								className={
									readiness
										? "block w-full table-fixed text-center text-sm @min-[42rem]/skills:table"
										: paper
											? "w-full min-w-[31rem] text-center text-sm"
											: "w-full min-w-[640px] text-center text-sm"
								}
							>
								<thead
									className={
										readiness
											? "hidden border-b border-(--edge) bg-(--canvas) font-serif text-sm uppercase @min-[42rem]/skills:table-header-group [@media(min-width:1024px)_and_(min-height:700px)]:sticky [@media(min-width:1024px)_and_(min-height:700px)]:top-0 [@media(min-width:1024px)_and_(min-height:700px)]:z-10"
											: paper
												? "border-b border-(--ink) bg-(--canvas) font-serif text-xs tracking-wide text-(--ink) uppercase"
												: "bg-(--canvas) text-[11px] uppercase tracking-wider text-(--muted)"
									}
								>
									<tr>
										<th
											scope="col"
											className={`px-3 py-2.5 font-semibold ${paper ? "text-left" : ""}`}
										>
											Perícia
										</th>
										<th
											scope="col"
											className={
												readiness
													? "w-[16%] px-1 py-2.5"
													: "px-3 py-2.5 font-semibold"
											}
										>
											Atributo
										</th>
										<th
											scope="col"
											className={
												readiness
													? "w-[25%] px-1 py-2.5"
													: "px-3 py-2.5 font-semibold"
											}
										>
											Treinamento
										</th>
										<th
											scope="col"
											className={
												readiness
													? "w-[10%] px-1 py-2.5"
													: "px-3 py-2.5 font-semibold"
											}
										>
											Bônus
										</th>
										<th
											scope="col"
											className={`px-3 py-2.5 font-semibold ${paper ? "w-20" : ""}`}
										>
											Outros
										</th>
										{readiness && (
											<th scope="col" className="w-[14%] px-1 py-2.5">
												Rolar
											</th>
										)}
									</tr>
								</thead>
								<tbody
									role="rowgroup"
									className={
										readiness
											? "block divide-y divide-(--edge)/50 @min-[42rem]/skills:table-row-group"
											: "divide-y divide-(--edge)/35"
									}
								>
									{visibleSkills.map((skill) => (
										<tr
											key={skill.id}
											role="row"
											className={
												readiness
													? "grid grid-cols-2 gap-x-2 bg-(--surface)/40 px-3 py-2 hover:bg-(--surface-raised)/60 @min-[42rem]/skills:table-row"
													: paper
														? "even:bg-(--panel)/70"
														: "bg-(--panel)"
											}
										>
											<th
												scope="row"
												role="rowheader"
												className={
													readiness
														? "col-span-full px-1.5 py-1.5 text-left font-serif text-lg font-semibold wrap-anywhere @min-[42rem]/skills:table-cell"
														: "px-3 py-1.5 font-normal"
												}
											>
												{readiness ? (
													skill.name
												) : (
													<span
														className={`grid w-full max-w-56 grid-cols-[1.25rem_1fr] items-center gap-2 text-left ${paper ? "" : "mx-auto"}`}
													>
														<button
															type="button"
															aria-label={`Rolar ${skill.name}`}
															onClick={() =>
																feedback.show(
																	skill.name,
																	rollOrdemTest(
																		rollParameters(skill, attributes),
																	),
																)
															}
															className="rounded-sm text-(--accent) focus-visible:outline-2 focus-visible:outline-(--accent)"
														>
															<NexusDiceIcon
																aria-hidden="true"
																className="size-5"
															/>
														</button>
														<span>{skill.name}</span>
													</span>
												)}
											</th>
											<td
												className={
													readiness
														? "min-w-0 px-1.5 py-1.5 @min-[42rem]/skills:table-cell"
														: "px-3 py-1.5"
												}
												role="cell"
											>
												{readiness && (
													<span className="mb-1 block text-[10px] uppercase tracking-wider text-(--muted) @min-[42rem]/skills:hidden">
														Atributo
													</span>
												)}
												<RpgInlineSelect
													paper={paper || readiness}
													label={`Atributo de ${skill.name}`}
													value={skill.attributeId}
													options={(options.data?.attributes ?? []).map(
														(entry) => ({
															value: entry.id,
															label: attributeNames[entry.slug] ?? entry.name,
														}),
													)}
													onChange={(attributeId) => {
														const attribute = options.data?.attributes.find(
															(entry) => entry.id === attributeId,
														);
														if (attribute)
															update(skill.id, {
																attributeId,
																attributeSlug: attribute.slug,
															});
													}}
												/>
											</td>
											<td
												className={
													readiness
														? "min-w-0 px-1.5 py-1.5 @min-[42rem]/skills:table-cell"
														: "px-3 py-1.5"
												}
												role="cell"
											>
												{readiness && (
													<span className="mb-1 block text-[10px] uppercase tracking-wider text-(--muted) @min-[42rem]/skills:hidden">
														Treinamento
													</span>
												)}
												<RpgInlineSelect
													paper={paper || readiness}
													label={`Treinamento de ${skill.name}`}
													value={skill.trainingLevelId ?? ""}
													options={[
														{ value: "", label: "Leigo" },
														...(
															options.data?.trainingLevels.filter(
																(entry) => entry.bonus > 0,
															) ?? []
														).map((entry) => ({
															value: entry.id,
															label: entry.name,
														})),
													]}
													onChange={(trainingLevelId) => {
														const level = options.data?.trainingLevels.find(
															(entry) => entry.id === trainingLevelId,
														);
														const trainingBonus = level?.bonus ?? 0;
														update(skill.id, {
															trainingLevelId: trainingLevelId || null,
															trainingName: level?.name ?? "Leigo",
															trainingBonus,
															bonus: trainingBonus + skill.otherBonus,
														});
													}}
												/>
											</td>
											<td
												aria-label={`Bônus de ${skill.name}`}
												role="cell"
												className={
													readiness
														? "px-1.5 py-1.5 font-serif text-xl font-semibold tabular-nums @min-[42rem]/skills:table-cell"
														: "px-3 py-1.5 font-mono font-semibold text-(--accent)"
												}
											>
												{readiness && (
													<span className="mb-1 block text-[10px] uppercase tracking-wider text-(--muted) @min-[42rem]/skills:hidden">
														Bônus
													</span>
												)}
												{skill.bonus >= 0 ? "+" : ""}
												{skill.bonus}
											</td>
											<td
												className={
													readiness
														? "min-w-0 px-1.5 py-1.5 @min-[42rem]/skills:table-cell"
														: "px-3 py-1.5"
												}
												role="cell"
											>
												{readiness && (
													<span className="mb-1 block text-[10px] uppercase tracking-wider text-(--muted) @min-[42rem]/skills:hidden">
														Outros
													</span>
												)}
												<RpgInlineNumber
													paper={paper || readiness}
													label={`Outros de ${skill.name}`}
													value={skill.otherBonus}
													min={-99}
													max={99}
													onChange={(otherBonus) =>
														update(skill.id, {
															otherBonus,
															bonus: skill.trainingBonus + otherBonus,
														})
													}
												/>
											</td>
											{readiness && (
												<td
													role="cell"
													className="col-span-full px-1.5 py-1.5 @min-[42rem]/skills:table-cell"
												>
													<button
														type="button"
														aria-label={"Rolar " + skill.name}
														onClick={() =>
															feedback.show(
																skill.name,
																rollOrdemTest(
																	rollParameters(skill, attributes),
																),
															)
														}
														className="inline-flex min-h-10 w-full items-center justify-center gap-1 border border-(--accent) bg-[color:var(--archive-action,var(--accent))] px-1.5 font-serif font-semibold whitespace-nowrap text-[color:var(--archive-action-ink,var(--on-accent))] hover:brightness-110 focus-visible:outline-2"
													>
														<NexusDiceIcon
															aria-hidden="true"
															className="size-5"
														/>
														Rolar
													</button>
												</td>
											)}
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}
				</div>
				{readiness && (
					<aside className="hidden min-w-0 self-start border-2 border-(--edge) bg-(--surface) p-4 @min-[64rem]:block [@media(min-width:1024px)_and_(min-height:700px)]:max-h-full [@media(min-width:1024px)_and_(min-height:700px)]:overflow-y-auto">
						<h3 className="font-serif text-2xl font-semibold leading-none">
							Consulta rápida
						</h3>
						<p className="mt-1 font-serif italic text-(--muted)">
							Referência sobre a rolagem.
						</p>
						<dl className="mt-3 divide-y divide-(--edge)/70 border-t border-(--edge) text-sm leading-5">
							<div className="py-3">
								<dt className="font-serif text-lg font-semibold">Atributo</dt>
								<dd className="mt-1 text-(--muted)">
									Define a quantidade de dados do teste. Com valor zero, a
									rolagem usa dois dados e conserva o menor.
								</dd>
							</div>
							<div className="py-3">
								<dt className="font-serif text-lg font-semibold">
									Treinamento
								</dt>
								<dd className="mt-1 text-(--muted)">
									O grau escolhido determina o bônus de treinamento.
								</dd>
							</div>
							<div className="py-3">
								<dt className="font-serif text-lg font-semibold">
									Bônus total
								</dt>
								<dd className="mt-1 text-(--muted)">
									Soma do bônus de treinamento e Outros. É adicionado ao
									resultado do teste.
								</dd>
							</div>
							<div className="pt-3">
								<dt className="font-serif text-lg font-semibold">
									Ajustes em Outros
								</dt>
								<dd className="mt-1 text-(--muted)">
									Modificador adicional somado ao bônus de treinamento.
								</dd>
							</div>
						</dl>
					</aside>
				)}
			</div>
		</section>
	);
}
