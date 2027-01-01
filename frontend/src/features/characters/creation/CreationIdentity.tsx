import { RpgSelect } from "@/components/primitives/RpgControls";
import { OrdemIdentity } from "@/features/characters/ordem/OrdemIdentity";
import { PhotoField } from "@/features/media/PhotoField";
import { RpgInput } from "@/components/primitives/RpgControls";
import { narrative, type Decision } from "@/features/characters/creation/model";
import type { CharacterInput } from "@/shared/contracts/character-sheet";
import type { RpgSystem } from "@/shared/contracts/rpg-system";
import type { Campaign } from "@/shared/contracts/campaign";

export function CreationIdentity({
	input,
	systems,
	campaign,
	locked,
	update,
	busy,
	decision,
}: {
	input: CharacterInput;
	systems: RpgSystem[];
	campaigns: Campaign[];
	campaign?: Campaign;
	locked: boolean;
	update: (input: CharacterInput) => void;
	busy: (busy: boolean) => void;
	decision?: Decision;
}) {
	const data = input.systemData;
	if (data.kind !== "ordem-paranormal") return null;
	const common = {
		value: data,
		campaign,
		supplementId: input.supplementId,
		supplementIds: input.supplementIds,
		supplementRuleIds: input.supplementRuleIds,
		onChange: (systemData: typeof data) => update({ ...input, systemData }),
	};
	return (
		<div className="@container space-y-5">
			<div className="flex items-center gap-3 border-b border-(--edge) pb-4 @min-[28rem]:gap-5">
				<PhotoField
					compact
					purpose="character"
					value={input.imageUrl}
					onChange={(imageUrl) => update({ ...input, imageUrl })}
					onBusyChange={busy}
				/>
				<div id="creation-name" className="min-w-0 grow">
					<RpgInput
						label="Nome do personagem"
						value={input.name}
						onChange={(name) => update({ ...input, name })}
						error={
							new TextEncoder().encode(input.name.trim()).length > 160
								? "Encurte o nome para caber na ficha."
								: undefined
						}
					/>
				</div>
			</div>
			{locked && campaign ? (
				<p className="border-y border-(--edge) py-3 text-sm">
					Campanha · <strong>{campaign.name}</strong>
				</p>
			) : (
				<RpgSelect
					label="Sistema da ficha avulsa"
					value={input.systemId}
					disabled={locked}
					options={systems.map((system) => ({
						value: system.id,
						label: system.name,
					}))}
					onChange={(systemId) =>
						update({
							...input,
							systemId,
							campaignId: null,
							supplementId: null,
							supplementIds: [],
							supplementRuleIds: [],
						})
					}
				/>
			)}
			<div id="creation-progression" tabIndex={-1}>
				{campaign && <OrdemIdentity {...common} section="rules" />}
				<OrdemIdentity {...common} section="progression" />
			</div>
			<div className="divide-y divide-(--edge) border-y border-(--edge) bg-(--canvas)/30 px-3">
				{!campaign && (
					<details
						open={decision === "rules"}
						id="creation-rules"
						className="open:pb-4"
					>
						<summary className="min-h-12 cursor-pointer py-3 font-semibold">
							Suplementos e regras opcionais
						</summary>
						<OrdemIdentity
							{...common}
							section="rules"
							onSupplementsChange={(supplementIds, supplementRuleIds) =>
								update({
									...input,
									supplementId: supplementIds[0] ?? null,
									supplementIds,
									supplementRuleIds,
								})
							}
							onSupplementRulesChange={(supplementRuleIds) =>
								update({ ...input, supplementRuleIds })
							}
						/>
					</details>
				)}
				<details
					open={decision === "story"}
					id="creation-story"
					className="open:pb-4"
				>
					<summary className="min-h-12 cursor-pointer py-3 font-semibold">
						História e personalidade
					</summary>
					<div className="space-y-4">
						{narrative.map(([key, label]) => (
							<RpgInput
								key={key}
								multiline
								label={label}
								value={input[key]}
								error={
									input[key].length > 10000
										? "Use até 10.000 caracteres."
										: undefined
								}
								onChange={(text) => update({ ...input, [key]: text })}
							/>
						))}
					</div>
				</details>
			</div>
		</div>
	);
}
