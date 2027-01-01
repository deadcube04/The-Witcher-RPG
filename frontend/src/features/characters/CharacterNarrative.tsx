import { RpgInput } from "@/components/primitives/RpgControls";
import type { CharacterInput } from "@/shared/contracts/character-sheet";

const fields = [
	{ key: "description", label: "Descrição" },
	{ key: "appearance", label: "Aparência" },
	{ key: "personality", label: "Personalidade" },
	{ key: "background", label: "Histórico" },
	{ key: "objective", label: "Objetivo" },
] as const;

export function CharacterNarrative({
	character,
	onChange,
	readiness = false,
}: {
	character: CharacterInput;
	onChange: (character: CharacterInput) => void;
	readiness?: boolean;
}) {
	if (readiness) {
		const renderField = (field: (typeof fields)[number], tall = false) => (
			<div
				key={field.key}
				className={tall ? "[&_textarea]:min-h-40!" : "[&_textarea]:min-h-20!"}
			>
				<RpgInput
					label={field.label}
					multiline
					value={character[field.key]}
					onChange={(value) => onChange({ ...character, [field.key]: value })}
				/>
			</div>
		);
		return (
			<section
				aria-label="História do agente"
				className="@container relative isolate min-w-0 border-2 border-(--edge) bg-(--surface) p-4 sm:p-5 before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[image:var(--archive-paper-image,url('/textures/nexus-archive-paper.webp'))] before:bg-cover before:opacity-20 before:mix-blend-soft-light"
			>
				<h2 className="border-b-2 border-(--edge) pb-3 font-serif text-3xl font-semibold leading-none">
					História do agente
				</h2>
				<div className="mt-4 grid gap-4 @min-[42rem]:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] [&_label]:font-serif [&_label]:text-xl [&_textarea]:rounded-sm! [&_textarea]:border-(--edge)! [&_textarea]:bg-(--canvas)! [&_textarea]:font-serif! [&_textarea]:text-lg! [&_textarea]:italic">
					<div className="min-w-0 space-y-3">
						{fields.slice(0, 3).map((field) => renderField(field))}
					</div>
					<div className="min-w-0 space-y-3 @min-[42rem]:border-l @min-[42rem]:border-(--edge) @min-[42rem]:pl-4">
						{fields
							.slice(3)
							.map((field) => renderField(field, field.key === "background"))}
					</div>
				</div>
			</section>
		);
	}
	return (
		<section className="space-y-4">
			<h2 className="text-xl font-semibold">História do personagem</h2>
			<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
				{fields.map((field) => (
					<RpgInput
						key={field.key}
						label={field.label}
						multiline
						value={character[field.key]}
						onChange={(value) => onChange({ ...character, [field.key]: value })}
					/>
				))}
			</div>
		</section>
	);
}
