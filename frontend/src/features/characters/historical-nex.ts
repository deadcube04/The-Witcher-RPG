export function meetsHistoricalNex(
	prerequisite: string | null | undefined,
	toNex: number,
	toLevel: number | null,
	milestone: number,
): boolean {
	const actualNex = toLevel === null ? Math.min(toNex, milestone) : toNex;
	return (prerequisite ?? "").split(/[,;]/).every((segment) => {
		if (/\bou\b/i.test(segment)) return true;
		return [...segment.matchAll(/\bnex\s*(\d{1,3})\s*%/gi)].every(
			(match) => Number(match[1]) <= actualNex,
		);
	});
}
