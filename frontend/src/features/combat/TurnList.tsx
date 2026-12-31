import { useState } from "react";
import {
	PiCaretDownBold,
	PiCaretUpBold,
	PiCrosshair,
	PiDotsThreeBold,
	PiPlayFill,
	PiPlusBold,
	PiCheckBold,
	PiArrowUp,
	PiArrowDown,
} from "react-icons/pi";
import {
	RpgButton,
	RpgInlineNumber,
} from "@/components/primitives/RpgControls";
import { InitiativeOrder } from "@/features/combat/InitiativeOrder";
import { VitalLine } from "@/features/combat/CombatVital";
import { lifeLabel, makeAdjustment, type Open } from "@/features/combat/draft";
import type { Send } from "@/features/combat/useCombatCommand";
import type { Unit, Scene } from "@/shared/contracts/combat";

type Props = {
	scene: Scene;
	selected: string;
	author?: string;
	targets: string[];
	choose: (id: string) => void;
	target: (id: string) => void;
	send: Send;
	busy: boolean;
	open: Open;
	editing: boolean;
	attacking: boolean;
	historical: boolean;
	reinforce: () => void;
};
const icon =
	"inline-grid h-11 w-9 @min-[25rem]:w-11 shrink-0 place-items-center rounded-lg text-lg text-(--muted) hover:bg-(--accent)/15 hover:text-(--accent) disabled:opacity-40";
function RowTools({
	unit: p,
	scene,
	send,
	busy,
	editing,
	apply,
	move,
}: {
	unit: Unit;
	apply: (v: number) => void;
	move: (delta: number) => void;
} & Pick<Props, "scene" | "send" | "busy" | "editing">) {
	const [n, set] = useState(p.initiative);
	return (
		<div className="flex flex-wrap items-center gap-2 px-2 pb-3 pt-1 text-sm">
			<label>
				Iniciativa{" "}
				<RpgInlineNumber
					label={"Iniciativa de " + p.name}
					value={n}
					onChange={set}
				/>
			</label>
			{n !== p.initiative && (
				<button
					className={icon}
					type="button"
					title="Salvar iniciativa"
					aria-label="Salvar iniciativa"
					disabled={busy}
					onClick={() => apply(n)}
				>
					<PiCheckBold />
				</button>
			)}
			<button
				type="button"
				className={icon}
				aria-label="Subir"
				title="Subir"
				disabled={busy || p.position === 1}
				onClick={() => move(-1)}
			>
				<PiArrowUp />
			</button>
			<button
				type="button"
				className={icon}
				aria-label="Descer"
				title="Descer"
				disabled={busy || p.position === scene.participants.length}
				onClick={() => move(1)}
			>
				<PiArrowDown />
			</button>
			{!p.withdrawn && (
				<>
					<RpgButton
						secondary
						disabled={busy || scene.currentParticipantId === p.id}
						onClick={() => send({ kind: "selectTurn", payload: { id: p.id } })}
					>
						Dar a vez
					</RpgButton>
					<button
						type="button"
						className="min-h-11 rounded-lg px-3 text-(--danger) hover:bg-(--danger)/10"
						disabled={busy || editing}
						onClick={() => send({ kind: "withdraw", payload: { id: p.id } })}
					>
						Retirar da ordem
					</button>
				</>
			)}
		</div>
	);
}
const roles = { agent: "Agente", npc: "NPC", threat: "Ameaça" };
function Conditions({ p, round }: { p: Unit; round: number }) {
	return (
		<div className="flex flex-wrap gap-1 px-2 pb-2">
			{p.effects.map((f) => (
				<details key={f.id} className="group/effect text-xs">
					<summary
						className="group flex min-h-8 items-center gap-1 border border-(--edge) bg-(--canvas) px-2 hover:text-(--accent)"
						title={f.definition.description}
					>
						{f.definition.name} · {f.expires - round} rod.{" "}
						<PiCaretDownBold className="group-open/effect:hidden" />
						<PiCaretUpBold className="hidden group-open/effect:block" />
						<span className="hidden group-focus-visible:block group-open/effect:hidden">
							{f.definition.description}
						</span>
					</summary>
					<p className="max-w-prose py-2">{f.definition.description}</p>
				</details>
			))}
		</div>
	);
}
export function TurnList({
	scene,
	selected,
	author,
	targets,
	choose,
	target,
	send,
	busy,
	open,
	editing,
	attacking,
	historical,
	reinforce,
}: Props) {
	const [expanded, show] = useState("");
	const rows = scene.participants;
	const commit = (order: Unit[]) =>
		send({
			kind: "reorder",
			payload: {
				ids: order.map((p) => p.id),
				initiatives: order.map((p) => p.initiative),
			},
		});
	return (
		<section
			id="combat-order"
			tabIndex={-1}
			className="@container min-w-0 scroll-mt-44 border-y-2 border-(--edge) bg-(--surface) bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] bg-size-[100%_100%] bg-blend-soft-light focus:outline-none"
		>
			<div className="flex flex-wrap items-center justify-between gap-1 border-b border-(--edge) px-4 pb-2 pt-3">
				<h2 className="flex items-center gap-2 font-serif text-[1.7rem] font-semibold">
					Iniciativa{" "}
					<span className="border border-(--edge) px-2 py-1 font-mono text-xs font-normal text-(--muted)">
						{rows.filter((p) => !p.withdrawn).length}
					</span>
				</h2>
				<button
					type="button"
					className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-(--accent) hover:bg-(--accent)/10 disabled:opacity-50"
					onClick={reinforce}
					disabled={busy || editing}
				>
					<PiPlusBold />
					Reforço
				</button>
			</div>
			<div className="mx-1 flex items-center border-b border-(--edge)/80 py-2 pl-9 font-mono text-xs uppercase text-(--muted)">
				<span className="w-7 @min-[25rem]:w-9 text-center">Inic.</span>
				<span className="flex-1 pl-2">Participante</span>
				<span className="w-[4.5rem] @min-[25rem]:w-[5.25rem] text-center">
					PV
				</span>
				{attacking && (
					<span className="w-9 @min-[25rem]:w-11 text-center">Alvo</span>
				)}
				<span className="w-9 @min-[25rem]:w-11" />
			</div>
			<InitiativeOrder
				rows={rows}
				getId={(p) => p.id}
				getName={(p) => p.name}
				onOrder={commit}
				revision={scene.revision}
				disabled={busy}
				className="mx-1 max-h-[clamp(11rem,calc(100dvh-24rem),42rem)]"
			>
				{(p, i) => {
					const current = p.id === scene.currentParticipantId,
						chosen = selected === p.id,
						marked = targets.includes(p.id);
					const b = p.resources.PV;
					const toggle = () => show(expanded === p.id ? "" : p.id);
					return (
						<div
							className={`border-b border-(--edge)/50 ${chosen ? "bg-(--accent)/14 outline outline-1 -outline-offset-1 outline-(--accent)/70" : marked ? "bg-(--accent)/8" : ""} ${current ? "border-t-2 border-t-(--accent)" : ""}`}
						>
							<div className="flex min-h-17 items-center">
								<button
									type="button"
									aria-label={"Editar iniciativa de " + p.name}
									title="Editar iniciativa"
									className="min-h-11 w-7 @min-[25rem]:w-9 rounded-md font-mono text-base font-semibold hover:bg-(--surface-raised) hover:text-(--accent)"
									onClick={toggle}
								>
									{p.initiative}
								</button>
								<button
									type="button"
									className="group min-h-14 min-w-0 flex-1 px-1 @min-[25rem]:px-2 py-2 text-left"
									aria-label={"Ficha de " + p.name}
									aria-pressed={chosen}
									onClick={() => choose(p.id)}
								>
									<span className="block font-serif text-lg leading-snug font-semibold wrap-anywhere group-hover:text-(--accent) group-hover:underline">
										{p.name}
									</span>
									<span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-(--muted)">
										{current && (
											<span className="inline-flex items-center gap-1 border border-(--accent)/65 px-1 font-mono text-[0.65rem] font-semibold uppercase text-(--accent)">
												<PiPlayFill />
												Vez atual
											</span>
										)}
										{p.withdrawn ? "Saiu" : p.npc ? "NPC" : roles[p.kind]}
										{chosen && !current && (
											<span className="text-(--accent)">Ficha aberta</span>
										)}
										{author === p.id && <span>Autor</span>}
										{p.status !== "alive" && (
											<span className="font-semibold text-(--danger)">
												{lifeLabel[p.status]}{" "}
												{p.status === "dying" && `${p.failures}/3`}
											</span>
										)}
									</span>
								</button>
								<button
									type="button"
									className="grid min-h-11 w-[4.5rem] @min-[25rem]:w-[5.25rem] shrink-0 content-center gap-1.5 px-2 font-mono text-sm hover:bg-(--surface-raised) hover:text-(--accent)"
									title="Ajustar vida"
									aria-label={`Ajustar PV de ${p.name}, ${b.current} de ${b.maximum}`}
									disabled={busy || editing || p.withdrawn}
									onClick={() => open(makeAdjustment(p))}
								>
									<span>
										{b.current}
										<span className="text-(--muted)">/{b.maximum}</span>
									</span>
									<VitalLine {...b} />
								</button>
								{attacking && (
									<button
										type="button"
										aria-label={"Alvo · " + p.name}
										aria-pressed={marked}
										title={marked ? "Desmarcar alvo" : "Marcar alvo"}
										className={
											icon +
											" aria-pressed:bg-(--accent) aria-pressed:text-(--on-accent)"
										}
										onClick={() => target(p.id)}
										disabled={busy || (p.withdrawn && !historical)}
									>
										{marked ? <PiCheckBold /> : <PiCrosshair />}
									</button>
								)}
								<button
									type="button"
									aria-expanded={expanded === p.id}
									aria-label={"Opções de " + p.name}
									title="Ordem e vez"
									className={icon + " text-2xl"}
									onClick={toggle}
								>
									<PiDotsThreeBold />
								</button>
							</div>
							{!!p.effects.length && <Conditions p={p} round={scene.round} />}
							{expanded === p.id && (
								<RowTools
									key={p.initiative}
									unit={p}
									{...{ scene, send, busy, editing }}
									apply={(v) =>
										commit(
											rows.map((r) =>
												r.id === p.id ? { ...r, initiative: v } : r,
											),
										)
									}
									move={(delta) => {
										const next = rows.slice();
										next.splice(i + delta, 0, ...next.splice(i, 1));
										commit(next);
									}}
								/>
							)}
						</div>
					);
				}}
			</InitiativeOrder>
			<p className="border-t border-(--edge)/50 px-4 py-3 text-xs text-(--muted)">
				{attacking
					? "Marque os alvos pela mira ao lado dos PV."
					: "Arraste pela alça ou use as setas para mudar a ordem."}
			</p>
		</section>
	);
}
