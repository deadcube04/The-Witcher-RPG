import { RpgModal } from "@/components/overlay/RpgModal";
import {
	PiArrowRightBold,
	PiClockCounterClockwise,
	PiFlagCheckered,
	PiCrosshair,
	PiListBullets,
	PiSword,
	PiCaretDownBold,
	PiArrowLeftBold,
} from "react-icons/pi";
import { useRef, useState, useEffect } from "react";
import { RpgButton } from "@/components/primitives/RpgControls";
import { TurnList } from "@/features/combat/TurnList";
import { ParticipantDetail } from "@/features/combat/ParticipantDetail";
import { QuickSceneForm } from "@/features/combat/QuickSceneForm";
import { Effects } from "@/features/combat/Effects";
import { ActionComposer } from "@/features/combat/ActionComposer";
import { CombatHistory, FinalRoster } from "@/features/combat/CombatHistory";
import type { Send } from "@/features/combat/useCombatCommand";
import type { Draft, Open } from "@/features/combat/draft";
import type { Scene } from "@/shared/contracts/combat";
type Props = { scene: Scene; busy: boolean; send: Send };
export function CombatBoard({ scene, busy, send }: Props) {
	const [modal, show] = useState<"reinforce" | "end" | null>(null);
	const [inspect, view] = useState(false);
	const history = useRef<HTMLDetailsElement>(null);
	const [selected, choose] = useState(scene.currentParticipantId);
	const [picked, setIds] = useState<string[]>([]);
	const [draft, setDraft] = useState<Draft | null>(null);
	const origin = useRef<HTMLElement | null>(null);
	const editor = useRef<HTMLDivElement | null>(null);
	const current = scene.participants.find(
		(p) => p.id === scene.currentParticipantId,
	);
	const p =
		scene.participants.find((p) => p.id === selected) ??
		current ??
		scene.participants[0];
	const [actor, setActor] = useState("");

	const attacking =
		draft && "action" in draft && draft.action.type === "attack";
	const ids = picked.filter(
		(id) =>
			draft?.eventId ||
			scene.participants.some((p) => p.id === id && !p.withdrawn),
	);
	const author = draft && "action" in draft ? actor : undefined;
	const open: Open = (v) => {
		if (busy || draft) return;
		origin.current =
			document.activeElement instanceof HTMLElement
				? document.activeElement
				: null;
		setIds("action" in v ? v.action.targets.map((t) => t.id) : []);
		view(false);
		if ("action" in v) setActor(v.action.authorId);

		setDraft(v);
	};
	const close = () => {
		setDraft(null);
		setIds([]);
		view(false);
	};
	useEffect(() => {
		if (draft) {
			editor.current?.focus({ preventScroll: true });
			editor.current?.scrollIntoView({ block: "start", behavior: "instant" });
		} else if (origin.current) {
			if (origin.current.isConnected) origin.current.focus();
			else document.getElementById("combat-turn")?.focus();
			origin.current = null;
		}
	}, [draft]);
	const locked = busy || !!draft;
	const target = (id: string) =>
		setIds((old) =>
			old.includes(id) ? old.filter((v) => v !== id) : [...old, id],
		);
	const active = scene.status === "active";
	const reveal = (id: string) =>
		document
			.getElementById(id)
			?.scrollIntoView({ block: "start", behavior: "instant" });
	const select = (id: string) => {
		choose(id);
		view(true);
		const sheet = document.getElementById("sheet-column");
		const order = document.getElementById("combat-order");
		if (
			sheet &&
			order &&
			(sheet.getBoundingClientRect().left <=
				order.getBoundingClientRect().left ||
				sheet.getBoundingClientRect().top < 130)
		)
			reveal("sheet-column");
	};
	const tool =
		"inline-flex items-center justify-center gap-2 min-h-11 rounded-lg px-3 text-sm font-semibold hover:bg-(--surface-raised) disabled:opacity-50";
	return (
		<div className="min-w-0 space-y-4 wrap-anywhere">
			{active ? (
				<>
					<div
						id="combat-turn"
						tabIndex={-1}
						className="sticky top-[45px] z-10 -mx-1 scroll-mt-14 bg-(--canvas) px-1 py-2"
					>
						<div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-(--edge)/70 bg-(--surface) p-2 @min-[40rem]:px-4">
							<div className="flex items-center gap-2 border-r border-(--edge) pr-3 text-sm font-semibold text-(--muted)">
								Rodada{" "}
								<strong className="font-mono text-xl text-(--accent)">
									{scene.round}
								</strong>
							</div>
							<button
								type="button"
								disabled={!current}
								className="min-h-11 min-w-24 flex-1 rounded-lg px-1 text-left font-semibold hover:text-(--accent)"
								title="Abrir ficha da vez"
								onClick={() => current && select(current.id)}
							>
								<span className="block truncate">
									{current ? (
										<>
											<span className="mr-1 font-normal text-(--muted)">
												Vez de
											</span>{" "}
											{current.name}
										</>
									) : (
										"Escolha a vez"
									)}
								</span>
							</button>
							<div className="ml-auto flex items-center gap-1">
								<button
									className={tool + " @min-[39rem]:hidden"}
									onClick={() => reveal("combat-order")}
									type="button"
									title="Ir à iniciativa"
									aria-label="Ir à iniciativa"
								>
									<PiListBullets size={20} />
								</button>
								<button
									className={tool}
									onClick={() => {
										if (history.current) {
											history.current.open = true;
											reveal("combat-history");
										}
									}}
									type="button"
									aria-label="Histórico"
									title="Histórico"
								>
									<PiClockCounterClockwise size={20} />
									<span className="hidden @min-[55rem]:inline">Histórico</span>
								</button>
								<button
									className={tool + " text-(--danger) hover:bg-(--danger)/10"}
									onClick={() => show("end")}
									disabled={locked}
									type="button"
									title="Encerrar combate"
									aria-label="Encerrar combate"
								>
									<PiFlagCheckered size={20} />
									<span className="hidden @min-[60rem]:inline">Encerrar</span>
								</button>
								<RpgButton
									disabled={busy || !current}
									onClick={() => send({ kind: "advance", payload: {} })}
								>
									Próxima vez <PiArrowRightBold />
								</RpgButton>
							</div>
							{draft && (
								<div className="flex w-full flex-wrap items-center gap-x-3 border-t border-(--edge)/50 pt-1 text-sm">
									{attacking && (
										<>
											<PiCrosshair className="text-lg text-(--accent)" />
											<span className="min-w-0 flex-1 truncate">
												{ids.length
													? "Alvos · " +
														ids
															.map(
																(id) =>
																	scene.participants.find((u) => u.id === id)
																		?.name,
															)
															.join(", ")
													: "Marque os alvos na iniciativa"}
											</span>
										</>
									)}
									<button
										type="button"
										className={tool + " ml-auto text-(--accent)"}
										onClick={() => {
											view(false);
											reveal("sheet-column");
										}}
									>
										<PiSword />
										{inspect ? "Voltar à ação" : "Ação em curso"}
									</button>
								</div>
							)}
						</div>
					</div>
					<div className="grid items-start gap-4 @min-[39rem]:grid-cols-[minmax(18rem,0.88fr)_minmax(0,1.25fr)] @min-[64rem]:gap-6">
						<div className="min-w-0 @min-[39rem]:sticky @min-[39rem]:top-44">
							<TurnList
								scene={scene}
								busy={busy}
								send={send}
								selected={p.id}
								choose={select}
								author={author}
								targets={attacking ? ids : []}
								target={target}
								attacking={!!attacking}
								historical={!!draft?.eventId}
								open={open}
								editing={!!draft}
								reinforce={() => show("reinforce")}
							/>
						</div>
						<div
							id="sheet-column"
							className="min-w-0 scroll-mt-60 @min-[39rem]:scroll-mt-48"
						>
							{draft && (
								<div
									ref={editor}
									hidden={inspect}
									tabIndex={-1}
									className="scroll-mt-60 rounded-xl border border-(--edge) bg-(--surface) focus:outline-none"
								>
									<div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--edge)/60 p-2">
										<button
											type="button"
											className={tool}
											disabled={busy}
											onClick={close}
										>
											<PiArrowLeftBold />
											Voltar à ficha
										</button>
										<button
											type="button"
											className={tool + " text-(--accent)"}
											onClick={() => view(true)}
										>
											Consultar ficha
										</button>
									</div>
									<ActionComposer
										{...{
											scene,
											busy,
											send,
											draft,
											targets: ids,
											close,
											setActor,
											target,
										}}
									/>
								</div>
							)}
							<div
								hidden={!!draft && !inspect}
								className="rounded-xl border border-(--edge)/65 bg-(--surface)"
							>
								{draft && (
									<button
										type="button"
										className={tool + " m-2 text-(--accent)"}
										onClick={() => view(false)}
									>
										<PiArrowLeftBold />
										Voltar à ação
									</button>
								)}
								<ParticipantDetail
									key={p.id}
									p={p}
									open={open}
									disabled={locked}
									send={send}
								/>
								{!p.withdrawn && (
									<Effects
										key={"effects" + p.id}
										{...{ scene, p, send, busy }}
									/>
								)}
							</div>
						</div>
					</div>
					<RpgModal
						open={modal === "reinforce"}
						pending={busy}
						title="Adicionar reforço"
						width={1040}
						onClose={() => show(null)}
					>
						<QuickSceneForm
							campaignId={scene.campaignId}
							busy={busy}
							used={scene.participants.map((u) => u.referenceId)}
							submit={({ participants }, done) =>
								send(
									{ kind: "addParticipant", payload: participants[0] },
									undefined,
									() => {
										done();
										show(null);
									},
								)
							}
						/>
					</RpgModal>
					<RpgModal
						open={modal === "end"}
						width={480}
						title="Encerrar combate?"
						pending={busy}
						onClose={() => show(null)}
						footer={
							<div className="flex flex-wrap justify-end gap-2">
								<RpgButton secondary disabled={busy} onClick={() => show(null)}>
									Cancelar
								</RpgButton>
								<RpgButton
									danger
									loading={busy}
									onClick={() => send({ kind: "end", payload: {} })}
								>
									Encerrar combate
								</RpgButton>
							</div>
						}
					>
						As fichas manterão os recursos atuais. Você poderá consultar{" "}
						{scene.name} no histórico, sem fazer novas alterações.
					</RpgModal>
				</>
			) : (
				<FinalRoster scene={scene} />
			)}
			<details
				ref={history}
				id="combat-history"
				open={!active}
				className="group/history scroll-mt-56 rounded-xl border border-(--edge)/65 bg-(--surface)"
			>
				<summary className="flex min-h-14 list-none items-center gap-3 rounded-xl px-5 font-semibold hover:bg-(--surface-raised)">
					<PiClockCounterClockwise size={20} /> Histórico do combate{" "}
					<PiCaretDownBold className="ml-auto group-open/history:rotate-180" />
				</summary>
				<CombatHistory scene={scene} open={open} disabled={locked} />
			</details>
		</div>
	);
}
