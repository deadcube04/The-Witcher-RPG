import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { can } from "@/shared/api/access";
import { queries } from "@/shared/api/queries";
import { Link } from "@tanstack/react-router";
import { PiArrowRightThin, PiPencilSimpleThin } from "react-icons/pi";
import { RpgEmptyState } from "@/components/feedback/RemoteState";
import type { CharacterSheet } from "@/shared/contracts/character-sheet";
import type { CharacterOptions } from "@/shared/contracts/character-options";
import type { RpgSystem } from "@/shared/contracts/rpg-system";
import type { Campaign } from "@/shared/contracts/campaign";
import { CharacterDeleteAction } from "@/features/characters/CharacterDeleteAction";
import { CharacterArchivePortrait } from "@/features/characters/CharacterArchivePortrait";

type CharacterRecord = {
	sheet: CharacterSheet;
	system?: RpgSystem;
	campaign?: Campaign;
	options?: CharacterOptions;
};

function classLabel({ sheet, options }: CharacterRecord) {
	const data = sheet.systemData;
	if (data.kind !== "ordem-paranormal") return undefined;
	if (data.progressionMode === "survivor") return "Sobrevivente";
	return options?.classes.find((entry) => entry.id === data.classId)?.name;
}

function Status({ linked }: { linked: boolean }) {
	return (
		<span className="inline-flex items-center gap-2 text-sm">
			<span
				aria-hidden="true"
				className={`size-2 shrink-0 rounded-full ${linked ? "bg-(--success)" : "bg-(--muted)"}`}
			/>
			{linked ? "Em campanha" : "Sem campanha"}
		</span>
	);
}

function ResourceSummary({ sheet }: { sheet: CharacterSheet }) {
	if (sheet.systemData.kind !== "ordem-paranormal") return null;
	const { health, determination, effort, sanity } = sheet.systemData.resources;
	const fields = determination
		? ([
				["Vida", health],
				["Determinação", determination],
			] as const)
		: ([
				["Vida", health],
				["Esforço", effort],
				["Sanidade", sanity],
			] as const);
	return (
		<dl className="flex flex-wrap gap-y-2 divide-x divide-(--edge)/65">
			{fields.map(([label, value]) => (
				<div key={label} className="px-2 first:pl-0 last:pr-0">
					<dt className="font-serif text-sm">{label}</dt>
					<dd className="font-serif text-xl font-semibold tabular-nums leading-tight">
						{value.current}
						<span className="text-sm text-(--muted)">/{value.maximum}</span>
						{label !== "Vida" && value.temporary > 0 && (
							<span className="ml-1 text-xs">(+{value.temporary})</span>
						)}
					</dd>
				</div>
			))}
		</dl>
	);
}

function CampaignLabel({ record }: { record: CharacterRecord }) {
	return record.campaign ? (
		<Link
			to={`/campaigns/${record.campaign.id}`}
			className="truncate text-sm underline underline-offset-4 hover:text-(--accent)"
		>
			{record.campaign.name}
		</Link>
	) : (
		<span className="text-sm opacity-75">
			{record.sheet.campaignId ? "Campanha vinculada" : "Ficha avulsa"}
		</span>
	);
}

function RecordActions({ sheet }: { sheet: CharacterSheet }) {
	return (
		<div className="flex flex-wrap items-center gap-1.5">
			<Link
				to={`/characters/${sheet.id}`}
				className="inline-flex min-h-11 items-center gap-2 border border-(--edge) bg-(--canvas)/30 px-3 font-serif text-base font-semibold whitespace-nowrap hover:border-(--accent) hover:text-(--accent) focus-visible:outline-2 focus-visible:outline-offset-2"
			>
				Abrir ficha <PiArrowRightThin aria-hidden="true" className="size-4" />
			</Link>
			<Link
				to={`/characters/${sheet.id}/edit`}
				aria-label={`Editar ${sheet.name}`}
				className="grid size-11 shrink-0 place-items-center border border-(--edge)/65 hover:border-(--accent) hover:text-(--accent) focus-visible:outline-2 focus-visible:outline-offset-2"
			>
				<PiPencilSimpleThin aria-hidden="true" className="size-5" />
			</Link>
			{!sheet.campaignId && <CharacterDeleteAction character={sheet} />}
		</div>
	);
}

function CharacterRecordRow({
	record,
	selected,
	showMobileDetails,
	onSelect,
}: {
	record: CharacterRecord;
	selected: boolean;
	showMobileDetails: boolean;
	onSelect: () => void;
}) {
	const { sheet, system } = record;
	return (
		<li
			className={`relative isolate grid min-w-0 gap-3 border p-3 before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[url('/textures/archive-grain.svg')] before:opacity-[0.22] before:mix-blend-soft-light grid-cols-[4rem_minmax(0,1fr)] @min-[24rem]:grid-cols-[5.5rem_minmax(0,1fr)] @min-[42rem]:grid-cols-[6.5rem_minmax(0,1fr)] ${selected ? "border-(--accent) bg-(--accent)/15" : "border-(--edge) bg-(--surface)/80 hover:border-(--accent)/55"}`}
		>
			<div className="min-h-20">
				<CharacterArchivePortrait
					name={sheet.name}
					src={sheet.imageUrl}
					className="h-20 w-full rounded-none @min-[24rem]:h-28 @min-[42rem]:h-32"
				/>
			</div>
			<div className="min-w-0">
				<div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--edge)/70 pb-2">
					<button
						type="button"
						aria-label={`Ver resumo de ${sheet.name}`}
						aria-pressed={selected}
						onClick={onSelect}
						className="min-w-0 max-w-full flex-1 basis-32 text-left hover:text-(--accent) focus-visible:outline-2 focus-visible:outline-offset-2"
					>
						<span className="block text-balance font-serif text-2xl font-semibold leading-tight wrap-anywhere">
							{sheet.name}
						</span>
						<span className="mt-1 block text-sm text-(--muted)">
							{classLabel(record) ?? system?.name ?? "Personagem"}
						</span>
					</button>
					<ResourceSummary sheet={sheet} />
				</div>
				<div className="mt-2 flex flex-wrap items-center justify-between gap-2">
					<div className="min-w-0">
						<CampaignLabel record={record} />
						<div className="mt-1">
							<Status linked={!!sheet.campaignId} />
						</div>
					</div>
					<RecordActions sheet={sheet} />
				</div>
			</div>
			{showMobileDetails && (
				<div className="col-span-full @min-[55rem]/characters:hidden">
					<CharacterDossier record={record} />
				</div>
			)}
		</li>
	);
}

function Progression({ record }: { record: CharacterRecord }) {
	const data = record.sheet.systemData;
	if (data.kind !== "ordem-paranormal") return null;
	const fields = [
		{ label: "Classe", value: classLabel(record) ?? "—" },
		...(data.progressionMode === "level-nex" && data.level != null
			? [{ label: "Nível", value: String(data.level) }]
			: []),
		...(data.progressionMode === "patent" && data.patent
			? [{ label: "Patente", value: data.patent.replaceAll("-", " ") }]
			: []),
		data.progressionMode === "survivor"
			? { label: "Estágio", value: String(data.survivorStage ?? 1) }
			: { label: "NEX", value: `${data.nex}%` },
	];
	return (
		<dl className="flex flex-wrap divide-x divide-[color:var(--archive-paper,#b9a587)]/40 border-y border-[color:var(--archive-paper,#b9a587)]/55 py-3">
			{fields.map(({ label, value }) => (
				<div key={label} className="min-w-0 grow px-3 first:pl-0">
					<dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[color:var(--archive-photo-muted,#d9c9b2)]">
						{label}
					</dt>
					<dd className="mt-1 font-serif text-xl font-semibold leading-tight wrap-anywhere capitalize">
						{value}
					</dd>
				</div>
			))}
		</dl>
	);
}

function CharacterDossier({ record }: { record: CharacterRecord }) {
	const { sheet, system } = record;
	return (
		<aside
			aria-label={`Resumo de ${sheet.name}`}
			className={`relative isolate min-w-0 border-[9px] border-[color:var(--archive-paper,#b9a587)] [border-image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))_40_stretch] bg-[color:var(--archive-dossier,#29241e)] px-4 py-4 text-[color:var(--archive-photo-ink,#f4e8d4)] before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] before:bg-size-[100%_100%] before:bg-center before:opacity-90 `}
		>
			<div className="mb-4 flex flex-wrap items-start gap-3">
				<div className="min-w-0 flex-1 basis-36">
					<p className="font-mono text-xs font-semibold uppercase tracking-widest text-[#e6a093]">
						Personagem
					</p>
					<h3 className="mt-2 font-serif text-4xl font-semibold leading-none wrap-anywhere">
						{sheet.name}
					</h3>
					{sheet.description && (
						<p className="mt-3 font-serif text-lg leading-snug italic wrap-anywhere">
							{sheet.description}
						</p>
					)}
				</div>
				<CharacterArchivePortrait
					name={sheet.name}
					src={sheet.imageUrl}
					className="h-36 w-28 rounded-none border-[color:var(--archive-paper,#b9a587)]/70"
				/>
			</div>
			<Progression record={record} />
			<h4 className="mt-4 border-b border-[color:var(--archive-paper,#b9a587)]/55 pb-2 font-mono text-xs font-semibold uppercase tracking-widest">
				Informações
			</h4>
			<dl className="divide-y divide-[color:var(--archive-paper,#b9a587)]/35 text-sm [&>div]:grid [&>div]:grid-cols-[5rem_minmax(0,1fr)] [&>div]:gap-2 [&>div]:py-2.5 [&_dt]:font-mono [&_dt]:text-[10px] [&_dt]:uppercase [&_dt]:tracking-wider [&_dt]:text-[color:var(--archive-photo-muted,#d9c9b2)]">
				<div>
					<dt>Campanha</dt>
					<dd className="min-w-0">
						<CampaignLabel record={record} />
					</dd>
				</div>
				<div>
					<dt>Status</dt>
					<dd>
						<Status linked={!!sheet.campaignId} />
					</dd>
				</div>
				<div>
					<dt>Sistema</dt>
					<dd>{system?.name ?? "—"}</dd>
				</div>
			</dl>
			{sheet.background && (
				<div className="border-t border-[color:var(--archive-paper,#b9a587)]/55 pt-3">
					<h4 className="font-mono text-xs font-semibold uppercase tracking-widest">
						Resumo
					</h4>
					<p className="mt-2 font-serif text-lg italic leading-snug whitespace-pre-wrap wrap-anywhere">
						{sheet.background}
					</p>
				</div>
			)}
			<div className="mt-5 border-t border-[color:var(--archive-paper,#b9a587)]/55 pt-3">
				<Link
					to={`/characters/${sheet.id}`}
					className="flex min-h-11 items-center justify-between border border-[color:var(--archive-paper,#b9a587)]/80 px-4 font-serif text-lg font-semibold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2"
				>
					Abrir ficha <PiArrowRightThin aria-hidden="true" className="size-5" />
				</Link>
			</div>
		</aside>
	);
}

export function CharacterList({
	characters,
	systems,
	campaigns,
	filters,
}: {
	characters: CharacterSheet[];
	systems: RpgSystem[];
	campaigns: Campaign[];
	filters: ReactNode;
}) {
	const [selectedId, setSelectedId] = useState<string>();
	const options = useQuery({
		...queries.characterOptions,
		enabled: characters.some(
			(sheet) => sheet.systemData.kind === "ordem-paranormal",
		),
	});
	const records = [...characters]
		.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
		.map((sheet) => ({
			sheet,
			system: systems.find((system) => system.id === sheet.systemId),
			campaign: campaigns.find((campaign) => campaign.id === sheet.campaignId),
			options: options.data,
		}));
	const selected =
		records.find((record) => record.sheet.id === selectedId) ?? records[0];
	return (
		<section
			className={`grid min-w-0 items-start gap-4 ${selected ? "@min-[55rem]/characters:grid-cols-[minmax(0,1.65fr)_minmax(17rem,1fr)]" : ""}`}
		>
			<div className="min-w-0 @container">
				{filters}
				<h2 className="mb-3 flex flex-wrap items-center gap-3 border-b border-(--edge) pb-2 font-mono text-xs font-semibold uppercase tracking-[0.15em]">
					Personagens{" "}
					<span
						aria-live="polite"
						className="border-l border-(--edge) pl-3 text-(--muted)"
					>
						{characters.length}{" "}
						{characters.length === 1 ? "resultado" : "resultados"}
					</span>
				</h2>
				{selected ? (
					<ul className="space-y-3">
						{records.map((record) => (
							<CharacterRecordRow
								key={record.sheet.id}
								record={record}
								selected={record.sheet.id === selected.sheet.id}
								showMobileDetails={selectedId === record.sheet.id}
								onSelect={() =>
									setSelectedId(
										record.sheet.id === selectedId
											? undefined
											: record.sheet.id,
									)
								}
							/>
						))}
					</ul>
				) : (
					<RpgEmptyState title="Nenhuma ficha encontrada">
						<p>Ajuste os filtros ou dê vida a um novo personagem.</p>
						{can("sheets") && (
							<Link to="/characters/new" className="underline">
								Criar ficha
							</Link>
						)}
					</RpgEmptyState>
				)}
			</div>
			{selected && (
				<div className="hidden @min-[55rem]/characters:sticky @min-[55rem]/characters:top-14 @min-[55rem]/characters:block @min-[55rem]/characters:max-h-[calc(100dvh-4.5rem)] @min-[55rem]/characters:overflow-y-auto">
					<CharacterDossier record={selected} />
				</div>
			)}
		</section>
	);
}
