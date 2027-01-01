import { useEffect, useRef } from "react";

const DESKTOP_READINESS = "(min-width: 1024px) and (min-height: 700px)";
const FORM_CONTROL =
	"input, textarea, select, [contenteditable='true'], [role='combobox'], [role='listbox'], [role='slider'], [role='dialog'], .ant-select-dropdown";

function contentElement(event: Event, root: HTMLElement): Element | null {
	const target = event.target;
	return target instanceof Element &&
		root.contains(target) &&
		!target.closest(FORM_CONTROL)
		? target
		: null;
}

function scrollChain(target: Element, root: HTMLElement): HTMLElement[] {
	const results: HTMLElement[] = [];
	for (
		let node: Element | null = target;
		node && node !== root;
		node = node.parentElement
	) {
		if (
			node instanceof HTMLElement &&
			/auto|scroll|overlay/.test(getComputedStyle(node).overflowY)
		)
			results.push(node);
	}
	return results;
}

function available(element: HTMLElement, delta: number): number {
	const max = Math.max(0, element.scrollHeight - element.clientHeight);
	return delta > 0
		? Math.max(0, max - element.scrollTop)
		: Math.max(0, element.scrollTop);
}

function transfer(chain: HTMLElement[], delta: number): void {
	let remaining = delta;
	for (const scroller of chain) {
		if (Math.abs(remaining) < 0.01) break;
		const step =
			Math.sign(remaining) *
			Math.min(Math.abs(remaining), available(scroller, remaining));
		if (step === 0) continue;
		const previous = scroller.scrollTop;
		scroller.scrollTop = previous + step;
		// Preserve the fractional remainder rather than advancing the next pane
		// before this scroller has actually reached its physical boundary.
		remaining -= scroller.scrollTop - previous;
		if (available(scroller, remaining) > 0.75) break;
	}
}

function orderedChain(
	root: HTMLElement,
	inner: HTMLElement[],
	delta: number,
): HTMLElement[] {
	return delta > 0 ? [root, ...inner] : [...inner, root];
}

function shouldTransfer(
	root: HTMLElement,
	inner: HTMLElement[],
	delta: number,
): boolean {
	if (inner.length === 0 || available(root, delta) < 0.75) return false;
	if (delta > 0) return true;
	const innerRoom = inner.reduce(
		(sum, element) => sum + available(element, delta),
		0,
	);
	return innerRoom < Math.abs(delta);
}

/** The outer viewport scrolls only the natural identification band. Once it
 * reaches the bottom, the existing tab/list/detail scrollers take over. */
export function useReadinessScroll() {
	const viewport = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const root = viewport.current;
		if (!root) return;
		const desktop = window.matchMedia(DESKTOP_READINESS);
		const onWheel = (event: WheelEvent) => {
			if (
				!desktop.matches ||
				!event.cancelable ||
				event.ctrlKey ||
				event.metaKey ||
				event.deltaY === 0 ||
				Math.abs(event.deltaY) <= Math.abs(event.deltaX)
			)
				return;

			const target = contentElement(event, root);
			if (!target) return;
			const inner = scrollChain(target, root);
			const first = inner[0];
			const line = Number.parseFloat(getComputedStyle(target).lineHeight) || 16;
			const unit =
				event.deltaMode === 1
					? line
					: event.deltaMode === 2
						? (first?.clientHeight ?? root.clientHeight)
						: 1;
			const delta = event.deltaY * unit;
			if (!shouldTransfer(root, inner, delta)) return;
			event.preventDefault();
			transfer(orderedChain(root, inner, delta), delta);
		};

		const onKeyDown = (event: KeyboardEvent) => {
			if (
				!desktop.matches ||
				event.defaultPrevented ||
				event.ctrlKey ||
				event.metaKey ||
				event.altKey
			)
				return;
			const target = contentElement(event, root);
			if (!target || target.closest("button, a, [role='tab'], [role='button']"))
				return;
			const inner = scrollChain(target, root);
			const page = (inner[0]?.clientHeight ?? root.clientHeight) * 0.9;
			const delta =
				event.key === "PageDown"
					? page
					: event.key === "PageUp"
						? -page
						: event.key === "ArrowDown"
							? 40
							: event.key === "ArrowUp"
								? -40
								: 0;
			if (delta === 0 || !shouldTransfer(root, inner, delta)) return;
			event.preventDefault();
			transfer(orderedChain(root, inner, delta), delta);
		};

		root.addEventListener("wheel", onWheel, { passive: false, capture: true });
		root.addEventListener("keydown", onKeyDown);
		return () => {
			root.removeEventListener("wheel", onWheel, true);
			root.removeEventListener("keydown", onKeyDown);
		};
	}, []);

	return viewport;
}
