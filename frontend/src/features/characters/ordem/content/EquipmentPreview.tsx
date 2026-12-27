import type { EquipmentOption } from "@/shared/contracts/supplement-modification";
import type { CharacterInventoryItem } from "@/shared/contracts/ordem-inventory";
import type { CharacterAttack } from "@/shared/contracts/ordem-attack";

function formula(test: NonNullable<CharacterAttack["test"]>, change: number) {
	const bonus = test.bonus + change;
	return `${test.diceCount}d20 (${test.keep === "highest" ? "maior" : "menor"}) ${bonus >= 0 ? "+" : "−"} ${Math.abs(bonus)}`;
}

export function EquipmentPreview({
	option,
	item,
	attack,
}: {
	option: EquipmentOption;
	item: CharacterInventoryItem;
	attack?: CharacterAttack;
}) {
	const { before, after, selected, categoryIncrease } = option;
	const category = item.effectiveCategory;
	const delta = selected ? -categoryIncrease : categoryIncrease;
	const multiplier =
		item.definition.kind === "weapon"
			? item.definition.criticalMultiplier
			: null;
	const rows = [
		{
			label: "Categoria",
			from: category === null ? "—" : String(category),
			to:
				category === null
					? `${delta > 0 ? "+" : ""}${delta}`
					: String(category + delta),
		},
	];
	if (before.bonus !== after.bonus) {
		const test = attack?.test;
		rows.push({
			label: "Ataque",
			from: test ? formula(test, 0) : `Teste + ${before.bonus}`,
			to: test
				? formula(test, after.bonus - before.bonus)
				: `Teste + ${after.bonus}`,
		});
	}
	if (before.damage !== after.damage)
		rows.push({ label: "Dano", from: before.damage, to: after.damage });
	if (before.threshold !== after.threshold) {
		const suffix = multiplier ? `/x${multiplier}` : "";
		rows.push({
			label: "Crítico",
			from: before.threshold + suffix,
			to: after.threshold + suffix,
		});
	}
	if (before.rangeText !== after.rangeText)
		rows.push({
			label: "Alcance",
			from: before.rangeText || "—",
			to: after.rangeText || "—",
		});
	return (
		<div className="space-y-4">
			<h4 className="font-serif text-xl">{option.name}</h4>
			<p className="whitespace-pre-line text-sm leading-6">
				{option.effectSummary}
			</p>
			<dl className="divide-y divide-(--edge) rounded-xl border border-(--edge) bg-(--panel) px-4">
				{rows.map((row) => (
					<div
						key={row.label}
						className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
					>
						<dt>{row.label}</dt>
						<dd className="flex flex-wrap items-center gap-2 break-all font-mono">
							<span className="text-(--muted)">
								<span className="sr-only">Antes </span>
								{row.from}
							</span>
							<span aria-hidden="true">→</span>
							<strong className="text-(--accent)">
								<span className="sr-only">Depois </span>
								{row.to}
							</strong>
						</dd>
					</div>
				))}
			</dl>
			{rows.length > 1 && item.linkedAttackCount > 0 && (
				<p className="text-sm text-(--muted)">
					O ataque vinculado será atualizado ao confirmar.
				</p>
			)}
		</div>
	);
}
