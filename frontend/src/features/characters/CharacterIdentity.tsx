import type { ReactNode } from "react";
import { PhotoField } from "@/features/media/PhotoField";
import { RpgInput } from "@/components/primitives/RpgControls";
import type { CharacterInput } from "@/shared/contracts/character-sheet";

export function CharacterIdentity({
	character,
	campaignReference,
	onChange,
}: {
	character: CharacterInput;
	campaignReference: ReactNode;
	onChange: (character: CharacterInput) => void;
}) {
	const paper = character.systemData.kind === "ordem-paranormal";
	return (
		<section
			aria-label="Identidade do personagem"
			className={
				paper
					? "grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 sm:gap-4"
					: "grid min-w-0 gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center"
			}
		>
			<PhotoField
				compact
				purpose="character"
				value={character.imageUrl}
				onChange={(imageUrl) => onChange({ ...character, imageUrl })}
			/>
			<div className="min-w-0 space-y-2">
				<div className={paper ? undefined : "max-w-xs"}>
					<RpgInput
						appearance={paper ? "paper-title" : undefined}
						label="Nome do personagem"
						labelAccessory={
							campaignReference && (
								<span className="truncate font-mono text-[11px] uppercase tracking-[0.12em] text-(--accent)">
									{campaignReference}
								</span>
							)
						}
						value={character.name}
						onChange={(name) => onChange({ ...character, name })}
					/>
				</div>
			</div>
		</section>
	);
}
