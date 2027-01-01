import { RpgButton, RpgInput } from "@/components/primitives/RpgControls";

export type EntryNotesBinding = {
	value: string;
	failed: boolean;
	onChange: (notes: string) => void;
	onBlur: () => void;
	onRetry: () => void;
};

export function EntryNotesInput({
	value,
	failed,
	pending,
	onChange,
	onBlur,
	onRetry,
}: EntryNotesBinding & { pending: boolean }) {
	return (
		<div className="space-y-2">
			<RpgInput
				label="Notas da ficha"
				value={value}
				onChange={onChange}
				onBlur={onBlur}
				multiline
				disabled={pending}
			/>
			{failed ? (
				<div className="flex flex-wrap items-center gap-2">
					<span role="status" className="text-sm text-(--danger)">
						Notas ainda não salvas.
					</span>
					<RpgButton secondary disabled={pending} onClick={onRetry}>
						Tentar salvar notas
					</RpgButton>
				</div>
			) : null}
		</div>
	);
}
