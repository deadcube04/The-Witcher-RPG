import type { ClassRules } from "@/features/classes/catalog";

export function ClassTraits({ rules }: { rules: ClassRules }) {
	const get = (label: string) =>
		rules.properties
			.filter((p) => p.label === label)
			.map((p) => p.value)
			.join(", ");
	const stages = rules.progression.some((g) => g.unit === "stage");
	const growth = stages ? "por estágio" : "por NEX";
	const formula = (key: string) => {
		const base = get(key);
		const attribute = get("Atributo de " + key);
		return base ? base + (attribute ? " + " + attribute : "") : "—";
	};
	return (
		<>
			<dl className="my-5 grid grid-cols-3 gap-px border border-(--edge) bg-(--edge)">
				{["PV", "PE", "SAN"].map((stat) => {
					const increase = formula(stat + " " + growth);
					return (
						<div key={stat} className="min-w-0 bg-(--surface-raised) p-3">
							<dt className="font-mono text-[11px] font-semibold uppercase tracking-wide text-(--accent)">
								{stat}{" "}
								<span className="max-[420px]:sr-only">
									{stat === "SAN" ? "inicial" : "iniciais"}
								</span>
							</dt>
							<dd className="my-1 break-words font-serif text-base font-semibold tabular-nums @min-[42rem]:text-2xl">
								{formula(stat + (stat === "SAN" ? " inicial" : " iniciais"))}
							</dd>
							{increase !== "—" && (
								<dd className="text-xs leading-5 text-(--muted)">
									+{increase} {growth}
								</dd>
							)}
						</div>
					);
				})}
			</dl>
			<dl className="divide-y divide-(--edge)/60 border-y border-(--edge) text-sm leading-6 [&>div]:py-2">
				{["Treinamento", "Proficiência"].map(
					(key) =>
						get(key) && (
							<div key={key}>
								<dt className="inline font-semibold">
									{key === "Treinamento"
										? "Perícias treinadas"
										: "Proficiências"}
									:{" "}
								</dt>
								<dd className="inline">{get(key)}</dd>
							</div>
						),
				)}
			</dl>
			{get("Criação") && (
				<details className="mt-3 border-b border-(--edge) pb-2">
					<summary className="cursor-pointer font-mono text-[11px] font-semibold uppercase tracking-wide text-(--accent)">
						Criação de personagem
					</summary>
					<p className="mt-2 max-w-[68ch] text-sm leading-6 whitespace-pre-line">
						{get("Criação")}
					</p>
				</details>
			)}
		</>
	);
}
