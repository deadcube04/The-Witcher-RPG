import { useQuery } from "@tanstack/react-query";
import { RpgInlineSelect } from "@/components/primitives/RpgControls";
import type { OrdemData } from "@/shared/contracts/character-sheet";
import { queries } from "@/shared/api/queries";

const creditOptions = [
	{ value: "", label: "Não definido" },
	{ value: "BAIXO", label: "Baixo" },
	{ value: "MEDIO", label: "Médio" },
	{ value: "ALTO", label: "Alto" },
	{ value: "ILIMITADO", label: "Ilimitado" },
] as const;
type CreditLimit = NonNullable<OrdemData["creditLimit"]>;

function isCreditLimit(value: string): value is CreditLimit {
	return creditOptions.some((option) => option.value === value && value !== "");
}

export function OrdemHeaderStats({
	value,
	onChange,
}: {
	value: OrdemData;
	onChange?: (value: OrdemData) => void;
}) {
	const options = useQuery(queries.characterOptions);
	const nexOptions = (value.progressionMode === "nex" ? options.data?.nex ?? [] : [{ value: 0 }, ...(options.data?.nex ?? [])]).map((entry) => ({
		value: String(entry.value),
		label: `${entry.value}%`,
	}));
	const stats = [
		[value.progressionMode === "survivor" ? "Estágio" : "NEX", value.progressionMode === "survivor" ? String(value.survivorStage ?? 1) : `${value.nex}%`],
		[
			"Classe",
			value.progressionMode === "survivor" ? "Sobrevivente" : options.data?.classes.find((entry) => entry.id === value.classId)?.name ?? "Não definida",
		],
		[
			"Origem",
			options.data?.origins.find((entry) => entry.id === value.originId)
				?.name ?? "Não definida",
		],
		["Crédito", value.creditLimit ?? "Não definido"],
		["Deslocamento", "9m / 6q"],
	] as const;

	return (
		<section aria-label="Resumo da ficha" className="min-w-0">
			<dl className="grid grid-cols-2 gap-2 @min-[38rem]:@max-[56rem]:grid-cols-[0.65fr_1fr_1fr_1fr_1.35fr] @max-[38rem]:[&>div:last-child]:col-span-2 @min-[70rem]:grid-cols-3">
				{stats.map(([label, text]) => (
					<div
						key={label}
						className="min-w-0 border border-(--edge) bg-(--surface)"
					>
						<dt className="bg-(--ink) px-2 py-1 font-serif text-xs font-bold text-(--surface) uppercase">
							{label}
						</dt>
						<dd className="flex min-h-10 min-w-0 items-center px-2 py-1 text-sm font-semibold wrap-anywhere">
							{label === "NEX" && onChange ? (
								<RpgInlineSelect
									paper
									label="NEX"
									value={String(value.nex)}
									onChange={(next) => {
										const nex = Number(next);
										if (nexOptions.some((option) => option.value === next))
											onChange({ ...value, nex });
									}}
									options={nexOptions}
								/>
							) : label === "Crédito" && onChange ? (
								<RpgInlineSelect
									paper
									label="Crédito"
									value={value.creditLimit ?? ""}
									onChange={(creditLimit) => {
										if (creditLimit === "") {
											onChange({ ...value, creditLimit: null });
										} else if (isCreditLimit(creditLimit)) {
											onChange({ ...value, creditLimit });
										}
									}}
									options={creditOptions.map((option) => ({
										value: option.value,
										label: option.label,
									}))}
								/>
							) : (
								text
							)}
						</dd>
					</div>
				))}
			</dl>
		</section>
	);
}
