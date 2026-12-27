import type { OrdemData } from "@/shared/contracts/character-sheet";

export const initialAttributePoints = 4;
export const initialAttributeHelp =
	"Todos os atributos começam em 1. Distribua 4 pontos entre eles, gastando 1 ponto por aumento. Você pode reduzir um único atributo de 1 para 0 para receber 1 ponto adicional, totalizando 5 pontos para distribuir. Nenhum atributo pode ultrapassar 3, e apenas um pode ficar em 0. Após criar a ficha, você poderá editar os atributos livremente.";

export function remainingAttributePoints(
	attributes: OrdemData["attributes"],
): number {
	return (
		initialAttributePoints -
		Object.values(attributes).reduce((sum, value) => sum + value - 1, 0)
	);
}
export function validInitialAttributes(
	attributes: OrdemData["attributes"],
): boolean {
	return (
		Object.values(attributes).every(
			(value) => Number.isInteger(value) && value >= 0 && value <= 3,
		) &&
		Object.values(attributes).filter((value) => value === 0).length <= 1 &&
		remainingAttributePoints(attributes) === 0
	);
}
