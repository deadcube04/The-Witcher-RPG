import { RpgEmptyState } from "@/components/feedback/RemoteState";
import { RpgModal } from "@/components/overlay/RpgModal";
import { RpgSearchInput } from "@/components/primitives/RpgSearchInput";
import { PowerCard } from "@/features/characters/ordem/content/PowerCard";
import { requiresGuidedPowerChoice } from "@/features/characters/ordem/content/guided-power-choice";
import type { SupplementPower } from "@/shared/contracts/supplement-power";

export function PowerPickerModal({
	open,
	query,
	onQueryChange,
	powers,
	currentProgression,
	currentNEX,
	guidedBasePowers = false,
	pending,
	error,
	onAdd,
	onClose,
}: {
	open: boolean;
	query: string;
	onQueryChange: (value: string) => void;
	powers: SupplementPower[];
	currentProgression: number;
	currentNEX: number;
	guidedBasePowers?: boolean;
	pending: boolean;
	error: Error | null;
	onAdd: (power: SupplementPower) => void;
	onClose: () => void;
}) {
	return (
		<RpgModal
			open={open}
			title="Adicionar poder"
			onClose={onClose}
			pending={pending}
			focusFirstField
		>
			<div className="space-y-5">
				<RpgSearchInput
					label="Buscar no catálogo"
					value={query}
					onChange={onQueryChange}
					disabled={pending}
				/>
				{error && (
					<p role="alert" className="border-l-2 border-(--danger) pl-3 text-sm">
						{error.message}
					</p>
				)}
				{powers.length === 0 ? (
					<RpgEmptyState title="Nenhum poder encontrado">
						<p>
							{query.trim()
								? "Tente outra busca."
								: "Nenhum poder disponível para adicionar às opções atuais da ficha."}
						</p>
					</RpgEmptyState>
				) : (
					<div className="grid gap-3">
						{powers.map((power) => (
							<PowerCard
								key={power.id}
								power={power}
								currentProgression={
									power.nexBased ? currentNEX : currentProgression
								}
								pending={pending}
								guidedChoiceRequired={requiresGuidedPowerChoice(guidedBasePowers, power)}
								onChoose={() => onAdd(power)}
							/>
						))}
					</div>
				)}
			</div>
		</RpgModal>
	);
}
