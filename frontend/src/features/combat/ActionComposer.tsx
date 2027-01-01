import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import {
	RpgButton,
	RpgInput,
	RpgSelect,
	RpgCheckbox,
	RpgNumber,
} from "@/components/primitives/RpgControls";
import {
	emptyDefense,
	unitOptions,
	type Draft,
	type Target,
} from "@/features/combat/draft";
import type {
	Action,
	Adjustment,
	Scene,
	Intent,
} from "@/shared/contracts/combat";
import type { Send } from "@/features/combat/useCombatCommand";
import { numbers, toDraft, type DicePart } from "@/features/combat/draft";
import { DamageParts } from "@/features/combat/DamageParts";
import { useTargets } from "@/features/combat/useTargets";
import { TargetResults } from "@/features/combat/TargetResults";
import { ActionPreview } from "@/features/combat/ActionPreview";
type Props = {
	scene: Scene;
	busy: boolean;
	send: Send;
	close: () => void;
	eventId?: string;
	setActor: (id: string) => void;
	target: (id: string) => void;
};
function Reason({
	value,
	change,
}: {
	value: string;
	change: (v: string) => void;
}) {
	return (
		<RpgInput label="Motivo da correção" value={value} onChange={change} />
	);
}
function ResourceEditor({
	initial,
	...props
}: Props & { initial: Adjustment }) {
	const form = useForm({ defaultValues: { entry: initial, reason: "" } });
	return (
		<form.Subscribe selector={(s) => s.values}>
			{({ entry, reason }) => {
				const update = (patch: Partial<Adjustment>) =>
					form.setFieldValue("entry", { ...entry, ...patch });
				const death =
					entry.operation === "success" || entry.operation === "failure";
				const intent: Intent = props.eventId
					? {
							kind: "correctEvent",
							payload: { eventId: props.eventId, reason, adjustment: entry },
						}
					: {
							kind: entry.operation === "heal" ? "heal" : "adjustResource",
							payload: entry,
						};
				return (
					<div className="space-y-4">
						<h3 className="border-b border-(--edge) pb-3 font-serif text-3xl">
							{props.eventId ? "Corrigir registro" : "Alterar recurso"} ·{" "}
							{entry.resource}
						</h3>
						<RpgSelect
							label="Participante"
							value={entry.id}
							options={unitOptions(props.scene, !!props.eventId)}
							onChange={(id) => {
								update({ id });
							}}
						/>
						{death ? (
							<RpgSelect
								label="Teste de morte"
								value={entry.operation}
								options={[
									{ label: "Sucesso", value: "success" },
									{ label: "Falha", value: "failure" },
								]}
								onChange={(v) =>
									update({ operation: v === "success" ? "success" : "failure" })
								}
							/>
						) : (
							<>
								<RpgSelect
									label="Operação"
									value={entry.operation}
									options={[
										{ label: "Ajuste manual", value: "set" },
										{ label: "Dano avulso", value: "damage" },
										{ label: "Cura limitada ao máximo", value: "heal" },
									]}
									onChange={(v) =>
										update({
											operation: v === "heal" || v === "damage" ? v : "set",
											value: 0,
										})
									}
								/>
								<RpgNumber
									label={
										entry.operation === "set"
											? "Novo valor atual"
											: "Quantidade"
									}
									min={0}
									value={entry.value ?? 0}
									onChange={(value) => update({ value })}
								/>
							</>
						)}
						{props.eventId && (
							<Reason
								value={reason}
								change={(v) => form.setFieldValue("reason", v)}
							/>
						)}
						<ActionPreview
							{...props}
							intent={intent}
							valid={!props.eventId || !!reason.trim()}
						/>
					</div>
				);
			}}
		</form.Subscribe>
	);
}
type ActionInput = Omit<Action, "parts"> & {
	parts: DicePart[];
	physical: string;
	reason: string;
};
type Update = (v: Partial<ActionInput>) => void;
function AttackInput({ a, update }: { a: ActionInput; update: Update }) {
	return (
		<div className="grid grid-cols-1 gap-3 @min-[24rem]:grid-cols-2">
			<RpgInput
				label="Atributo"
				value={a.attribute}
				onChange={(attribute) => update({ attribute })}
			/>
			<RpgInput
				label="Perícia"
				value={a.skill}
				onChange={(skill) => update({ skill })}
			/>
			<RpgNumber
				label="Quantidade de d20"
				value={a.diceCount}
				min={1}
				onChange={(diceCount) => update({ diceCount })}
			/>
			<RpgNumber
				label="Bônus do teste"
				value={a.bonus}
				onChange={(bonus) => update({ bonus })}
			/>
			<RpgNumber
				label="Margem"
				value={a.threshold}
				min={2}
				max={20}
				onChange={(threshold) => update({ threshold })}
			/>
			<RpgNumber
				label="Multiplicador"
				value={a.multiplier}
				min={1}
				max={100}
				onChange={(multiplier) => update({ multiplier })}
			/>
			<RpgInput
				label="d20 físicos"
				hint="Separe por vírgula"
				value={a.physical}
				onChange={(physical) => {
					const rolls = numbers(physical);
					update({ physical, rolls, natural: rolls.at(0) ?? 0 });
				}}
			/>
			<RpgSelect
				label="Natural escolhido"
				options={[...new Set(a.rolls)].map((n) => ({
					value: String(n),
					label: String(n),
				}))}
				value={a.rolls.length ? String(a.natural) : ""}
				onChange={(v) => update({ natural: Number(v) })}
			/>
		</div>
	);
}
function ActionFields({
	a,
	update,
	targets,
	note,
	...props
}: Props & {
	a: ActionInput;
	update: Update;
	targets: string[];
	note?: string;
}) {
	const { reason, physical, parts, ...base } = a;
	const units = targets.flatMap((id) =>
		props.scene.participants.filter((p) => p.id === id),
	);
	const usesParts = a.outcome === "hit" || a.outcome === "heal";
	const values = usesParts
		? parts.map(({ formula, type, dice, total, bonus }) => ({
				formula,
				type,
				dice,
				total,
				bonus,
			}))
		: [];
	const rows = useTargets(units, a.outcome === "heal" ? [] : values, a.targets);
	const action: Action = {
		...base,
		parts: values,
		targets: rows.map((r) =>
			a.outcome === "heal"
				? { ...r.target, defenses: values.map(() => emptyDefense()) }
				: r.target,
		),
	};
	const intent: Intent = props.eventId
		? {
				kind: "correctEvent",
				payload: { eventId: props.eventId, reason, action },
			}
		: { kind: "resolveAction", payload: action };
	const valid =
		!!a.name.trim() &&
		units.length > 0 &&
		(!props.eventId || !!reason.trim()) &&
		(a.type !== "attack" || (!!physical && !!a.rolls.length)) &&
		(!usesParts ||
			(!!values.length &&
				values.every(
					(v) => !!v.type.trim() && (v.dice === null || v.dice.length > 0),
				)));
	const setTarget = (v: Target) =>
		update({ targets: [...a.targets.filter((t) => t.id !== v.id), v] });
	const author = props.scene.participants.find((p) => p.id === a.authorId);
	return (
		<div className="space-y-4">
			<h3 className="border-b border-(--edge) pb-3 font-serif text-3xl">
				{props.eventId ? "Correção · " : ""}
				{a.name} {a.version} · {author?.name}
			</h3>
			{note && <p className="whitespace-pre-line text-sm">{note}</p>}
			{!a.referenceId && (
				<>
					<RpgInput
						label="Nome da ação"
						value={a.name}
						onChange={(name) => update({ name })}
					/>
					<RpgSelect
						label="Autor"
						options={unitOptions(props.scene, !!props.eventId)}
						value={a.authorId}
						onChange={(authorId) => {
							props.setActor(authorId);
							update({ authorId });
						}}
					/>
				</>
			)}
			<RpgCheckbox
				label="Reação"
				checked={a.reaction}
				onChange={(reaction) => update({ reaction })}
			/>
			{a.type === "attack" && <AttackInput a={a} update={update} />}
			<div className="flex flex-wrap gap-2">
				{(a.type === "attack"
					? (["hit", "miss"] as const)
					: (["none", "hit", "heal"] as const)
				).map((o) => (
					<RpgButton
						key={o}
						secondary={a.outcome !== o}
						onClick={() => update({ outcome: o })}
					>
						{a.outcome === o ? "✓ " : ""}
						{
							{
								hit: a.type === "attack" ? "Acertou" : "Dano",
								miss: "Erro",
								none: "Sem dano",
								heal: "Cura",
							}[o]
						}
					</RpgButton>
				))}
			</div>
			{usesParts && (
				<DamageParts
					parts={parts}
					set={(v) =>
						update({
							parts: v,
							...(v.length !== parts.length ||
							v.some(
								(part, i) =>
									part.type.trim().toLowerCase() !==
									parts[i].type.trim().toLowerCase(),
							)
								? { targets: a.targets.map((t) => ({ ...t, defenses: [] })) }
								: {}),
						})
					}
				/>
			)}
			{a.type !== "attack" && (
				<fieldset className="space-y-3">
					<legend className="font-serif text-xl font-semibold">
						Participantes afetados
					</legend>
					<div className="grid gap-2 @min-[32rem]:grid-cols-2">
						{unitOptions(props.scene, !!props.eventId).map((u) => (
							<RpgCheckbox
								key={u.value}
								label={u.label}
								checked={targets.includes(u.value)}
								onChange={() => props.target(u.value)}
							/>
						))}
					</div>
				</fieldset>
			)}
			<TargetResults rows={rows} parts={values} change={setTarget} />
			{props.eventId && (
				<Reason value={reason} change={(reason) => update({ reason })} />
			)}
			<ActionPreview {...props} valid={valid} intent={intent} />
		</div>
	);
}
function ActionForm({
	initial,
	...props
}: Props & { initial: Action; targets: string[]; note?: string }) {
	const [defaults] = useState<ActionInput>(() => ({
		...initial,
		parts: initial.parts.map(toDraft),
		physical: initial.rolls.join(", "),
		reason: "",
	}));
	const form = useForm({ defaultValues: { draft: defaults } });
	return (
		<form.Field name="draft">
			{(field) => (
				<ActionFields
					{...props}
					a={field.state.value}
					update={(patch) =>
						field.handleChange((old) => ({ ...old, ...patch }))
					}
				/>
			)}
		</form.Field>
	);
}
export function ActionComposer({
	draft,
	targets,
	...props
}: Props & { draft: Draft; targets: string[] }) {
	return (
		<div className="@container p-4 sm:p-5">
			{"action" in draft ? (
				<ActionForm
					{...props}
					note={draft.note}
					eventId={draft.eventId}
					initial={draft.action}
					targets={targets}
				/>
			) : (
				<ResourceEditor
					{...props}
					eventId={draft.eventId}
					initial={draft.adjustment}
				/>
			)}
		</div>
	);
}
