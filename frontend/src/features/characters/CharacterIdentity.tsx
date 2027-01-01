import type { ReactNode } from "react";
import { PhotoField } from "@/features/media/PhotoField";
import { CharacterArchivePortrait } from "@/features/characters/CharacterArchivePortrait";
import { RpgInput } from "@/components/primitives/RpgControls";
import type { CharacterInput } from "@/shared/contracts/character-sheet";

export function CharacterIdentity({
	character,
	campaignReference,
	readiness = false,
	onChange,
}: {
	character: CharacterInput;
	campaignReference: ReactNode;
	readiness?: boolean;
	onChange: (character: CharacterInput) => void;
}) {
	const paper = character.systemData.kind === "ordem-paranormal";
	const photo = (
		<PhotoField
			compact
			purpose="character"
			value={character.imageUrl}
			onChange={(imageUrl) => onChange({ ...character, imageUrl })}
		/>
	);
	return (
		<section
			aria-label="Identidade do personagem"
			className={
				readiness
					? "grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 [&_label]:font-mono [&_label]:text-[10px] [&_label]:uppercase [&_label]:tracking-wider [&_label]:text-(--accent) [&_input]:font-serif! [&_input]:text-[clamp(1.15rem,2vw,2rem)]! [&_input]:font-semibold!"
					: paper
						? "grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 sm:gap-4"
						: "grid min-w-0 gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center"
			}
		>
			{readiness ? (
				<div className="group relative min-w-0 [&>section>button]:size-[4rem]! [&>section>button]:rounded-none! [&>section>button]:border [&>section>button]:border-(--edge) sm:[&>section>button]:size-[4.75rem]! [&_img]:object-cover!">
					{photo}
					{!character.imageUrl && (
						<CharacterArchivePortrait
							name={character.name}
							className="pointer-events-none absolute top-0 left-0 size-[4rem] rounded-none group-hover:opacity-0 group-focus-within:opacity-0 sm:size-[4.75rem]"
						/>
					)}
				</div>
			) : (
				photo
			)}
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
