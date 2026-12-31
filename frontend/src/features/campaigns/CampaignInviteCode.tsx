import { useState } from "react";
import { PiCopyThin, PiEyeThin, PiEyeSlashThin } from "react-icons/pi";
import { campaignSectionLabel } from "@/features/campaigns/campaign-visuals";
import { RpgButton } from "@/components/primitives/RpgControls";

export function CampaignInviteCode({ code }: { code: string }) {
	const [revealed, setRevealed] = useState(false);
	const [copy, setCopy] = useState<"idle" | "copied" | "error">("idle");
	return (
		<section
			aria-label="Convite da campanha"
			className="space-y-3 border-y border-(--edge) py-3"
		>
			<div className="min-w-0">
				<h2 className={`border-b border-(--edge) pb-2 ${campaignSectionLabel}`}>
					Código de convite
				</h2>
				<p className="mt-2 font-serif text-lg italic text-(--muted)">
					Compartilhe com os jogadores para vincular suas fichas.
				</p>
				<p
					className="mt-3 border border-(--edge) bg-(--surface-raised) p-3 break-all font-mono text-base tracking-wide"
					aria-label={
						revealed ? "Código de convite" : "Código de convite oculto"
					}
				>
					{revealed ? code : "•••• •••• •••• ••••"}
				</p>
			</div>
			<div className="flex flex-wrap gap-2">
				<RpgButton secondary onClick={() => setRevealed((value) => !value)}>
					<span className="inline-flex items-center gap-2">
						{revealed ? (
							<PiEyeSlashThin className="size-5" aria-hidden="true" />
						) : (
							<PiEyeThin className="size-5" aria-hidden="true" />
						)}
						{revealed ? "Ocultar código" : "Revelar código"}
					</span>
				</RpgButton>
				<RpgButton
					secondary
					onClick={() => {
						void navigator.clipboard
							.writeText(code)
							.then(() => setCopy("copied"))
							.catch(() => setCopy("error"));
					}}
				>
					<span className="inline-flex items-center gap-2">
						<PiCopyThin className="size-5" aria-hidden="true" />
						Copiar código
					</span>
				</RpgButton>
			</div>
			<p role="status" className="w-full text-sm text-(--muted)">
				{copy === "copied"
					? "Código copiado."
					: copy === "error"
						? "Não foi possível copiar. Revele o código e copie manualmente."
						: "O código fica oculto até você escolher revelar."}
			</p>
		</section>
	);
}
