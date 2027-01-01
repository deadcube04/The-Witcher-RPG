import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { RpgButton } from "@/components/primitives/RpgControls";
import { characterApi } from "@/shared/api/domains";
import { keys } from "@/shared/api/queries";
import type { SupplementPower } from "@/shared/contracts/supplement-power";

export function RepeatablePowerChoices({
	characterId,
	powers,
}: {
	characterId: string;
	powers: SupplementPower[];
}) {
	const queryClient = useQueryClient();
	const [confirmDependencies, setConfirmDependencies] = useState(false);
	const [query, setQuery] = useState("");
	const save = useMutation({
		mutationFn: ({
			powerId,
			targetId,
			rank,
		}: {
			powerId: string;
			targetId: string;
			rank: number;
		}) =>
			characterApi.setPowerChoice(
				characterId,
				powerId,
				targetId,
				rank,
				confirmDependencies,
			),
		onSuccess: async () => {
			await queryClient.invalidateQueries({
				queryKey: keys.powers(characterId),
			});
		},
	});
	return (
		<details className="group my-2 shrink-0 border border-(--edge) bg-(--surface)">
			<summary className="cursor-pointer px-3 py-2 font-serif text-lg font-semibold">
				Poderes de escolha repetível
			</summary>
			<div className="max-h-[40vh] space-y-3 overflow-y-auto border-t border-(--edge) p-3">
				<label className="block text-sm">
					Buscar habilidade ou ritual
					<input
						className="mt-1 min-h-10 w-full border border-(--edge) bg-(--canvas) p-2"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
					/>
				</label>
				{save.error && (
					<p role="alert" className="text-sm">
						{save.error.message}
					</p>
				)}
				{powers.map((power) => {
					const targets = power.choiceTargets ?? [];
					const mastery = power.choiceKind === "ritual-mastery";
					const total = targets.reduce((sum, t) => sum + t.rank, 0);
					return (
						<section
							key={power.id}
							className="space-y-2 border-b border-(--edge) pb-3"
						>
							<h3 className="font-serif text-xl font-semibold">
								{power.name}
								{mastery && <span className="ml-2 text-sm">{total}/3</span>}
							</h3>
							<p className="text-sm leading-6">{power.effectText}</p>
							{mastery && (
								<label className="flex items-start gap-2 text-sm">
									<input
										type="checkbox"
										checked={confirmDependencies}
										onChange={(e) => setConfirmDependencies(e.target.checked)}
									/>{" "}
									Confirmei com o mestre os pré-requisitos e as habilidades
									anteriores exigidas.
								</label>
							)}
							{!targets.length && (
								<p className="text-sm text-(--muted)">
									{mastery
										? "Ainda não há habilidade elegível. Requer Int 3, Ocultismo treinado, conjuração e NEX suficiente."
										: "Adicione um ritual conhecido com resistência ou habilidade que possua DT."}
								</p>
							)}
							{targets
								.filter(
									(t) =>
										t.rank > 0 ||
										t.name.toLowerCase().includes(query.toLowerCase()),
								)
								.map((target) => (
									<article
										key={target.id}
										className="space-y-1 border border-(--edge) bg-(--canvas) p-2"
									>
										<div className="flex flex-wrap items-start justify-between gap-2">
											<h4 className="font-semibold">{target.name}</h4>
											<span className="text-xs text-(--muted)">
												{mastery
													? target.rank
														? "Aprendida"
														: "Não escolhida"
													: target.rank === 2
														? "DT +5"
														: target.rank === 1
															? "DT +2"
															: "Sem bônus"}
											</span>
										</div>
										{!target.available && (
											<p className="text-xs text-(--muted)">
												Alvo não está mais elegível; remova o registro.
											</p>
										)}
										<details>
											<summary className="cursor-pointer text-sm">
												Efeito da habilidade
											</summary>
											<p className="mt-1 whitespace-pre-wrap text-sm">
												{target.effectText}
											</p>
										</details>
										<div className="flex flex-wrap gap-2">
											{target.rank > 0 && (
												<RpgButton
													secondary
													disabled={save.isPending}
													onClick={() =>
														save.mutate({
															powerId: power.id,
															targetId: target.id,
															rank: target.available ? target.rank - 1 : 0,
														})
													}
												>
													{target.available ? "Remover escolha" : "Remover registro"}
												</RpgButton>
											)}
											{target.available && target.rank < target.maxRank && (
												<RpgButton
													disabled={
														save.isPending ||
														(mastery && (!confirmDependencies || total >= 3))
													}
													onClick={() =>
														save.mutate({
															powerId: power.id,
															targetId: target.id,
															rank: target.rank + 1,
														})
													}
												>
													{mastery ? "Aprender habilidade" : "Aprimorar DT"}
												</RpgButton>
											)}
										</div>
									</article>
								))}
						</section>
					);
				})}
			</div>
		</details>
	);
}
