import { Link } from "@tanstack/react-router";
import { PiCaretRightThin } from "react-icons/pi";
import { ArchiveImagePlaceholder, Portrait } from "@/components/media/RpgImage";
import type { Summary } from "@/shared/api/access";

export function CampaignRosterList({
	items,
	campaign,
}: {
	items: Summary[];
	campaign: string;
}) {
	if (!items.length)
		return (
			<p className="border border-dashed border-(--edge) px-4 py-5 font-serif text-lg italic text-(--muted)">
				Nenhuma ficha encontrada.
			</p>
		);
	return (
		<ul className="divide-y divide-(--edge)/70 border border-(--edge)/70 bg-(--surface)/60">
			{items.map((sheet) => (
				<li key={sheet.id}>
					<Link
						to={`/campaigns/${campaign}/characters/${sheet.id}`}
						className="group flex min-h-[4.5rem] flex-wrap items-center gap-3 px-3 py-2 hover:bg-(--surface-raised) focus-visible:outline-2"
					>
						<Portrait
							src={sheet.imageUrl}
							name={sheet.name}
							fallback={<ArchiveImagePlaceholder />}
							className="size-14 border border-(--edge) rounded-none!"
						/>
						<div className="min-w-36 flex-1 wrap-anywhere">
							<h3 className="font-serif text-2xl font-semibold leading-tight group-hover:text-(--accent)">
								{sheet.name}
							</h3>
							<p className="font-serif text-base text-(--muted)">
								{sheet.npc ? "NPC" : sheet.owner} · {sheet.system}
							</p>
						</div>
						<span className="ml-auto flex shrink-0 items-center gap-2 border-l border-(--edge)/70 pl-3 font-mono text-xs text-(--muted)">
							<span className="hidden sm:inline">
								Atualizada em
								<br />
								<time dateTime={sheet.updatedAt}>
									{new Date(sheet.updatedAt).toLocaleDateString("pt-BR")}
								</time>
							</span>
							<PiCaretRightThin
								aria-hidden="true"
								className="size-6 text-(--ink)"
							/>
							<span className="sr-only">Abrir e editar</span>
						</span>
					</Link>
				</li>
			))}
		</ul>
	);
}
