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
			<dl className="my-5 grid grid-cols-3 gap-x-2 border-y border-(--edge) py-4">
				{["PV", "PE", "SAN"].map((stat) => {
					const increase = formula(stat + " " + growth);
					return (
						<div key={stat}>
							<dt className="text-sm font-semibold text-(--accent)">
								{stat}{" "}
								<span className="max-[420px]:sr-only">
									{stat === "SAN" ? "inicial" : "iniciais"}
								</span>
							</dt>
							<dd className="my-1 font-mono text-sm font-semibold tabular-nums @min-[42rem]:text-lg">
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
			<dl className="space-y-2 text-sm leading-6">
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
				<details className="mt-3">
					<summary className="cursor-pointer text-sm font-semibold text-(--accent)">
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
