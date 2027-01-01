import type { ClassRules, Gain, TrailRules } from "@/features/classes/catalog";
import { motion, useReducedMotion } from "motion/react";

function Ability({
	gain,
	rules,
}: {
	gain: Gain;
	rules: ClassRules | TrailRules;
}) {
	const ability = rules.abilities.find((item) => item.id === gain.abilityId);
	const text = [
		...new Set(
			[ability?.description, gain.effect, ability?.effect].filter(Boolean),
		),
	];
	const requirements = gain.requirements || ability?.prerequisites;
	const title = (
		<>
			{gain.name}
			{gain.bonus && <span className="font-mono text-sm"> ({gain.bonus})</span>}
		</>
	);
	if (!text.length && !requirements) return <p>{title}</p>;
	return (
		<details>
			<summary className="min-h-11 cursor-pointer py-2.5 font-semibold marker:text-(--accent) hover:underline focus-visible:outline-2">
				{title}
			</summary>
			<div className="max-w-[68ch] space-y-3 pb-4 text-sm leading-6 whitespace-pre-line text-(--ink)">
				{text.map((line) => (
					<p key={line}>{line}</p>
				))}
				{requirements && <p>Pré-requisitos: {requirements}</p>}
			</div>
		</details>
	);
}

function PowerOptions({ rules, nex }: { rules: ClassRules; nex: number }) {
	const powers = rules.powers.filter((p) => p.value <= nex);
	if (!powers.length) return null;
	return (
		<details>
			<summary className="min-h-11 cursor-pointer py-2 text-sm text-(--accent) focus-visible:outline-2">
				Consultar opções ({powers.length})
			</summary>
			<p className="my-2 text-sm text-(--muted)">
				Escolha um poder. Confira também os pré-requisitos de cada opção.
			</p>
			<div className="divide-y divide-(--edge) pl-3">
				{powers.map((p) => (
					<Ability key={p.abilityId} gain={p} rules={rules} />
				))}
			</div>
		</details>
	);
}

export function Progression({
	rules,
	trail,
	name,
}: {
	rules: ClassRules;
	trail?: TrailRules;
	name?: string;
}) {
	const reduced = useReducedMotion();
	const stages = rules.progression.some((gain) => gain.unit === "stage");
	const unit = stages ? "stage" : "nex";
	const base = rules.progression.filter(
		(gain) => gain.unit === unit && gain.kind !== "transition",
	);
	const extra = trail?.progression.filter((gain) => gain.unit === unit) ?? [];
	const levels = [
		...new Set([...base, ...extra].map((gain) => gain.value)),
	].sort((a, b) => a - b);
	const transitions = rules.progression.filter(
		(gain) => gain.kind === "transition",
	);
	return (
		<section
			aria-label="Progressão"
			className="relative isolate mt-4 border border-(--edge) bg-(--surface) p-4 wrap-anywhere before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[url('/textures/archive-grain.svg')] before:opacity-30 before:mix-blend-overlay sm:p-6"
		>
			<h2 className="mb-4 font-serif text-4xl font-semibold tracking-tight">
				Progressão
			</h2>
			{!levels.length ? (
				<p>Não há progressão cadastrada.</p>
			) : (
				<>
					{levels.length < (stages ? 5 : 20) && (
						<p role="status" className="mb-3">
							Alguns marcos ainda não estão cadastrados.
						</p>
					)}
					<table className="w-full table-fixed text-left text-base max-[640px]:block">
						<thead className="border-y border-(--edge) bg-(--surface-raised) font-mono text-xs uppercase tracking-wide text-(--muted) max-[640px]:sr-only">
							<tr>
								<th scope="col" className="w-25 p-4">
									{stages ? "Estágio" : "NEX"}
								</th>
								<th scope="col" className="p-4">
									Ganhos da classe
								</th>
								<th scope="col" className="p-4">
									{name ?? "Ganhos da trilha"}
								</th>
							</tr>
						</thead>
						<tbody className="max-[640px]:block">
							{levels.map((level) => {
								const common = base.filter(
									(g) => g.value === level && g.kind !== "trail",
								);
								const slot = base.find(
									(g) => g.value === level && g.kind === "trail",
								);
								const specific = extra.filter((g) => g.value === level);
								return (
									<tr
										key={level}
										className="border-b border-(--edge) align-top even:bg-(--surface-raised)/60 max-[640px]:block max-[640px]:py-3"
									>
										<th
											scope="row"
											className="p-4 font-serif text-2xl font-semibold text-(--accent) tabular-nums max-[640px]:block max-[640px]:py-1"
										>
											<span className="hidden max-[640px]:inline">
												{stages ? "Estágio " : "NEX "}
											</span>
											{level}
											{!stages && "%"}
										</th>
										<td className="px-4 py-2 max-[640px]:block max-[640px]:py-0 max-[640px]:empty:hidden">
											{common.map((g) => (
												<div key={g.abilityId ?? g.name}>
													<Ability gain={g} rules={rules} />
													{g.kind === "choice" && (
														<PowerOptions rules={rules} nex={level} />
													)}
												</div>
											))}
										</td>
										<td className="px-4 py-2 max-[640px]:block max-[640px]:py-0 max-[640px]:empty:hidden">
											{(slot || specific.length > 0) && (
												<motion.div
													key={name}
													initial={reduced ? false : { opacity: 0.4 }}
													animate={{ opacity: 1 }}
													transition={{ duration: 0.16 }}
												>
													<span className="hidden text-sm text-(--muted) max-[640px]:block">
														{name ? "Trilha · " + name : "Trilha"}
													</span>
													{trail && specific.length
														? specific.map((g) => (
																<Ability
																	key={g.abilityId ?? g.name}
																	gain={g}
																	rules={trail}
																/>
															))
														: slot &&
															(trail ? (
																<p className="py-2 text-(--muted)">
																	Habilidade não cadastrada
																</p>
															) : (
																<Ability gain={slot} rules={rules} />
															))}
												</motion.div>
											)}
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</>
			)}
			{transitions.length > 0 && (
				<section className="mt-8 border-t border-(--edge) pt-5">
					<h2 className="mb-3 font-serif text-3xl">Transição de classe</h2>
					{transitions.map((g) => (
						<Ability
							key={g.name}
							gain={{ ...g, bonus: "NEX " + g.value + "%" }}
							rules={rules}
						/>
					))}
				</section>
			)}
		</section>
	);
}
