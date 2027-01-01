import { RpgResourceBar } from "@/components/data-display/RpgResourceBar";
import type { SheetViewProps } from "@/features/characters/registry";
import { OrdemAttributeDiagram } from "@/features/characters/ordem/OrdemAttributeDiagram";
import { sheetResources } from "@/features/characters/ordem/fields";

export function OrdemView({
	value,
	onChange,
	npc,
	readiness = false,
}: SheetViewProps & { readiness?: boolean }) {
	if (value.kind !== "ordem-paranormal") return null;
	const fields = sheetResources.filter(({ key }) =>
		value.resources.determination
			? key === "health" || key === "determination"
			: key !== "determination",
	);

	const attributes = (
		<OrdemAttributeDiagram
			maximum={npc ? 99 : 5}
			variant={readiness ? "readiness" : "sheet"}
			value={value.attributes}
			onChange={
				onChange
					? (attributes) => onChange({ ...value, attributes })
					: undefined
			}
		/>
	);
	const resources = (
		<section
			aria-label="Recursos"
			className={
				readiness
					? `grid min-w-0 gap-2 ${fields.length === 2 ? "@min-[29rem]:grid-cols-2" : "@min-[40rem]:grid-cols-3"}`
					: "grid min-w-0 gap-2 @min-[38rem]:@max-[56rem]:grid-cols-3"
			}
		>
			{fields.map(({ key, label, abbreviation, tone }) => {
				const resource = value.resources[key];
				if (!resource) return null;
				return (
					<div
						key={key}
						className={
							readiness
								? "min-w-0 @min-[29rem]:border-r @min-[29rem]:border-(--edge)/55 @min-[29rem]:pr-2 last:border-r-0 last:pr-0"
								: undefined
						}
					>
						<RpgResourceBar
							label={label}
							abbreviation={abbreviation}
							tone={tone}
							current={resource.current}
							maximum={resource.maximum}
							temporary={resource.temporary}
							editable={Boolean(onChange)}
							readiness={readiness}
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
					</div>
				);
			})}
		</section>
	);

	return readiness ? (
		<div
			className={`grid min-w-0 items-center gap-3 ${fields.length === 2 ? "@min-[47rem]:grid-cols-[minmax(0,1.7fr)_minmax(15rem,1fr)]" : "@min-[58rem]:grid-cols-[minmax(0,2.4fr)_minmax(15rem,1fr)]"}`}
		>
			{resources}
			<div
				className={`min-w-0 border-t border-(--edge)/65 pt-2 ${fields.length === 2 ? "@min-[47rem]:border-t-0 @min-[47rem]:border-l @min-[47rem]:pl-3 @min-[47rem]:pt-0" : "@min-[58rem]:border-t-0 @min-[58rem]:border-l @min-[58rem]:pl-3 @min-[58rem]:pt-0"}`}
			>
				{attributes}
			</div>
		</div>
	) : (
		<div className="grid min-w-0 gap-4 border-t border-(--edge) pt-4">
			{attributes}
			{resources}
		</div>
	);
}
