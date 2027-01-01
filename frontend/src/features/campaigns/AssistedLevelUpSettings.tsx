import {
	RpgCheckbox,
	RpgSelect,
	RpgNumber,
} from "@/components/primitives/RpgControls";
import type { AssistedLevelUp } from "@/shared/contracts/campaign";
import {
	type assistedMode,
	normalizeAssistedSettings,
} from "@/features/campaigns/assisted-level-up-config";
import { campaignPanel } from "@/features/campaigns/campaign-visuals";

export function AssistedLevelUpSettings({
	value,
	mode,
	onChange,
}: {
	value: AssistedLevelUp | null | undefined;
	mode: ReturnType<typeof assistedMode>;
	onChange: (value: AssistedLevelUp | null) => void;
}) {
	const config = normalizeAssistedSettings(value, mode);
	const nexValues = Array.from({ length: 20 }, (_, i) =>
		i === 19 ? 99 : (i + 1) * 5,
	);
	return (
		<section className={"space-y-3 " + campaignPanel}>
			<h3 className="border-b border-(--edge) pb-2 font-serif text-2xl font-semibold">
				Progressão da campanha
			</h3>
			<RpgCheckbox
				label="Level-up assistido"
				checked={!!config}
				disabled={mode === "patent"}
				onChange={() =>
					onChange(
						config
							? null
							: {
									initialNex: 5,
									initialLevel: mode === "level-nex" ? 1 : null,
								},
					)
				}
			/>
			<p className="text-sm text-(--muted)">
				O mestre autoriza cada evolução. Novos agentes usam a progressão
				inicial; fichas existentes mantêm seus valores. Disponível para fichas
				de agentes com a progressão correspondente.
			</p>
			{mode === "patent" && (
				<p className="text-sm text-(--muted)">
					Disponível para NEX tradicional e nível separado do NEX, não para
					evolução por patentes.
				</p>
			)}
			{config && (
				<div className="grid gap-3 sm:grid-cols-2">
					{mode === "level-nex" && (
						<RpgNumber
							label="Nível inicial"
							value={config.initialLevel ?? 1}
							min={1}
							max={20}
							onChange={(initialLevel) => onChange({ ...config, initialLevel })}
						/>
					)}
					<RpgSelect
						label="NEX inicial"
						value={String(config.initialNex)}
						options={(mode === "level-nex" ? [0, ...nexValues] : nexValues).map(
							(n) => ({ value: String(n), label: String(n) + "%" }),
						)}
						onChange={(value) =>
							onChange({ ...config, initialNex: Number(value) })
						}
					/>
				</div>
			)}
		</section>
	);
}
