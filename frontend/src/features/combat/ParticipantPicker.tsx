import { roster, can } from "@/shared/api/access";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
	PiPlusBold,
	PiCaretLeftBold,
	PiCaretRightBold,
	PiCheckBold,
	PiUsers,
} from "react-icons/pi";
import { keys } from "@/shared/api/queries";
import { bestiaryApi } from "@/shared/api/domains";
import {
	RpgButton,
	RpgInput,
	RpgNumber,
} from "@/components/primitives/RpgControls";
import { threatQuery } from "@/features/combat/queries";
import {
	primaryElementKey,
	elementVisuals,
} from "@/features/bestiary/element-visuals";
import { archiveArt } from "@/shared/lib/system-art";
import type { Entry } from "@/shared/contracts/combat";

type Props = {
	campaignId: string;
	used: string[];
	single?: boolean;
	add: (entries: (Entry & { npc?: boolean })[]) => void;
};
const choice =
	"flex min-h-14 w-full items-center gap-3 border-b border-(--edge)/55 px-2 py-2 text-left text-sm hover:bg-(--surface-raised) aria-pressed:bg-(--accent)/14 aria-pressed:text-(--accent) disabled:opacity-60";
const pager =
	"grid size-11 place-items-center border border-transparent text-(--accent) hover:bg-(--surface-raised) disabled:opacity-40";
function ThreatPicker({
	add,
	single,
	campaignId,
}: Pick<Props, "add" | "single" | "campaignId">) {
	const [q, search] = useState(""),
		[page, go] = useState(1),
		[selected, choose] = useState(""),
		[quantity, count] = useState(1);
	const list = useQuery({
		queryKey: keys.bestiaryList({ q, page, campaignId, mode: "combat" }),
		queryFn: ({ signal }) => bestiaryApi.list({ q, campaignId }, page, signal),
	});
	const detail = useQuery(threatQuery(selected));
	const v = detail.data?.creature;
	const selectedRow = list.data?.items.find((t) => t.id === selected);
	const changePage = (n: number) => {
		go(n);
		choose("");
	};
	return (
		<div className="space-y-3">
			<RpgInput
				label="Buscar no Bestiário"
				value={q}
				onChange={(s) => {
					search(s);
					changePage(1);
				}}
			/>
			{list.isPending ? (
				<p role="status">Carregando ameaças…</p>
			) : list.isError ? (
				<RpgButton secondary onClick={() => void list.refetch()}>
					Recarregar Bestiário
				</RpgButton>
			) : !list.data.items.length ? (
				<p className="text-sm text-(--muted)">
					{q
						? "Nenhuma ameaça com esse nome."
						: "Bestiário vazio. Você pode incluir um NPC."}
				</p>
			) : (
				<>
					<div
						key={page + "-" + q}
						className="max-h-72 overflow-y-auto overscroll-contain"
					>
						{list.data.items.map((t) => {
							const key = primaryElementKey(t.elements);
							return (
								<button
									type="button"
									key={t.id}
									aria-pressed={selected === t.id}
									className={choice}
									onClick={() => choose(t.id)}
								>
									<img
										src={key ? elementVisuals[key].art : archiveArt.ordem}
										alt=""
										className="size-11 shrink-0 border border-(--edge) object-cover"
									/>
									<span className="min-w-0 flex-1 wrap-anywhere">
										<strong className="font-serif text-lg">{t.name}</strong>
										{t.sourceName && (
											<span className="block text-xs text-(--muted)">
												{t.sourceName}
											</span>
										)}
										<span className="block text-xs text-(--muted)">
											{t.elements.map((e) => e.name).join(" · ") ||
												t.beingType ||
												"Ameaça"}
										</span>
									</span>
									{t.challengeValue != null && (
										<span className="font-mono text-xs">
											VD {t.challengeValue}
										</span>
									)}
									{selected === t.id && <PiCheckBold />}
								</button>
							);
						})}
					</div>
					<div className="flex items-center justify-between border-t border-(--edge)/60 text-sm text-(--muted)">
						<button
							type="button"
							className={pager}
							aria-label="Página anterior"
							disabled={page === 1}
							onClick={() => changePage(page - 1)}
						>
							<PiCaretLeftBold />
						</button>
						Página {page} · {list.data.total} ameaças
						<button
							type="button"
							className={pager}
							aria-label="Mais ameaças"
							disabled={!list.data.nextPage}
							onClick={() => changePage(page + 1)}
						>
							<PiCaretRightBold />
						</button>
					</div>
					{selectedRow && (
						<div className="flex flex-wrap items-end gap-3 border-t border-(--edge)/60 pt-3">
							<p className="min-w-32 flex-1 text-sm">
								<strong className="block">{selectedRow.name}</strong>
								{detail.isPending
									? "Consultando PV…"
									: v?.stats.hitPoints != null
										? v.stats.hitPoints + " PV"
										: "PV não informados"}
							</p>
							{detail.isError && (
								<RpgButton secondary onClick={() => void detail.refetch()}>
									Consultar PV
								</RpgButton>
							)}
							{!single && (
								<div className="w-24">
									<RpgNumber
										label="Quantidade"
										value={quantity}
										min={1}
										max={100}
										onChange={count}
									/>
								</div>
							)}
							<RpgButton
								secondary
								disabled={detail.isPending || quantity < 1 || quantity > 100}
								onClick={() => {
									add(
										Array.from({ length: quantity }, (_, i) => ({
											kind: "threat",
											referenceId: selected,
											name:
												selectedRow.name + (quantity > 1 ? " " + (i + 1) : ""),
											health: v?.stats.hitPoints ?? null,
											initiative: 0,
										})),
									);
									count(1);
								}}
							>
								<PiPlusBold />
								Adicionar ameaça
							</RpgButton>
						</div>
					)}
				</>
			)}
		</div>
	);
}
function NPCPicker({ add }: Pick<Props, "add">) {
	const [name, rename] = useState(""),
		[hp, change] = useState(1);
	return (
		<div className="space-y-4">
			<RpgInput label="Nome do NPC" value={name} onChange={rename} />
			<RpgNumber label="PV iniciais" value={hp} min={1} onChange={change} />
			<RpgButton
				secondary
				disabled={!name.trim() || hp < 1}
				onClick={() => {
					add([
						{
							kind: "npc",
							name: name.trim(),
							referenceId: "",
							initiative: 0,
							health: hp,
						},
					]);
					rename("");
					change(1);
				}}
			>
				<PiPlusBold />
				Adicionar NPC
			</RpgButton>
		</div>
	);
}
export function ParticipantPicker({ campaignId, used, add, single }: Props) {
	const sheets = useQuery(roster(campaignId));
	const agents = sheets.data?.filter((s) => !s.npc);
	const [tab, choose] = useState<string>();
	const active =
		tab ?? (agents?.length || !can("bestiary") ? "Agentes" : "Ameaças");
	const choices = active === "NPC" ? sheets.data?.filter((s) => s.npc) : agents;
	return (
		<section className="min-w-0 space-y-4 border-t-2 border-b border-(--edge) bg-(--surface)/85 bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] bg-size-[100%_100%] bg-blend-soft-light p-4 @min-[48rem]:p-5">
			<h2 className="flex items-center gap-2 border-b border-(--edge) pb-3 font-serif text-[1.7rem] font-semibold">
				<PiUsers className="text-(--accent)" aria-hidden />
				Participantes
			</h2>
			<div className="grid auto-cols-fr grid-flow-col border-y border-(--edge) bg-(--canvas)/70">
				{["Agentes", "Ameaças", "NPC"]
					.filter((t) => t !== "Ameaças" || can("bestiary"))
					.map((t) => (
						<button
							key={t}
							type="button"
							className="min-h-11 border-b-2 border-transparent px-1 text-sm font-semibold text-(--muted) hover:text-(--ink) aria-pressed:border-(--accent) aria-pressed:bg-(--accent)/12 aria-pressed:text-(--ink)"
							aria-pressed={active === t}
							onClick={() => choose(t)}
						>
							{t}
						</button>
					))}
			</div>
			{active === "NPC" && (
				<div className="space-y-3">
					<h3 className="font-semibold">NPC rápido</h3>
					<NPCPicker add={add} />
					<h3 className="border-t border-(--edge) pt-4 font-semibold">
						NPCs da campanha
					</h3>
				</div>
			)}
			{active !== "Ameaças" ? (
				sheets.isPending ? (
					<p role="status">Carregando fichas…</p>
				) : sheets.isError ? (
					<RpgButton secondary onClick={() => void sheets.refetch()}>
						Recarregar fichas
					</RpgButton>
				) : !choices?.length ? (
					<p className="text-sm text-(--muted)">
						{active === "NPC"
							? "Nenhum NPC com ficha nesta campanha."
							: "Vincule uma ficha à campanha ou adicione uma ameaça ou NPC."}
					</p>
				) : (
					<div className="max-h-[50dvh] overflow-y-auto">
						{choices.map((c) => {
							const included = used.includes(c.id);
							return (
								<button
									key={c.id}
									type="button"
									className={choice}
									disabled={included}
									onClick={() =>
										add([
											{
												kind: "agent",
												npc: c.npc,
												referenceId: c.id,
												name: c.name,
												initiative: 0,
												health: null,
											},
										])
									}
								>
									<span className="min-w-0 flex-1 font-serif text-lg font-semibold wrap-anywhere">
										{c.name}
									</span>
									<span className="text-sm text-(--muted)">
										{c.npc ? "NPC" : c.owner}
									</span>
									{included ? (
										<PiCheckBold aria-label="Incluído" />
									) : (
										<PiPlusBold
											className="text-(--accent)"
											aria-label="Adicionar"
										/>
									)}
								</button>
							);
						})}
					</div>
				)
			) : (
				<ThreatPicker single={single} add={add} campaignId={campaignId} />
			)}
		</section>
	);
}
