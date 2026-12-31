import { MediaFrame } from "@/components/layout/ArchiveSurface";
import type { RpgSystem } from "@/shared/contracts/rpg-system";
import {
	campaignArt,
	campaignPaperFrame,
} from "@/features/campaigns/campaign-visuals";

export function CampaignPreview({
	name,
	description,
	system,
	coverUrl,
}: {
	name: string;
	description: string;
	system?: RpgSystem;
	coverUrl: string;
}) {
	return (
		<MediaFrame
			src={coverUrl || campaignArt(system?.slug)}
			alt={
				coverUrl
					? "Prévia da capa da campanha"
					: "Ilustração do sistema, sem capa"
			}
			tone={coverUrl ? "photo" : "archive"}
			className={`rounded-none! min-h-64 ${campaignPaperFrame}`}
		>
			<div className="flex min-h-64 flex-col justify-between p-6">
				<span className="self-start bg-[color:var(--archive-label,#ac9677)] bg-[url('/textures/archive-grain.svg')] bg-blend-multiply px-3 py-1 font-mono text-xs font-semibold tracking-wide text-[color:var(--archive-label-ink,#151311)]">
					{system?.name ?? "Escolha um sistema"} /{" "}
					{coverUrl ? "Prévia da campanha" : "Ilustração do sistema · sem capa"}
				</span>
				<div>
					<h2 className="font-serif text-4xl font-semibold leading-none text-[color:var(--archive-photo-ink,#f1e2c9)] wrap-anywhere">
						{name.trim() || "Uma história sem título"}
					</h2>
					<p className="mt-3 line-clamp-3 font-serif text-lg italic leading-snug text-[color:var(--archive-photo-ink,#f1e2c9)]">
						{description.trim() || "Uma história ainda por escrever."}
					</p>
				</div>
			</div>
		</MediaFrame>
	);
}
