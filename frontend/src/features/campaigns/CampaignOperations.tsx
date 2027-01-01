import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RpgButton } from "@/components/primitives/RpgControls";
import { roster } from "@/shared/api/access";
import { operationsApi } from "@/shared/api/campaign-operations";
import type {
	Operation,
	OperationInput,
	OperationKind,
	OperationTemplate,
} from "@/shared/contracts/campaign-operations";

const labels: Record<OperationKind, string> = {
	ally: "Aliados",
	animal: "Animais e companheiros",
	vehicle: "Veículos e regalias",
	danger: "Perigos complexos",
	hacking: "Desafios digitais (RPG)",
	travel: "Viagens e perseguições",
	hexatombe: "Hexatombe",
	intention: "Intenção",
	sacrifice: "Sacrifício",
	transmission: "Transmissão",
	condition: "Condições",
	ritual: "Rituais e retenção",
	form: "Formas alternativas",
};
const statusLabels = {
	active: "Em andamento",
	resolved: "Resolvido",
	archived: "Arquivado",
};
const field =
	"min-h-10 w-full min-w-0 border border-(--edge) bg-(--canvas) p-2 text-(--ink) focus-visible:outline-2 focus-visible:outline-(--accent)";
function blank(template: OperationTemplate): OperationInput {
	return {
		templateId: template.id,
		characterId: null,
		participantIds: [],
		title: template.title,
		goal: template.initialGoal,
		progress: template.initialProgress,
		counters: template.initialCounters.map((counter) => ({ ...counter })),
		phase: "",
		notes: "",
		status: "active",
		revision: 0,
	};
}

export function CampaignOperations({ campaignId }: { campaignId: string }) {
	const [open, setOpen] = useState(false);
	return (
		<section
			className="border-y border-(--edge) py-3"
			aria-label="Operações dos suplementos"
		>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h2 className="font-serif text-xl font-semibold">
					Operações dos suplementos
				</h2>
				<RpgButton secondary onClick={() => setOpen(!open)}>
					{open ? "Recolher" : "Abrir operações"}
				</RpgButton>
			</div>
			<p className="mt-2 text-sm text-(--muted)">
				Acompanhe os recursos e desafios da campanha. Os efeitos especiais são
				aplicados pelo mestre, sem alterar automaticamente as fichas.
			</p>
			{open && <OperationsPanel campaignId={campaignId} />}
		</section>
	);
}

function OperationsPanel({ campaignId }: { campaignId: string }) {
	const queryClient = useQueryClient();
	const key = ["campaign", campaignId, "operations"];
	const data = useQuery({
		queryKey: key,
		queryFn: ({ signal }) => operationsApi.list(campaignId, signal),
	});
	const sheets = useQuery(roster(campaignId));
	const [kind, setKind] = useState<OperationKind | "all">("all");
	const [includeArchived, setIncludeArchived] = useState(false);
	const [recordId, setRecordId] = useState<string>();
	const [draft, setDraft] = useState<OperationInput>();
	const save = useMutation({
		mutationFn: (input: OperationInput) =>
			operationsApi.save(campaignId, input, recordId),
		onSuccess: async () => {
			setDraft(undefined);
			setRecordId(undefined);
			await queryClient.invalidateQueries({ queryKey: key });
		},
	});
	function edit(record: Operation) {
		const { id, ...input } = record;
		setRecordId(id);
		setDraft(input);
		save.reset();
	}
	if (data.isPending)
		return (
			<p role="status" className="mt-3 text-sm">
				Carregando operações…
			</p>
		);
	if (data.isError)
		return (
			<div role="alert" className="mt-3">
				<p>Não foi possível carregar as operações.</p>
				<RpgButton secondary onClick={() => void data.refetch()}>
					Tentar novamente
				</RpgButton>
			</div>
		);
	const templates = data.data.templates;
	const template = templates.find((t) => t.id === draft?.templateId);
	const records = data.data.records.filter((r) => {
		const t = templates.find((item) => item.id === r.templateId);
		return (
			(kind === "all" || t?.kind === kind) &&
			(includeArchived || r.status !== "archived")
		);
	});
	if (!templates.length)
		return (
			<p className="mt-3 border border-dashed border-(--edge) p-3 text-sm">
				Habilite um dos Arquivos Secretos nas configurações da campanha para
				liberar os módulos.
			</p>
		);
	return (
		<div className="mt-4 space-y-4">
			<div className="grid gap-2">
				<label className="text-sm">
					Tipo de operação
					<select
						className={field}
						value={kind}
						onChange={(e) => setKind(e.target.value as OperationKind | "all")}
					>
						<option value="all">Todos</option>
						{Object.entries(labels)
							.filter(([k]) => templates.some((t) => t.kind === k))
							.map(([k, label]) => (
								<option key={k} value={k}>
									{label}
								</option>
							))}
					</select>
				</label>
				<label className="text-sm">
					Novo registro da fonte
					<select
						className={field}
						value=""
						onChange={(e) => {
							const selected = templates.find((t) => t.id === e.target.value);
							if (selected) {
								setRecordId(undefined);
								setDraft(blank(selected));
								save.reset();
							}
						}}
					>
						<option value="">Escolher um modelo…</option>
						{templates
							.filter((t) => kind === "all" || t.kind === kind)
							.map((t) => (
								<option key={t.id} value={t.id}>
									{t.title} ({t.sourceName})
								</option>
							))}
					</select>
				</label>
				<label className="flex items-center gap-2 text-sm">
					<input
						type="checkbox"
						checked={includeArchived}
						onChange={(e) => setIncludeArchived(e.target.checked)}
					/>{" "}
					Mostrar arquivados
				</label>
			</div>
			{draft && template && (
				<form
					className="space-y-3 border-2 border-(--accent) bg-(--surface) p-3"
					onSubmit={(e) => {
						e.preventDefault();
						if (draft.progress <= draft.goal && draft.title.trim())
							save.mutate(draft);
					}}
				>
					<div>
						<h3 className="font-serif text-xl font-semibold">
							{recordId ? "Editar registro" : "Novo registro"}
						</h3>
						<p className="font-mono text-xs text-(--muted)">
							{template.sourceName} · p. {template.pageStart}
						</p>
					</div>
					<p className="text-sm leading-6">{template.ruleSummary}</p>
					<label className="block text-sm">
						Título
						<input
							className={field}
							required
							maxLength={160}
							value={draft.title}
							onChange={(e) => setDraft({ ...draft, title: e.target.value })}
						/>
					</label>
					<label className="block text-sm">
						Personagem associado (opcional)
						<select
							className={field}
							value={draft.characterId ?? ""}
							onChange={(e) =>
								setDraft({ ...draft, characterId: e.target.value || null })
							}
						>
							<option value="">Sem associação</option>
							{sheets.data?.map((sh) => (
								<option key={sh.id} value={sh.id}>
									{sh.name}
								</option>
							))}
						</select>
					</label>
					<fieldset className="space-y-1 border border-(--edge) p-2">
						<legend className="text-sm font-semibold">
							Participantes associados
						</legend>
						{template.kind === "transmission" && (
							<p className="text-xs text-(--muted)">
								Escolha pelo menos dois portadores e confirme as condições de
								conexão com o Sino. Gastos e efeitos compartilhados são
								resolvidos pelo mestre.
							</p>
						)}
						{sheets.data?.map((sh) => (
							<label key={sh.id} className="flex gap-2 text-sm">
								<input
									type="checkbox"
									checked={draft.participantIds.includes(sh.id)}
									onChange={(e) =>
										setDraft({
											...draft,
											participantIds: e.target.checked
												? [...draft.participantIds, sh.id]
												: draft.participantIds.filter((id) => id !== sh.id),
										})
									}
								/>
								{sh.name}
							</label>
						))}
					</fieldset>
					<div className="grid grid-cols-2 gap-2">
						<label className="text-sm">
							{template.metricLabel}
							<input
								className={field}
								type="number"
								required
								min={0}
								max={draft.goal}
								value={draft.progress}
								onChange={(e) =>
									setDraft({ ...draft, progress: Number(e.target.value) })
								}
							/>
						</label>
						<label className="text-sm">
							Limite / meta
							<input
								className={field}
								type="number"
								required
								min={1}
								max={100000}
								value={draft.goal}
								onChange={(e) =>
									setDraft({ ...draft, goal: Number(e.target.value) })
								}
							/>
						</label>
					</div>
					<div className="space-y-2 border-y border-(--edge) py-2">
						<h4 className="font-semibold">Contadores auxiliares</h4>
						{draft.counters.map((counter, index) => (
							<div
								className="grid grid-cols-[minmax(0,1fr)_5rem_5rem_auto] items-end gap-1"
								key={index}
							>
								<label className="text-xs">
									Nome
									<input
										className={field}
										required
										maxLength={80}
										value={counter.label}
										onChange={(e) =>
											setDraft({
												...draft,
												counters: draft.counters.map((c, i) =>
													i === index ? { ...c, label: e.target.value } : c,
												),
											})
										}
									/>
								</label>
								<label className="text-xs">
									Atual
									<input
										className={field}
										type="number"
										required
										min={0}
										max={counter.max}
										value={counter.value}
										onChange={(e) =>
											setDraft({
												...draft,
												counters: draft.counters.map((c, i) =>
													i === index
														? { ...c, value: Number(e.target.value) }
														: c,
												),
											})
										}
									/>
								</label>
								<label className="text-xs">
									Máx.
									<input
										className={field}
										type="number"
										required
										min={1}
										max={100000}
										value={counter.max}
										onChange={(e) =>
											setDraft({
												...draft,
												counters: draft.counters.map((c, i) =>
													i === index
														? { ...c, max: Number(e.target.value) }
														: c,
												),
											})
										}
									/>
								</label>
								<button
									type="button"
									aria-label={`Remover contador ${counter.label}`}
									className="min-h-10 border border-(--edge) px-2"
									onClick={() =>
										setDraft({
											...draft,
											counters: draft.counters.filter((_, i) => i !== index),
										})
									}
								>
									×
								</button>
							</div>
						))}
						<RpgButton
							secondary
							disabled={draft.counters.length >= 12}
							onClick={() =>
								setDraft({
									...draft,
									counters: [
										...draft.counters,
										{ label: "Novo contador", value: 0, max: 1 },
									],
								})
							}
						>
							Adicionar contador
						</RpgButton>
						{template.kind === "vehicle" &&
							draft.counters.some(
								(c) => c.label === "Dados de combustível",
							) && (
								<RpgButton
									secondary
									onClick={() => {
										const fuel = draft.counters.find(
											(c) => c.label === "Dados de combustível",
										);
										if (!fuel || fuel.value <= 0 || fuel.value > 100) return;
										const dice = Array.from(
											{ length: fuel.value },
											() => 1 + Math.floor(Math.random() * 6),
										);
										const spent = dice.filter((r) => r === 1).length;
										setDraft({
											...draft,
											counters: draft.counters.map((c) =>
												c === fuel ? { ...c, value: c.value - spent } : c,
											),
											notes: (
												draft.notes +
												"\nCombustível (d6): " +
												dice.join(", ") +
												"; " +
												spent +
												" dado(s) consumido(s)."
											).trim(),
										});
									}}
								>
									Rolar combustível de RPG
								</RpgButton>
							)}
					</div>
					<label className="block text-sm">
						Fase ou estado
						<input
							className={field}
							maxLength={160}
							value={draft.phase}
							onChange={(e) => setDraft({ ...draft, phase: e.target.value })}
						/>
					</label>
					<label className="block text-sm">
						Anotações, recursos e efeitos
						<textarea
							rows={4}
							className={field}
							maxLength={10000}
							value={draft.notes}
							onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
						/>
					</label>
					<label className="block text-sm">
						Situação
						<select
							className={field}
							value={draft.status}
							onChange={(e) =>
								setDraft({
									...draft,
									status: e.target.value as OperationInput["status"],
								})
							}
						>
							{Object.entries(statusLabels).map(([k, v]) => (
								<option key={k} value={k}>
									{v}
								</option>
							))}
						</select>
					</label>
					{save.isError && (
						<p role="alert" className="text-sm text-(--ink)">
							Não foi possível salvar. {save.error.message}
						</p>
					)}
					<div className="flex flex-wrap gap-2">
						<RpgButton
							disabled={
								save.isPending ||
								draft.goal < draft.progress ||
								draft.goal < 1 ||
								(template.kind === "transmission" &&
									new Set([
										...draft.participantIds,
										...(draft.characterId ? [draft.characterId] : []),
									]).size < 2)
							}
							submit
						>
							{save.isPending ? "Salvando…" : "Salvar registro"}
						</RpgButton>
						<RpgButton
							secondary
							disabled={save.isPending}
							onClick={() => {
								setDraft(undefined);
								setRecordId(undefined);
								save.reset();
							}}
						>
							Cancelar
						</RpgButton>
					</div>
				</form>
			)}
			<div className="space-y-2">
				{records.length === 0 && (
					<p className="text-sm text-(--muted)">
						Nenhum registro desta categoria.
					</p>
				)}
				{records.map((r) => {
					const t = templates.find((item) => item.id === r.templateId);
					return (
						<article
							key={r.id}
							className="border border-(--edge) bg-(--surface) p-3"
						>
							<div className="flex items-start justify-between gap-2">
								<div className="min-w-0">
									<h3 className="font-serif text-lg font-semibold wrap-anywhere">
										{r.title}
									</h3>
									<p className="text-xs text-(--muted)">
										{t?.sourceName} · {statusLabels[r.status]}
									</p>
								</div>
								<RpgButton
									secondary
									disabled={save.isPending}
									onClick={() => edit(r)}
								>
									Editar
								</RpgButton>
							</div>
							<div className="mt-2 flex justify-between text-xs">
								<span>{t?.metricLabel}</span>
								<span>
									{r.progress} / {r.goal}
								</span>
							</div>
							<div
								role="progressbar"
								aria-label={t?.metricLabel || "Progresso"}
								aria-valuemin={0}
								aria-valuemax={r.goal}
								aria-valuenow={r.progress}
								className="mt-1 h-2 border border-(--edge) bg-(--canvas)"
							>
								<div
									className="h-full bg-(--accent)"
									style={{ width: `${(100 * r.progress) / r.goal}%` }}
								/>
							</div>
							{r.counters.length > 0 && (
								<dl className="mt-2 grid grid-cols-2 gap-1">
									{r.counters.map((counter) => (
										<div
											key={counter.label}
											className="border border-(--edge) p-1 text-xs"
										>
											<dt className="text-(--muted)">{counter.label}</dt>
											<dd>
												{counter.value} / {counter.max}
											</dd>
										</div>
									))}
								</dl>
							)}
							{r.phase && <p className="mt-2 text-sm">{r.phase}</p>}
							{r.characterId && (
								<p className="mt-1 text-xs text-(--muted)">
									{sheets.data?.find((sh) => sh.id === r.characterId)?.name ??
										"Personagem associado"}
								</p>
							)}
							{r.participantIds.length > 0 && (
								<p className="mt-1 text-xs text-(--muted)">
									Participantes:{" "}
									{r.participantIds
										.map(
											(id) =>
												sheets.data?.find((sh) => sh.id === id)?.name ??
												"Personagem",
										)
										.join(", ")}
								</p>
							)}
							{r.notes && (
								<p className="mt-2 whitespace-pre-wrap wrap-anywhere text-sm">
									{r.notes}
								</p>
							)}
							{t && (
								<details className="mt-2 text-sm">
									<summary className="cursor-pointer text-(--muted)">
										Regra de referência · p. {t.pageStart}
									</summary>
									<p className="mt-2 leading-6">{t.ruleSummary}</p>
								</details>
							)}
						</article>
					);
				})}
			</div>
		</div>
	);
}
