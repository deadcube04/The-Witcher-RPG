import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
	PiCheckBold,
	PiHeartFill,
	PiMinusBold,
	PiPlusBold,
	PiXBold,
} from "react-icons/pi";
import type { Unit } from "@/shared/contracts/combat";
import type { Send } from "@/features/combat/useCombatCommand";

type Resource = keyof Unit["resources"];
const names = {
	PV: "Vida",
	PE: "Esforço",
	SAN: "Sanidade",
	PD: "Determinação",
};
const colors = {
	PV: "bg-rose-400",
	PE: "bg-amber-400",
	SAN: "bg-violet-400",
	PD: "bg-cyan-400",
};
export function VitalLine({
	current,
	maximum,
	resource = "PV",
}: {
	current: number;
	maximum: number;
	resource?: Resource;
}) {
	const reduced = useReducedMotion();
	return (
		<span
			aria-hidden
			className="block h-1.5 w-full overflow-hidden rounded-full bg-(--edge)/60"
		>
			<motion.span
				className={`block h-full origin-left rounded-full ${colors[resource]}`}
				initial={false}
				animate={{
					scaleX: Math.min(1, Math.max(0, current) / Math.max(1, maximum)),
				}}
				transition={{ duration: reduced ? 0 : 0.2 }}
			/>
		</span>
	);
}
const step =
	"grid size-11 shrink-0 place-items-center rounded-lg border border-(--edge) text-(--ink) hover:border-(--accent) hover:bg-(--surface-raised) disabled:opacity-40";
export function CombatVital({
	p,
	resource,
	disabled,
	send,
}: {
	p: Unit;
	resource: Resource;
	disabled: boolean;
	send: Send;
}) {
	const b = p.resources[resource];
	const [draft, set] = useState<{
		text: string;
		base: number;
		revision: number;
	} | null>(null);
	if (!b) return null;
	const value = draft?.text ?? String(b.current);
	const n = Number(value);
	const changed = !!draft && n !== b.current;
	const stale =
		draft && (draft.base !== b.current || draft.revision !== p.revision);
	const valid =
		/^\d{1,8}$/.test(value) && (resource === "PV" || n <= b.maximum);
	const update = (text: string) =>
		set((old) => ({
			text,
			base: old?.base ?? b.current,
			revision: old?.revision ?? p.revision,
		}));
	const save = () => {
		if (!disabled && changed && valid && !stale)
			send(
				{
					kind: "adjustResource",
					payload: { id: p.id, operation: "set", resource, value: n },
				},
				undefined,
				() => set(null),
			);
	};
	const label = names[resource] + " de " + p.name;
	return (
		<div className="min-w-0 space-y-2">
			<div className="flex flex-wrap items-center gap-2">
				<span className="mr-auto flex items-center gap-2 text-sm font-semibold">
					{resource === "PV" && (
						<PiHeartFill className="text-lg text-rose-400" aria-hidden />
					)}
					{names[resource]}{" "}
					<span className="text-xs text-(--muted)">{resource}</span>
				</span>
				{b.temporary > 0 && (
					<span className="text-xs">+{b.temporary} temp.</span>
				)}
				<div className="flex items-center gap-1">
					<button
						type="button"
						aria-label={"Diminuir " + label}
						disabled={disabled || n <= 0}
						className={step}
						onClick={() => update(String(Math.max(0, n - 1)))}
					>
						<PiMinusBold />
					</button>
					<label className="flex min-h-11 cursor-text items-center rounded-lg border border-(--edge) bg-(--canvas) px-2 font-mono text-sm focus-within:border-(--accent) hover:border-(--accent)">
						<input
							aria-label={label}
							type="text"
							inputMode="numeric"
							maxLength={8}
							className="w-12 cursor-text text-center text-base font-bold outline-none"
							disabled={disabled}
							value={value}
							aria-invalid={!valid}
							onFocus={(e) => e.target.select()}
							onChange={(e) => update(e.target.value)}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									save();
								}
								if (e.key === "Escape") set(null);
							}}
						/>
						<span className="text-(--muted)">/ {b.maximum}</span>
					</label>
					<button
						type="button"
						aria-label={"Aumentar " + label}
						disabled={
							disabled || n >= (resource === "PV" ? 99999999 : b.maximum)
						}
						className={step}
						onClick={() => update(String(n + 1))}
					>
						<PiPlusBold />
					</button>
				</div>
			</div>
			<VitalLine
				resource={resource}
				current={valid && !stale ? n : b.current}
				maximum={b.maximum}
			/>
			{draft && (
				<div className="flex flex-wrap items-center justify-end gap-2 text-sm">
					<span className="mr-auto text-(--muted)">
						{stale
							? `Ficha atualizada para ${b.current}. Revise o valor.`
							: !valid
								? "Informe um valor válido."
								: `Atual · ${b.current} ${resource}`}
					</span>
					<button
						type="button"
						className={step}
						aria-label="Cancelar ajuste"
						title="Cancelar"
						onClick={() => set(null)}
					>
						<PiXBold />
					</button>
					{stale ? (
						<button
							type="button"
							className="min-h-11 px-2 text-(--accent)"
							onClick={() =>
								set({ ...draft, base: b.current, revision: p.revision })
							}
						>
							Revisar
						</button>
					) : (
						<button
							type="button"
							className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-(--accent) px-3 font-semibold text-(--on-accent) disabled:opacity-50"
							disabled={disabled || !valid || !changed}
							onClick={save}
						>
							<PiCheckBold />
							Salvar {resource}
						</button>
					)}
				</div>
			)}
		</div>
	);
}
