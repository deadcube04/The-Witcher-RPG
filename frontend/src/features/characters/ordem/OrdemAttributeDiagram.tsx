import { RpgAttributeNumber } from "@/components/primitives/RpgControls";
import { attributeFields } from "@/features/characters/ordem/fields";
import type { OrdemData } from "@/shared/contracts/character-sheet";

type Attributes = OrdemData["attributes"];

const positions = {
	agility: "col-start-3 row-start-1",
	strength: "col-start-1 row-start-2",
	intellect: "col-start-5 row-start-2",
	presence: "col-start-2 row-start-3",
	vigor: "col-start-4 row-start-3",
} satisfies Record<keyof Attributes, string>;

export function OrdemAttributeDiagram({
	value,
	onChange,
}: {
	value: Attributes;
	onChange?: (value: Attributes) => void;
}) {
	return (
		<section
			aria-labelledby="agent-sheet-attributes"
			className="relative mx-auto w-full max-w-88"
		>
			<div
				aria-hidden="true"
				className="pointer-events-none absolute inset-x-[18%] top-[14%] bottom-[11%] rounded-full border border-(--edge) before:absolute before:inset-3 before:rounded-full before:border before:border-(--edge)/60 before:content-['']"
			/>
			<h2
				id="agent-sheet-attributes"
				className="absolute top-[45%] left-1/2 z-10 -translate-x-1/2 bg-(--ink) px-2 py-1.5 font-serif text-[0.6875rem] font-bold tracking-wide text-(--surface) uppercase sm:text-xs"
			>
				Atributos
			</h2>
			<dl className="relative grid grid-cols-6 grid-rows-[5.625rem_5.625rem_6.25rem]">
				{attributeFields.map(({ key, label, abbreviation }) => (
					<div
						key={key}
						className={`relative isolate col-span-2 flex h-25 min-w-0 flex-col items-center justify-center text-center ${positions[key]}`}
					>
						<div
							aria-hidden="true"
							className="pointer-events-none absolute inset-0 -z-10 bg-(--ink) [clip-path:polygon(50%_0,96%_24%,96%_76%,50%_100%,4%_76%,4%_24%)] after:absolute after:inset-0.5 after:bg-(--surface) after:[clip-path:inherit] after:content-['']"
						/>
						<dt className="font-serif text-lg leading-none font-black">
							<abbr title={label} className="no-underline">
								{abbreviation}
							</abbr>
						</dt>
						<dd className="flex h-11 items-center justify-center">
							{onChange ? (
								<RpgAttributeNumber
									label={label}
									value={value[key]}
									onChange={(next) => onChange({ ...value, [key]: next })}
								/>
							) : (
								<span className="font-mono text-2xl font-semibold tabular-nums">
									{value[key]}
								</span>
							)}
						</dd>
					</div>
				))}
			</dl>
		</section>
	);
}
