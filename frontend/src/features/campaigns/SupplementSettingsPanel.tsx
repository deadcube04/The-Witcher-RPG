import {
	campaignPanel,
	campaignSectionLabel,
} from "@/features/campaigns/campaign-visuals";
import { RpgCheckbox } from "@/components/primitives/RpgControls";
import type { SupplementSettings } from "@/shared/contracts/campaign";
import type { Supplement } from "@/shared/contracts/supplement";
import {
	selectableSupplementRules,
	toggleSupplementRule,
} from "@/shared/lib/supplement-rules";

const categoryLabels: Record<SupplementSettings["categories"][number], string> =
	{
		survivor: "Sobrevivente",
		trails: "Trilhas",
		powers: "Poderes",
		rituals: "Rituais",
		items: "Itens",
		modifications: "Modificações",
		threats: "Ameaças",
	};

type Props = {
	supplements: Supplement[];
	systemId: string;
	value: SupplementSettings[];
	onChange: (value: SupplementSettings[]) => void;
};

export function SupplementSettingsPanel({
	supplements,
	systemId,
	value,
	onChange,
}: Props) {
	const available = supplements.filter((entry) => entry.systemId === systemId);
	return (
		<section
			aria-labelledby="supplement-title"
			className="space-y-3 border-y border-(--edge) py-2"
		>
			<div className={`space-y-4 md:p-5 ${campaignPanel}`}>
				<div className="max-w-2xl space-y-2 border-b border-(--edge) pb-3">
					<p className={campaignSectionLabel}>Expansões da história</p>
					<h3
						id="supplement-title"
						className="font-serif text-3xl font-semibold tracking-tight"
					>
						Suplementos
					</h3>
					<p className="text-sm leading-6 text-(--muted)">
						Escolha quais recursos entram em jogo. As fichas desta campanha
						seguirão estas escolhas.
					</p>
				</div>
				{available.length === 0 ? (
					<p className="text-sm text-(--muted)">
						Nenhum suplemento disponível para este sistema.
					</p>
				) : (
					available.map((supplement) => {
						const selected = value.find((entry) => entry.id === supplement.id);
						const active = Boolean(selected);
						const change = (next: SupplementSettings) =>
							onChange(
								value.map((entry) => (entry.id === next.id ? next : entry)),
							);
						const optionalRules = selectableSupplementRules(supplement.rules);
						const toggleCategory = (
							category: SupplementSettings["categories"][number],
						) => {
							if (!selected) return;
							const enabled = selected.categories.includes(category);
							let categories = enabled
								? selected.categories.filter((entry) => entry !== category)
								: [...selected.categories, category];
							if (category === "survivor")
								categories = enabled
									? categories
									: Array.from(new Set([...categories, "trails" as const]));
							if (category === "trails" && enabled)
								categories = categories.filter((entry) => entry !== "survivor");
							change({ ...selected, categories });
						};
						const toggleRule = (id: string) => {
							if (!selected) return;
							change({
								...selected,
								ruleIds: toggleSupplementRule(
									supplement.rules,
									selected.ruleIds,
									id,
								),
							});
						};
						return (
							<div key={supplement.id} className="space-y-4">
								<div className="flex flex-wrap items-center justify-between gap-3 border border-(--edge) bg-(--canvas) px-4 py-3">
									<div>
										<h4 className="font-serif text-2xl">{supplement.name}</h4>
										<p className="mt-1 text-xs text-(--muted)">
											Conteúdo oficial de Ordem Paranormal
										</p>
									</div>
									<RpgCheckbox
										label="Ativar suplemento"
										checked={active}
										onChange={() =>
											onChange(
												active
													? value.filter((entry) => entry.id !== supplement.id)
													: [
															...value,
															{
																id: supplement.id,
																categories: [
																	...supplement.categories,
																] as SupplementSettings["categories"],
																ruleIds: [],
															},
														],
											)
										}
									/>
								</div>
								{selected && (
									<div className="grid gap-5 @min-[52rem]:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
										<div className="space-y-3">
											<h5 className={campaignSectionLabel}>
												Conteúdo permitido
											</h5>
											<p className="text-xs leading-5 text-(--muted)">
												Classes e origens seguem as seleções individuais acima.
											</p>
											<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
												{(
													Object.keys(
														categoryLabels,
													) as SupplementSettings["categories"]
												)
													.filter((category) =>
														supplement.categories.includes(category),
													)
													.map((category) => (
														<RpgCheckbox
															key={category}
															label={categoryLabels[category]}
															checked={selected.categories.includes(category)}
															onChange={() => toggleCategory(category)}
														/>
													))}
											</div>
										</div>
										<div className="space-y-3">
											<h5 className={campaignSectionLabel}>Regras opcionais</h5>
											<p className="text-xs leading-5 text-(--muted)">
												As regras escolhidas serão obrigatórias para todas as
												fichas da campanha. As regras filhas são incluídas
												automaticamente.
											</p>
											<div className="max-h-[32rem] space-y-2 overflow-y-auto pr-2">
												{optionalRules.length === 0 && (
													<p className="text-sm text-(--muted)">
														Nenhuma regra opcional disponível para ativação. As
														referências ficam na aba Suplemento da ficha.
													</p>
												)}
												{optionalRules.map((rule) => (
													<div
														key={rule.id}
														className="border border-(--edge)/70 bg-(--canvas) px-3 py-2"
													>
														<RpgCheckbox
															label={rule.name}
															checked={selected.ruleIds.includes(rule.id)}
															onChange={() => toggleRule(rule.id)}
														/>
														<details className="mt-2 text-xs leading-5 text-(--muted)">
															<summary className="cursor-pointer text-(--accent)">
																Ler regra · página {rule.sourcePage}
															</summary>
															<p className="mt-2 whitespace-pre-wrap">
																{rule.text}
															</p>
														</details>
													</div>
												))}
											</div>
										</div>
									</div>
								)}
							</div>
						);
					})
				)}
			</div>
		</section>
	);
}
