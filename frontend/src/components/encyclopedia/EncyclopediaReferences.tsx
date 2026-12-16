import type { EncyclopediaReference } from "@/shared/contracts/encyclopedia";
export function EncyclopediaReferences({
	references,
}: {
	references: EncyclopediaReference[];
}) {
	if (references.length === 0) return null;
	return (
		<ul
			aria-label="Referências"
			className="mt-3 space-y-1 text-xs leading-5 text-(--muted)"
		>
			{references.map((reference, index) => (
				<li key={index}>
					{[
						reference.supplement?.name,
						reference.pageStart !== null
							? `p. ${reference.pageStart}${reference.pageEnd !== null && reference.pageEnd !== reference.pageStart ? `–${reference.pageEnd}` : ""}`
							: null,
						reference.sourceRef,
					]
						.filter(Boolean)
						.join(" · ")}
				</li>
			))}
		</ul>
	);
}
