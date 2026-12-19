import { Reorder, useDragControls, useReducedMotion } from "motion/react";
import { useState, useRef, type ReactNode } from "react";
import { PiDotsSixVerticalBold } from "react-icons/pi";

type ItemProps = {
	id: string;
	name: string;
	position: number;
	count: number;
	disabled: boolean;
	children: ReactNode;
	finish: (cancel: boolean) => void;
	move: (delta: number) => void;
};
function OrderItem({
	id,
	name,
	position,
	count,
	disabled,
	children,
	finish,
	move,
}: ItemProps) {
	const controls = useDragControls();
	const reduced = useReducedMotion();
	const [held, hold] = useState(false);
	const label = `Mover ${name}, posição ${position} de ${count}. Arraste ou use as setas para cima e para baixo.`;
	return (
		<Reorder.Item
			value={id}
			layout="position"
			dragListener={false}
			dragControls={controls}
			dragMomentum={false}
			transition={{ duration: reduced ? 0 : 0.16, ease: "easeOut" }}
			onDragStart={() => hold(true)}
			onDragEnd={(ev) => {
				hold(false);
				finish(disabled || ev.type === "pointercancel");
			}}
			className={`relative flex items-stretch rounded-lg ${held ? "cursor-grabbing bg-(--surface-raised) shadow-xl ring-2 ring-(--accent)" : "hover:bg-(--surface-raised)/65"}`}
		>
			<button
				type="button"
				aria-label={label}
				title="Arrastar para reordenar • ↑ ↓"
				disabled={disabled || count < 2}
				className="grid min-h-11 w-9 shrink-0 touch-none cursor-grab! place-items-center rounded-l-lg text-xl text-(--muted) hover:bg-(--accent)/15 hover:text-(--accent) active:cursor-grabbing! disabled:cursor-default! disabled:opacity-40"
				onPointerDown={(e) => {
					if (e.isPrimary && e.button === 0) controls.start(e);
				}}
				onKeyDown={(e) => {
					if (e.key === "Escape" && held) {
						controls.cancel();
						hold(false);
						finish(true);
					}
					if (e.key === "ArrowUp" || e.key === "ArrowDown") {
						e.preventDefault();
						move(e.key === "ArrowUp" ? -1 : 1);
					}
				}}
			>
				<PiDotsSixVerticalBold aria-hidden />
			</button>
			<div className="min-w-0 flex-1">{children}</div>
		</Reorder.Item>
	);
}

type Props<T> = {
	rows: T[];
	getId: (row: T) => string;
	getName: (row: T) => string;
	disabled: boolean;
	revision?: number;
	onOrder: (rows: T[]) => void;
	className?: string;
	children: (row: T, index: number) => ReactNode;
};

export function InitiativeOrder<T>({
	rows,
	getId,
	getName,
	disabled,
	revision,
	onOrder,
	children,
	className,
}: Props<T>) {
	const [preview, setPreview] = useState<{
		ids: string[];
		revision?: number;
	} | null>(null);
	const latest = useRef<string[] | null>(null);
	const [notice, announce] = useState("");
	const ids = rows.map(getId);
	const byId = new Map(rows.map((row) => [getId(row), row]));
	const valid = (order: string[]) =>
		order.length === ids.length && order.every((id) => byId.has(id));
	const order =
		preview && preview.revision === revision && valid(preview.ids)
			? preview.ids
			: ids;
	function commit(next: string[]) {
		if (disabled || !valid(next) || next.every((id, i) => id === ids[i]))
			return;
		const sorted = next.flatMap((id) => {
			const row = byId.get(id);
			return row === undefined ? [] : [row];
		});
		onOrder(sorted);
		announce("Iniciativa · " + sorted.map(getName).join(", "));
	}
	const finish = (cancel: boolean) => {
		const next = latest.current;
		latest.current = null;
		if (cancel || !next || preview?.revision !== revision) {
			setPreview(null);
			return;
		}
		commit(next);
		setPreview(null);
	};
	return (
		<>
			<Reorder.Group
				as="ol"
				aria-label="Ordem de iniciativa"
				axis="y"
				layoutScroll
				values={order}
				onReorder={(next) => {
					latest.current = next;
					setPreview({ ids: next, revision });
				}}
				className={`space-y-1 overflow-y-auto overscroll-contain p-1 ${className ?? ""}`}
			>
				{order.map((id, index) => {
					const row = byId.get(id);
					if (row === undefined) return null;
					return (
						<OrderItem
							key={id}
							id={id}
							name={getName(row)}
							position={index + 1}
							count={order.length}
							disabled={disabled}
							finish={finish}
							move={(delta) => {
								const to = index + delta;
								if (to < 0 || to >= ids.length) return;
								const next = ids.slice();
								next.splice(to, 0, ...next.splice(index, 1));
								commit(next);
							}}
						>
							{children(row, index)}
						</OrderItem>
					);
				})}
			</Reorder.Group>
			<span aria-live="polite" className="sr-only">
				{notice}
			</span>
		</>
	);
}
