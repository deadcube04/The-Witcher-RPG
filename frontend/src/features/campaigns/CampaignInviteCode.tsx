import { useState } from "react";
import { RpgButton } from "@/components/primitives/RpgControls";

export function CampaignInviteCode({ code }: { code: string }) {
	const [revealed, setRevealed] = useState(false);
	const [copy, setCopy] = useState<"idle" | "copied" | "error">("idle");
	return (
		<section
			aria-label="Convite da campanha"
			className="flex flex-wrap items-center justify-between gap-5 border-y border-(--edge) py-5"
		>
			<div className="min-w-0">
				<h2 className="font-semibold">Código de convite</h2>
				<p className="mt-1 text-sm text-(--muted)">
					Compartilhe com os jogadores para vincular suas fichas.
				</p>
				<p
					className="mt-3 break-all font-mono text-base tracking-wide"
					aria-label={
						revealed ? "Código de convite" : "Código de convite oculto"
					}
				>
					{revealed ? code : "•••• •••• •••• ••••"}
				</p>
			</div>
			<div className="flex flex-wrap gap-2">
				<RpgButton secondary onClick={() => setRevealed((value) => !value)}>
					{revealed ? "Ocultar código" : "Revelar código"}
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
					Copiar código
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
