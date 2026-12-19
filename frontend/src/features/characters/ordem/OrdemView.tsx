import { RpgResourceBar } from "@/components/data-display/RpgResourceBar";
import type { SheetViewProps } from "@/features/characters/registry";
import { OrdemAttributeDiagram } from "@/features/characters/ordem/OrdemAttributeDiagram";

const resourceFields = [
	{ key: "health", label: "Vida", abbreviation: "PV", tone: "health" },
	{ key: "sanity", label: "Sanidade", abbreviation: "SAN", tone: "sanity" },
	{ key: "effort", label: "Esforço", abbreviation: "PE", tone: "effort" },
	{
		key: "determination",
		label: "Determinação",
		abbreviation: "PD",
		tone: "effort",
	},
] as const;

export function OrdemView({ value, onChange }: SheetViewProps) {
	if (value.kind !== "ordem-paranormal") return null;
	const fields = resourceFields.filter(({ key }) =>
		value.resources.determination
			? key === "health" || key === "determination"
			: key !== "determination",
	);

	return (
		<div className="grid min-w-0 gap-4 border-t border-(--edge) pt-4">
			<OrdemAttributeDiagram
				value={value.attributes}
				onChange={
					onChange
						? (attributes) => onChange({ ...value, attributes })
						: undefined
				}
			/>
			<section
				aria-label="Recursos"
				className="grid min-w-0 gap-2 @min-[38rem]:@max-[56rem]:grid-cols-3"
			>
				{fields.map(({ key, label, abbreviation, tone }) => {
					const resource = value.resources[key];
					if (!resource) return null;
					return (
						<RpgResourceBar
							key={key}
							label={label}
							abbreviation={abbreviation}
							tone={tone}
							current={resource.current}
							maximum={resource.maximum}
							temporary={resource.temporary}
							editable={Boolean(onChange)}
							onChange={
								onChange
									? (next) =>
											onChange({
												...value,
												resources: {
													...value.resources,
													[key]: {
														...resource,
														...next,
														maxAdjustment: next.maximum - resource.baseMaximum,
													},
												},
											})
									: undefined
							}
						/>
					);
				})}
			</section>
		</div>
	);
}
