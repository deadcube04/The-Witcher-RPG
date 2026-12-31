import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { NotificationAction } from "@/shared/lib/notification-messages";
import { RpgButton } from "@/components/primitives/RpgControls";
import { RpgModal } from "@/components/overlay/RpgModal";
import { inventoryApi } from "@/shared/api/domains";
import { keys, queries, useDomainMutation } from "@/shared/api/queries";
import type { EquipmentOption } from "@/shared/contracts/supplement-modification";
import type { CharacterInventoryItem } from "@/shared/contracts/ordem-inventory";
import { EquipmentPreview } from "@/features/characters/ordem/content/EquipmentPreview";

type Dialog =
	| { step: "choose" }
	| { step: "confirm"; id: string; selected: boolean }
	| null;

function OptionList({
	options,
	onChoose,
}: {
	options: EquipmentOption[];
	onChoose: (option: EquipmentOption) => void;
}) {
	if (!options.length)
		return (
			<p>Nenhuma outra modificação ou maldição disponível para este item.</p>
		);
	return (
		<div className="space-y-6">
			{[false, true].map((curse) => {
				const group = options.filter((o) => o.curse === curse);
				if (!group.length) return null;
				return (
					<section key={String(curse)} className="space-y-3">
						<h4 className="font-serif text-xl">
							{curse ? "Maldições" : "Modificações"}
						</h4>
						{group.map((o) => (
							<article
								key={o.id}
								className="border border-(--edge) bg-(--panel) bg-[url('/textures/archive-grain.svg')] bg-blend-overlay p-4"
							>
								<h5 className="font-semibold">{o.name}</h5>
								<p className="mt-1 text-xs text-(--accent)">
									{o.element && `${o.element} · `}Categoria +
									{o.categoryIncrease}
									{o.sourcePage > 0 && ` · p. ${o.sourcePage}`}
								</p>
								<p className="my-3 whitespace-pre-line text-sm leading-6 text-(--muted)">
									{o.effectSummary}
								</p>
								<RpgButton secondary onClick={() => onChoose(o)}>
									Aplicar<span className="sr-only"> {o.name}</span>
								</RpgButton>
							</article>
						))}
					</section>
				);
			})}
		</div>
	);
}

export function ItemModifications({
	characterId,
	item,
	options,
	disabled,
}: {
	characterId: string;
	item: CharacterInventoryItem;
	options: EquipmentOption[];
	disabled: boolean;
}) {
	const entryId = item.entry.id;
	const [dialog, setDialog] = useState<Dialog>(null);
	const option =
		dialog?.step === "confirm"
			? options.find(
					(o) => o.id === dialog.id && o.selected === dialog.selected,
				)
			: undefined;
	const needsAttack =
		!!option &&
		option.before.bonus !== option.after.bonus &&
		item.linkedAttackCount > 0;
	const attacks = useQuery({
		...queries.attacks(characterId),
		enabled: needsAttack,
	});
	const attack = attacks.data?.find(
		(a) => a.sourceInventory?.entryId === entryId,
	);
	const mutation = useDomainMutation(
		(value: { id: string; selected: boolean }) =>
			inventoryApi.setModification(
				characterId,
				entryId,
				value.id,
				value.selected,
			),
		[keys.inventory(characterId), keys.attacks(characterId)],
		NotificationAction.ModificationAdd,
	);
	function choose(o: EquipmentOption) {
		mutation.reset();
		setDialog({ step: "confirm", id: o.id, selected: o.selected });
	}
	function close() {
		setDialog(null);
		mutation.reset();
	}
	const pending = disabled || mutation.isPending;
	const applied = options.filter((o) => o.selected);
	const available = options.filter((o) => o.applicable && !o.selected);
	if (!options.length) return null;
	return (
		<section
			aria-label="Modificações e maldições"
			className="space-y-2 border-t border-(--edge)/70 pt-3"
		>
			<h3 className="font-serif text-xl font-semibold">
				Modificações e maldições
			</h3>
			{applied.map((o) => (
				<details
					key={o.id}
					className="border border-(--edge)/70 bg-(--panel) px-3 text-sm"
				>
					<summary className="cursor-pointer py-2 focus-visible:outline-2 focus-visible:outline-(--accent)">
						{o.name}{" "}
						<span className="text-xs text-(--muted)">
							· {o.curse ? "Maldição" : "Modificação"}
							{o.element && ` de ${o.element}`}
						</span>
					</summary>
					<div className="space-y-3 pb-3">
						<p className="whitespace-pre-line leading-6">{o.effectSummary}</p>
						<RpgButton danger disabled={pending} onClick={() => choose(o)}>
							Remover<span className="sr-only"> {o.name}</span>
						</RpgButton>
					</div>
				</details>
			))}
			{applied.length === 0 ? (
				<p className="text-xs text-(--muted)">Nenhuma aplicada.</p>
			) : null}
			<RpgButton
				secondary
				disabled={pending}
				onClick={() => setDialog({ step: "choose" })}
			>
				Modificar
			</RpgButton>
			<RpgModal
				open={dialog?.step === "choose"}
				title={`Modificar · ${item.definition.name}`}
				onClose={close}
			>
				<OptionList options={available} onChoose={choose} />
			</RpgModal>
			<RpgModal
				open={dialog?.step === "confirm"}
				title={`${option?.selected ? "Remover" : "Aplicar"} ${option?.curse ? "maldição" : "modificação"} · ${item.definition.name}`}
				pending={mutation.isPending}
				onClose={close}
				width={560}
			>
				{!option ? (
					<p role="status">
						{mutation.isPending
							? "Salvando…"
							: "Esta opção não está mais disponível."}
					</p>
				) : needsAttack && attacks.isPending ? (
					<p role="status">Consultando ataque…</p>
				) : needsAttack && attacks.isError ? (
					<div role="alert">
						{attacks.error.message}{" "}
						<RpgButton secondary onClick={() => void attacks.refetch()}>
							Tentar novamente
						</RpgButton>
					</div>
				) : (
					<EquipmentPreview item={item} option={option} attack={attack} />
				)}
				{mutation.error && (
					<p role="alert" className="mt-3 text-sm text-(--danger)">
						{mutation.error.message}
					</p>
				)}
				<div className="mt-5 flex flex-wrap justify-end gap-3">
					<RpgButton secondary disabled={mutation.isPending} onClick={close}>
						Cancelar
					</RpgButton>
					<RpgButton
						loading={mutation.isPending}
						disabled={!option || pending || (needsAttack && !attacks.isSuccess)}
						onClick={() => {
							if (option)
								mutation.mutate(
									{ id: option.id, selected: !option.selected },
									{ onSuccess: close },
								);
						}}
					>
						Confirmar
					</RpgButton>
				</div>
			</RpgModal>
		</section>
	);
}
