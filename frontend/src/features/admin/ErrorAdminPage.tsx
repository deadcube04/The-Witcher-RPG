import { useState } from "react";
import { useDebouncer } from "@tanstack/react-pacer";
import { Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/navigation/PageHeader";
import { RpgButton, RpgSelect } from "@/components/primitives/RpgControls";
import { RpgClearableInput } from "@/components/primitives/RpgClearableInput";
import { AdminAccess } from "@/features/admin/AdminAccess";
import { ErrorGroupList } from "@/features/admin/ErrorGroupList";
import { ErrorOccurrenceList } from "@/features/admin/ErrorOccurrenceList";
import { RetentionSettings } from "@/features/admin/RetentionSettings";
import type { ErrorFilter } from "@/shared/contracts/application-error";

type View = "groups" | "occurrences" | "retention";
type FilterDraft = {
	status: string;
	state: "" | "open" | "resolved";
	route: string;
	requestId: string;
	since: string;
	until: string;
};
const emptyFilters: FilterDraft = {
	status: "",
	state: "",
	route: "",
	requestId: "",
	since: "",
	until: "",
};

export function ErrorAdminPage() {
	const [view, setView] = useState<View>("groups");
	const [page, setPage] = useState(1);
	const [draft, setDraft] = useState<FilterDraft>(emptyFilters);
	const [activeFilter, setActiveFilter] = useState<FilterDraft>(emptyFilters);
	const filter: ErrorFilter = {
		page,
		...(activeFilter.status ? { status: Number(activeFilter.status) } : {}),
		...(activeFilter.state ? { state: activeFilter.state } : {}),
		...(activeFilter.route.trim() ? { route: activeFilter.route.trim() } : {}),
		...(activeFilter.requestId.trim()
			? { requestId: activeFilter.requestId.trim() }
			: {}),
		...(activeFilter.since
			? { since: new Date(activeFilter.since).toISOString() }
			: {}),
		...(activeFilter.until
			? { until: new Date(activeFilter.until).toISOString() }
			: {}),
	};
	const statusValid =
		draft.status === "" ||
		(/^\d{3}$/.test(draft.status) &&
			Number(draft.status) >= 400 &&
			Number(draft.status) <= 599);
	const applyFilters = useDebouncer(
		(next: FilterDraft) => {
			if (
				next.status !== "" &&
				(!/^\d{3}$/.test(next.status) ||
					Number(next.status) < 400 ||
					Number(next.status) > 599)
			)
				return;
			if (
				[next.since, next.until].some(
					(date) => date !== "" && !Number.isFinite(new Date(date).getTime()),
				)
			)
				return;
			setActiveFilter(next);
			setPage(1);
		},
		{ wait: 300 },
	);
	const clearFilter = (key: keyof FilterDraft) => {
		applyFilters.cancel();
		const next = { ...draft, [key]: "" };
		setDraft(next);
		setActiveFilter((current) => ({ ...current, [key]: "" }));
		setPage(1);
		applyFilters.maybeExecute(next);
	};
	const change = <K extends keyof FilterDraft>(
		key: K,
		value: FilterDraft[K],
	) => {
		if (value === "") {
			clearFilter(key);
			return;
		}
		const next = { ...draft, [key]: value };
		setDraft(next);
		applyFilters.maybeExecute(next);
	};
	return (
		<AdminAccess>
			<PageHeader
				eyebrow="Administração / Observabilidade"
				title="Erros da aplicação"
				description="Investigue falhas, acompanhe reincidências e controle a retenção dos registros."
			/>
			<p className="mb-6 text-sm text-(--muted)">
				<Link to="/admin" className="underline">
					Administração
				</Link>{" "}
				/ Erros
			</p>
			<div
				className="mb-6 flex flex-wrap gap-2"
				role="group"
				aria-label="Conteúdo de erros"
			>
				{(
					[
						["groups", "Grupos"],
						["occurrences", "Ocorrências"],
						["retention", "Retenção"],
					] as const
				).map(([key, label]) => (
					<RpgButton
						key={key}
						secondary={view !== key}
						onClick={() => {
							setView(key);
							setPage(1);
						}}
					>
						{label}
					</RpgButton>
				))}
			</div>
			{view !== "retention" && (
				<section
					aria-label="Pesquisar e filtrar erros"
					className="mb-5 grid gap-4 rounded-2xl border border-(--edge)/60 bg-(--surface) p-4 sm:grid-cols-2 xl:grid-cols-3"
				>
					<RpgClearableInput
						label="Status HTTP"
						type="number"
						min={400}
						max={599}
						value={draft.status}
						onChange={(value) => change("status", value)}
						onClear={() => clearFilter("status")}
					/>
					<RpgSelect
						label="Estado do grupo"
						value={draft.state}
						onChange={(value) =>
							change(
								"state",
								value === "open" || value === "resolved" ? value : "",
							)
						}
						options={[
							{ value: "", label: "Todos" },
							{ value: "open", label: "Aberto" },
							{ value: "resolved", label: "Resolvido" },
						]}
					/>
					<RpgClearableInput
						label="Rota"
						value={draft.route}
						onChange={(value) => change("route", value)}
						onClear={() => clearFilter("route")}
					/>
					<RpgClearableInput
						label="Request ID"
						value={draft.requestId}
						onChange={(value) => change("requestId", value)}
						onClear={() => clearFilter("requestId")}
					/>
					<RpgClearableInput
						label="Desde"
						type="datetime-local"
						value={draft.since}
						onChange={(value) => change("since", value)}
						onClear={() => clearFilter("since")}
					/>
					<RpgClearableInput
						label="Até"
						type="datetime-local"
						value={draft.until}
						onChange={(value) => change("until", value)}
						onClear={() => clearFilter("until")}
					/>
					{!statusValid && (
						<p
							role="status"
							className="text-sm text-(--danger) sm:col-span-2 xl:col-span-3"
						>
							Informe um status HTTP entre 400 e 599.
						</p>
					)}
				</section>
			)}
			{view === "groups" && <ErrorGroupList filter={filter} onPage={setPage} />}
			{view === "occurrences" && (
				<ErrorOccurrenceList filter={filter} onPage={setPage} />
			)}
			{view === "retention" && <RetentionSettings />}
		</AdminAccess>
	);
}
