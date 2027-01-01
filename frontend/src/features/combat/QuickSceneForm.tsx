import { NexusAttackIcon } from "@/components/primitives/NexusFieldIcon";
import {
	PiArrowDownBold,
	PiArrowUpBold,
	PiSortDescending,
	PiTrash,
	PiUsersThree,
} from "react-icons/pi";
import { InitiativeOrder } from "@/features/combat/InitiativeOrder";
import { useForm } from "@tanstack/react-form";
import type { Entry, Start } from "@/shared/contracts/combat";
import {
	RpgButton,
	RpgInput,
	RpgNumber,
} from "@/components/primitives/RpgControls";
import { ParticipantPicker } from "@/features/combat/ParticipantPicker";
type Row = Entry & { key: string; npc?: boolean };
const defaults: { name: string; rows: Row[] } = {
	name: "Cena rápida",
	rows: [],
};
type Props = {
	campaignId: string;
	used?: string[];
	busy: boolean;
	submit: (input: Start, done: () => void) => void;
};
export function QuickSceneForm({ campaignId, used, busy, submit }: Props) {
	const form = useForm({
		defaultValues: defaults,
		onSubmit: ({ value }) =>
			submit(
				{
					name: value.name,
					participants: value.rows.map(
						({ kind, name, referenceId, initiative, health }) => ({
							kind,
							name,
							referenceId,
							initiative,
							health,
						}),
					),
				},
				() => form.reset(),
			),
	});
	return (
		<form.Subscribe selector={(state) => state.values}>
			{({ name, rows }) => {
				const set = (next: Row[]) => form.setFieldValue("rows", next);
				const move = (index: number, to: number) => {
					const next = rows.slice();
					next.splice(to, 0, ...next.splice(index, 1));
					set(next);
				};
				const invalid =
					!name.trim() ||
					rows.some(
						(r) =>
							!r.name.trim() ||
							(r.kind !== "agent" && (!r.health || r.health < 1)),
					);
				const icon =
					"grid size-11 place-items-center border border-transparent text-lg text-(--muted) hover:bg-(--surface-raised) hover:text-(--accent) disabled:opacity-35";
				return (
					<div className="@container w-full [&_button:enabled]:cursor-pointer [&_button:disabled]:cursor-not-allowed [&_button:focus-visible]:outline-2">
						<div className="grid items-start gap-4 @min-[45rem]:grid-cols-[minmax(17rem,0.9fr)_minmax(0,1.35fr)] @min-[64rem]:gap-7">
							<ParticipantPicker
								campaignId={campaignId}
								single={!!used}
								used={[...(used ?? []), ...rows.map((r) => r.referenceId)]}
								add={(entries) =>
									set([
										...(used ? [] : rows),
										...entries.map((entry) => ({
											...entry,
											key: crypto.randomUUID(),
										})),
									])
								}
							/>
							<section className="@container min-w-0 border-t-2 border-b border-(--edge) bg-(--surface)/85 bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] bg-size-[100%_100%] bg-blend-soft-light">
								{!used && (
									<div className="border-b border-(--edge) bg-(--canvas)/65 px-5 py-4">
										<div className="max-w-md text-(--ink)">
											<RpgInput
												label="Nome do combate"
												value={name}
												onChange={(v) => form.setFieldValue("name", v)}
											/>
										</div>
									</div>
								)}
								<div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--edge) px-5 py-3">
									<h2 className="font-serif text-[1.7rem] font-semibold">
										{used ? "Reforço" : "Iniciativa"}{" "}
										<span
											className="ml-2 border border-(--edge) px-2 py-1 font-mono text-xs font-normal text-(--muted)"
											role="status"
										>
											{rows.length}
										</span>
									</h2>
									{!used && rows.length > 1 && (
										<button
											type="button"
											className="inline-flex min-h-11 items-center gap-2 border-b border-(--edge) px-2 text-sm font-semibold text-(--accent) hover:bg-(--surface-raised)"
											disabled={busy}
											onClick={() =>
												set(
													[...rows].sort((a, b) => b.initiative - a.initiative),
												)
											}
										>
											<PiSortDescending size={20} />
											Ordenar por iniciativa
										</button>
									)}
								</div>
								{!rows.length ? (
									<div className="mx-5 my-5 grid min-h-52 content-center justify-items-center gap-2 border border-dashed border-(--edge) bg-(--canvas)/50 px-6 py-8 text-center text-(--muted)">
										<PiUsersThree
											size={44}
											className="text-(--accent)"
											aria-hidden
										/>
										<strong className="font-serif text-xl text-(--ink)">
											{used
												? "Quem vai entrar na rodada?"
												: "Quem participa do combate?"}
										</strong>
										<p className="max-w-80 text-sm leading-6">
											Escolha um agente, uma ameaça ou um NPC em Participantes.
										</p>
									</div>
								) : (
									<>
										<InitiativeOrder
											rows={rows}
											getId={(r) => r.key}
											getName={(r) => r.name}
											onOrder={set}
											disabled={busy}
											className="mx-3 max-h-[55dvh]"
										>
											{(row, i) => {
												const update = (patch: Partial<Entry>) =>
													set(
														rows.map((r) =>
															r.key === row.key ? { ...r, ...patch } : r,
														),
													);
												return (
													<div className="grid min-w-0 grid-cols-2 items-end gap-3 border-b border-(--edge)/55 p-2 @min-[32rem]:grid-cols-[minmax(0,1fr)_6rem_6rem]">
														<div className="col-span-full @min-[32rem]:col-span-1">
															<RpgInput
																label={
																	String(i + 1) +
																	" · " +
																	{
																		agent: "Agente",
																		npc: "NPC",
																		threat: "Ameaça",
																	}[row.npc ? "npc" : row.kind]
																}
																value={row.name}
																onChange={(name) => update({ name })}
															/>
														</div>
														<RpgNumber
															label="Iniciativa"
															value={row.initiative}
															onChange={(initiative) => update({ initiative })}
														/>
														{row.kind !== "agent" ? (
															<RpgNumber
																label={
																	row.health === null ? "Informe PV" : "PV"
																}
																value={row.health ?? 0}
																min={1}
																onChange={(health) => update({ health })}
															/>
														) : (
															<span className="pb-3 text-sm text-(--muted)">
																PV da ficha
															</span>
														)}
														<div className="col-span-full flex items-center justify-end">
															{!used && rows.length > 1 && (
																<>
																	<button
																		className={icon}
																		type="button"
																		title="Subir"
																		aria-label={"Subir " + row.name}
																		disabled={busy || !i}
																		onClick={() => move(i, i - 1)}
																	>
																		<PiArrowUpBold />
																	</button>
																	<button
																		className={icon}
																		type="button"
																		title="Descer"
																		aria-label={"Descer " + row.name}
																		disabled={busy || i === rows.length - 1}
																		onClick={() => move(i, i + 1)}
																	>
																		<PiArrowDownBold />
																	</button>
																</>
															)}
															<button
																type="button"
																className={icon + " hover:text-(--danger)"}
																aria-label={"Remover " + row.name}
																title="Remover"
																disabled={busy}
																onClick={() =>
																	set(rows.filter((r) => r.key !== row.key))
																}
															>
																<PiTrash />
															</button>
														</div>
													</div>
												);
											}}
										</InitiativeOrder>
									</>
								)}
								<div className="flex flex-wrap items-center justify-end gap-3 border-t-2 border-(--edge) bg-(--canvas)/45 p-4">
									{rows.length > 1 && (
										<p className="mr-auto text-sm text-(--muted)">
											Arraste pela alça para reordenar.
										</p>
									)}
									<RpgButton
										disabled={busy || !rows.length || invalid}
										onClick={() => void form.handleSubmit()}
									>
										<NexusAttackIcon />
										{used ? "Incluir reforço" : "Iniciar combate"}
									</RpgButton>
								</div>
							</section>
						</div>
					</div>
				);
			}}
		</form.Subscribe>
	);
}
