import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { RpgButton } from "@/components/primitives/RpgControls";
import { CharacterInviteModal } from "@/features/characters/CharacterInviteModal";

export function NewCharacterAction() {
	const [open, setOpen] = useState(false);
	const navigate = useNavigate();
	return (
		<>
			<span className="[&>button]:rounded-none! [&>button]:border [&>button]:border-(--edge) [&>button]:font-serif! [&>button]:text-lg!">
				<RpgButton onClick={() => setOpen(true)}>Nova ficha</RpgButton>
			</span>
			<CharacterInviteModal
				open={open}
				onClose={() => setOpen(false)}
				onContinue={(campaign) => {
					setOpen(false);
					void navigate({
						to: "/characters/new",
						search: {
							campaignId: campaign?.id ?? "",
							systemId: campaign?.systemId ?? "",
							creation: "ready",
						},
					});
				}}
			/>
		</>
	);
}
