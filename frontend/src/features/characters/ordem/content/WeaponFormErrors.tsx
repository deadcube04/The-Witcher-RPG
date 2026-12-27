import { fieldError } from "@/shared/lib/form-error";

const labels: Record<string, string> = {
	name: "Nome",
	description: "Descrição",
	kind: "Tipo",
	category: "Categoria",
	spaces: "Espaços",
	skillId: "Perícia",
	skillName: "Perícia",
	testExpression: "Teste",
	damageExpression: "Dano",
	damageType: "Tipo de dano",
	criticalThreshold: "Margem crítica",
	criticalMultiplier: "Multiplicador crítico",
	rangeText: "Alcance",
	special: "Especial",
};

export function WeaponFormErrors({ errors }: { errors: readonly unknown[] }) {
	if (!errors.length) return null;
	const fields = new Set<string>();
	for (const error of errors) {
		if (!error || typeof error !== "object") continue;
		for (const key of Object.keys(error)) {
			if (labels[key]) fields.add(labels[key]);
		}
	}
	return (
		<p role="alert" className="text-sm text-(--danger)">
			{fields.size
				? `Confira os campos indicados: ${[...fields].join(", ")}.`
				: (fieldError(errors) ?? "Confira os dados antes de salvar.")}
		</p>
	);
}
