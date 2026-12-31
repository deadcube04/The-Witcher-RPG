import { useState } from "react";
import { PiPlusThin, PiUserSwitchThin } from "react-icons/pi";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { RpgButton, RpgSelect } from "@/components/primitives/RpgControls";
import {
	RpgErrorState,
	RpgSkeleton,
	MutationFeedback,
} from "@/components/feedback/RemoteState";
import { RpgModal } from "@/components/overlay/RpgModal";
import { CharacterForm } from "@/features/characters/CharacterForm";
import { characterApi } from "@/shared/api/domains";
import { current } from "@/shared/api/access";
import { keys, queries, useDomainMutation } from "@/shared/api/queries";
import {
	createCharacterInput,
	createOrdemData,
} from "@/shared/contracts/defaults";
import type {
	CharacterInput,
	CharacterSheet,
} from "@/shared/contracts/character-sheet";
import type { Campaign } from "@/shared/contracts/campaign";
import type { RpgSystem } from "@/shared/contracts/rpg-system";
import { NotificationAction } from "@/shared/lib/notification-messages";

type Props = { campaign: Campaign; system: RpgSystem };
type Action =
	| { kind: "create"; input: CharacterInput }
	| { kind: "convert"; sheet: CharacterSheet };

function ConvertSheet({
	campaign,
	pending,
	onConvert,
}: {
	campaign: Campaign;
	pending: boolean;
	onConvert: (sheet: CharacterSheet) => void;
}) {
	const sheets = useQuery(queries.characters);
	const [selected, select] = useState("");
	if (sheets.isPending) return <RpgSkeleton />;
	if (sheets.isError)
		return (
			<RpgErrorState error={sheets.error} retry={() => void sheets.refetch()} />
		);
	const eligible = sheets.data.filter(
		(s) =>
			!s.npc &&
			s.ownerId === current()?.id &&
			s.systemId === campaign.systemId &&
			(!s.campaignId || s.campaignId === campaign.id),
	);
	if (!eligible.length)
		return (
			<p>
				Nenhuma ficha disponível. Você pode converter uma ficha sua deste
				sistema, avulsa ou vinculada a esta campanha.
			</p>
		);
	const sheet = eligible.find((s) => s.id === selected);
	return (
		<div className="space-y-5">
			<RpgSelect
				searchable
				label="Minha ficha"
				value={selected}
				onChange={select}
				disabled={pending}
				options={[
					{ value: "", label: "Escolha uma ficha" },
					...eligible.map((s) => ({
						value: s.id,
						label:
							s.name +
							" · " +
							(s.campaignId ? "Nesta campanha" : "Avulsa") +
							" · " +
							new Date(s.updatedAt).toLocaleString("pt-BR"),
					})),
				]}
			/>
			<p className="wrap-anywhere border-y border-(--edge) py-3 font-serif text-lg text-(--ink)">
				A ficha {sheet && <strong>{sheet.name} </strong>}sairá da sua lista
				pessoal e ficará disponível como NPC em <strong>{campaign.name}</strong>
				. Todos os dados serão mantidos na mesma ficha.
			</p>
			<RpgButton
				loading={pending}
				disabled={!sheet}
				onClick={() => {
					if (sheet) onConvert(sheet);
				}}
			>
				Confirmar conversão
			</RpgButton>
		</div>
	);
}

export function CampaignNPCs({ campaign, system }: Props) {
	const [mode, setMode] = useState<"create" | "convert" | null>(null);
	const navigate = useNavigate();
	const save = useDomainMutation(
		(action: Action) =>
			action.kind === "create"
				? characterApi.createNPC(campaign.id, action.input)
				: characterApi.convertNPC(
						campaign.id,
						action.sheet.id,
						action.sheet.revision,
					),
		[keys.campaigns, keys.characters],
		mode === "convert"
			? NotificationAction.CharacterSave
			: NotificationAction.CharacterCreate,
	);
	const close = () => {
		setMode(null);
		save.reset();
	};
	const submit = async (action: Action) => {
		const saved = await save.mutateAsync(action).catch(() => undefined);
		if (!saved) return;
		close();
		await navigate({
			to: "/campaigns/$campaignId/characters/$characterId",
			params: { campaignId: campaign.id, characterId: saved.id },
		});
	};
	return (
		<>
			<div className="flex flex-wrap gap-3">
				<RpgButton secondary onClick={() => setMode("create")}>
					<span className="inline-flex items-center gap-2">
						<PiPlusThin aria-hidden="true" className="size-5" />
						Criar NPC
					</span>
				</RpgButton>
				<RpgButton secondary onClick={() => setMode("convert")}>
					<span className="inline-flex items-center gap-2">
						<PiUserSwitchThin aria-hidden="true" className="size-5" />
						Converter ficha em NPC
					</span>
				</RpgButton>
			</div>
			<RpgModal
				open={mode !== null}
				title={mode === "create" ? "Criar NPC" : "Converter ficha em NPC"}
				width={mode === "create" ? 980 : 520}
				pending={save.isPending}
				onClose={close}
			>
				{mode === "create" ? (
					<>
						<p className="mb-5 text-sm text-(--muted)">
							Escolha a classe, a origem e os atributos livremente. Depois de
							criar o NPC, você poderá editar perícias, equipamentos e poderes
							na ficha.
						</p>
						<CharacterForm
							npc
							systemLocked
							initial={createCharacterInput(
								system.id,
								campaign.id,
								createOrdemData(),
							)}
							systems={[system]}
							campaigns={[campaign]}
							pending={save.isPending}
							error={save.error}
							onSave={(input) => submit({ kind: "create", input })}
						/>
					</>
				) : mode === "convert" ? (
					<>
						<ConvertSheet
							campaign={campaign}
							pending={save.isPending}
							onConvert={(sheet) => void submit({ kind: "convert", sheet })}
						/>
						<MutationFeedback error={save.error} success={false} />
					</>
				) : null}
			</RpgModal>
		</>
	);
}
