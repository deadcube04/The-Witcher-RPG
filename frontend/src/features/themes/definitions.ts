import type { ThemeId } from "@/shared/contracts/preferences";

export type ArchiveArtwork = { paper: string; hero: string; header: string };

export type ThemeDefinition = {
	id: ThemeId;
	name: string;
	description: string;
	mode?: "light" | "dark";
	archiveArtwork?: ArchiveArtwork;
	classes: string;
	decoration: string;
	mark: string;
	duration: number;
	offset: number;
	palette: {
		accent: string;
		canvas: string;
		surface: string;
		surfaceRaised: string;
		ink: string;
		muted: string;
		edge: string;
		danger: string;
		success: string;
	};
};
export type ResolvedTheme = Omit<ThemeDefinition, "id"> & {
	id: ThemeId | "neutral";
};
export const defaultTheme = {
	id: "neutral",
	name: "Arquivo",
	description: "Uma base digital para qualquer história.",
	classes:
		"[--accent:#ffc078] [--media-accent:#ffc078] [--canvas:#111216] [--panel:#1b1c21] [--surface:#1b1c21] [--surface-raised:#282930] [--ink:#faf5ed] [--muted:#bcb8b3] [--edge:#45454d] [--danger:#ff8178] [--success:#a8f58b] [--shadow:#02050699] [--scrim:#071014] [scrollbar-color:var(--edge)_var(--canvas)] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-3 [&::-webkit-scrollbar-track]:bg-(--canvas) [&::-webkit-scrollbar-thumb]:bg-(--edge) [&::-webkit-scrollbar-thumb:hover]:bg-(--accent) [--on-accent:var(--canvas)] font-sans",
	decoration:
		"border border-dashed border-(--accent) shadow-[6px_6px_0_#335967] bg-[linear-gradient(#33596733_1px,transparent_1px),linear-gradient(90deg,#33596733_1px,transparent_1px)] bg-size-[24px_24px]",
	mark: "00 / LOCAL",
	duration: 0.2,
	offset: 6,
	palette: {
		accent: "#ffc078",
		canvas: "#111216",
		surface: "#1b1c21",
		surfaceRaised: "#282930",
		ink: "#faf5ed",
		muted: "#bcb8b3",
		edge: "#45454d",
		danger: "#ff8178",
		success: "#a8f58b",
	},
} satisfies ResolvedTheme;
export const nexusDark = {
	id: "nexus",
	name: "NEXUS Escuro",
	mode: "dark",
	description:
		"Grafite e prata, com azul elétrico para conectar suas histórias.",
	classes:
		"[--accent:#78a9ff] [--media-accent:#78a9ff] [--canvas:#0f1117] [--panel:#181c26] [--surface:#181c26] [--surface-raised:#222838] [--ink:#f0f2f8] [--muted:#b1b8c9] [--edge:#59647b] [--danger:#ff9a9f] [--success:#83d7ad] [--shadow:#090b1226] [--scrim:#0f1117] [--on-accent:#0f1117] [color-scheme:dark] [scrollbar-color:var(--edge)_var(--canvas)] [scrollbar-width:thin] font-sans",
	decoration:
		"border border-(--edge)/50 rounded-2xl bg-[radial-gradient(ellipse_at_top_right,#8b5cf614,transparent_65%)]",
	mark: "NEXUS",
	duration: 0.2,
	offset: 6,
	palette: {
		accent: "#78a9ff",
		canvas: "#0f1117",
		surface: "#181c26",
		surfaceRaised: "#222838",
		ink: "#f0f2f8",
		muted: "#b1b8c9",
		edge: "#59647b",
		danger: "#ff9a9f",
		success: "#83d7ad",
	},
} satisfies ResolvedTheme;
export const nexusArchiveDark = {
	...nexusDark,
	archiveArtwork: {
		paper: "/textures/nexus-archive-paper.webp",
		hero: "/textures/nexus-archive-hero.webp",
		header: "/textures/nexus-archive-header.webp",
	},
	classes:
		"[--accent:#de7666] [--media-accent:#f0c2a2] [--archive-action:#9c4236] [--archive-action-ink:#fff4df] [--canvas:#111110] [--panel:#1c1b19] [--surface:#1c1b19] [--surface-raised:#2c2821] [--ink:#f1e2c9] [--muted:#c8baa6] [--edge:#80715e] [--archive-paper:#b7a186] [--archive-paper-image:url('/textures/nexus-archive-paper.webp')] [--archive-hero-image:url('/textures/nexus-archive-hero.webp')] [--archive-header-image:url('/textures/nexus-archive-header.webp')] [--danger:#ff9a8c] [--success:#afc99f] [--shadow:#08060466] [--scrim:#14110f] [--on-accent:#21130f] [color-scheme:dark] [scrollbar-color:var(--edge)_var(--canvas)] [scrollbar-width:thin] font-sans",
	palette: {
		accent: "#de7666",
		canvas: "#111110",
		surface: "#1c1b19",
		surfaceRaised: "#2c2821",
		ink: "#f1e2c9",
		muted: "#c8baa6",
		edge: "#80715e",
		danger: "#ff9a8c",
		success: "#afc99f",
	},
} satisfies ResolvedTheme;

export const themes: ThemeDefinition[] = [
	{
		...nexusArchiveDark,
		id: "ordem-sangue",
		name: "Sangue",
		description:
			"O impulso precede a razão. Papel escuro, tinta vermelha e marfim.",
		mark: "I / PULSO",
		duration: 0.16,
		offset: 14,
	},
	{
		id: "ordem-morte",
		mode: "dark",
		archiveArtwork: {
			paper: "/textures/ordem-morte-paper.webp",
			hero: "/textures/ordem-morte-hero.webp",
			header: "/textures/ordem-morte-header.webp",
		},
		name: "Morte",
		description: "O tempo consome tudo. Camadas, vestígios e espirais.",
		classes:
			"[--accent:#c2c0b4] [--media-accent:#d1cfc1] [--canvas:#10110f] [--panel:#1b1d1b] [--surface:#1b1d1b] [--surface-raised:#282b28] [--ink:#e8e7dc] [--muted:#b3b4aa] [--edge:#777971] [--danger:#e27d72] [--success:#b8cf9b] [--shadow:#05060599] [--scrim:#0f100e] [--on-accent:var(--canvas)] [--archive-action:#54594f] [--archive-action-ink:#f4f2e9] [--archive-paper:#9b9a8f] [--archive-label:#a9a99a] [--archive-label-ink:#10110f] [--archive-dossier:#242623] [--archive-photo-ink:#eeeede] [--archive-photo-muted:#c5c7bb] [--archive-paper-image:url('/textures/ordem-morte-paper.webp')] [--archive-hero-image:url('/textures/ordem-morte-hero.webp')] [--archive-header-image:url('/textures/ordem-morte-header.webp')] [color-scheme:dark] [scrollbar-color:var(--edge)_var(--canvas)] [scrollbar-width:thin] font-sans",
		decoration:
			"border border-(--edge) bg-[image:var(--archive-paper-image)] bg-cover bg-center bg-blend-soft-light",
		mark: "II / VESTÍGIO",
		duration: 0.55,
		offset: 3,
		palette: {
			accent: "#c2c0b4",
			canvas: "#10110f",
			surface: "#1b1d1b",
			surfaceRaised: "#282b28",
			ink: "#e8e7dc",
			muted: "#b3b4aa",
			edge: "#777971",
			danger: "#e27d72",
			success: "#b8cf9b",
		},
	},
	{
		id: "ordem-conhecimento",
		mode: "dark",
		archiveArtwork: {
			paper: "/textures/ordem-conhecimento-paper.webp",
			hero: "/textures/ordem-conhecimento-hero.webp",
			header: "/textures/ordem-conhecimento-header.webp",
		},
		name: "Conhecimento",
		description:
			"Todo registro guarda um segredo. Documentos, margens e sinais.",
		classes:
			"[--accent:#f0c66c] [--media-accent:#eed296] [--canvas:#17130b] [--panel:#272016] [--surface:#272016] [--surface-raised:#392c19] [--ink:#f5ebd2] [--muted:#c5b38e] [--edge:#94723e] [--danger:#e98274] [--success:#bed795] [--shadow:#08060399] [--scrim:#151007] [--on-accent:var(--canvas)] [--archive-action:#876220] [--archive-action-ink:#fff3d2] [--archive-paper:#bd9b5d] [--archive-label:#c5a65f] [--archive-label-ink:#17130b] [--archive-dossier:#302719] [--archive-photo-ink:#fff0cf] [--archive-photo-muted:#e1c98c] [--archive-paper-image:url('/textures/ordem-conhecimento-paper.webp')] [--archive-hero-image:url('/textures/ordem-conhecimento-hero.webp')] [--archive-header-image:url('/textures/ordem-conhecimento-header.webp')] [color-scheme:dark] [scrollbar-color:var(--edge)_var(--canvas)] [scrollbar-width:thin] font-sans",
		decoration:
			"border border-(--edge) bg-[image:var(--archive-paper-image)] bg-cover bg-center bg-blend-soft-light",
		mark: "III / ARQUIVO",
		duration: 0.24,
		offset: 0,
		palette: {
			accent: "#f0c66c",
			canvas: "#17130b",
			surface: "#272016",
			surfaceRaised: "#392c19",
			ink: "#f5ebd2",
			muted: "#c5b38e",
			edge: "#94723e",
			danger: "#e98274",
			success: "#bed795",
		},
	},
	{
		id: "ordem-energia",
		mode: "dark",
		archiveArtwork: {
			paper: "/textures/ordem-energia-paper.webp",
			hero: "/textures/ordem-energia-hero.webp",
			header: "/textures/ordem-energia-header.webp",
		},
		name: "Energia",
		description:
			"Nada permanece estável. Sinais digitais e deslocamentos precisos.",
		classes:
			"[--accent:#d6a1ff] [--media-accent:#8edce6] [--canvas:#120b19] [--panel:#25182e] [--surface:#25182e] [--surface-raised:#382443] [--ink:#f1e6fb] [--muted:#bdaacb] [--edge:#a17bb6] [--danger:#ff7b8d] [--success:#a9da9b] [--shadow:#08040d99] [--scrim:#0e0914] [--on-accent:var(--canvas)] [--archive-action:#684194] [--archive-action-ink:#fff3ff] [--archive-paper:#a28bbd] [--archive-label:#a99bd0] [--archive-label-ink:#120b19] [--archive-dossier:#282032] [--archive-photo-ink:#f5eaff] [--archive-photo-muted:#d9c9ec] [--archive-paper-image:url('/textures/ordem-energia-paper.webp')] [--archive-hero-image:url('/textures/ordem-energia-hero.webp')] [--archive-header-image:url('/textures/ordem-energia-header.webp')] [color-scheme:dark] [scrollbar-color:var(--edge)_var(--canvas)] [scrollbar-width:thin] font-sans",
		decoration:
			"border border-(--edge) bg-[image:var(--archive-paper-image)] bg-cover bg-center bg-blend-soft-light",
		mark: "IV / SINAL",
		duration: 0.12,
		offset: 6,
		palette: {
			accent: "#d6a1ff",
			canvas: "#120b19",
			surface: "#25182e",
			surfaceRaised: "#382443",
			ink: "#f1e6fb",
			muted: "#bdaacb",
			edge: "#a17bb6",
			danger: "#ff7b8d",
			success: "#a9da9b",
		},
	},
	{
		id: "ordem-medo",
		mode: "dark",
		archiveArtwork: {
			paper: "/textures/ordem-medo-paper.webp",
			hero: "/textures/ordem-medo-hero.webp",
			header: "/textures/ordem-medo-header.webp",
		},
		name: "Medo",
		description: "O que você não vê também está aqui. Silêncio e espaço.",
		classes:
			"[--accent:#e2e8ee] [--media-accent:#d9e4ec] [--canvas:#0d0f12] [--panel:#1a1d21] [--surface:#1a1d21] [--surface-raised:#292e34] [--ink:#f3f5f7] [--muted:#b9c1c9] [--edge:#747e88] [--danger:#ef9292] [--success:#b3d29f] [--shadow:#03040599] [--scrim:#090a0d] [--on-accent:var(--canvas)] [--archive-action:#4b5660] [--archive-action-ink:#f9fbfd] [--archive-paper:#a5b0bb] [--archive-label:#bbc5cd] [--archive-label-ink:#0d0f12] [--archive-dossier:#22262b] [--archive-photo-ink:#f4f7fa] [--archive-photo-muted:#ced6de] [--archive-paper-image:url('/textures/ordem-medo-paper.webp')] [--archive-hero-image:url('/textures/ordem-medo-hero.webp')] [--archive-header-image:url('/textures/ordem-medo-header.webp')] [color-scheme:dark] [scrollbar-color:var(--edge)_var(--canvas)] [scrollbar-width:thin] font-sans",
		decoration:
			"border border-(--edge) bg-[image:var(--archive-paper-image)] bg-cover bg-center bg-blend-soft-light",
		mark: "V / AUSÊNCIA",
		duration: 0.7,
		offset: 0,
		palette: {
			accent: "#e2e8ee",
			canvas: "#0d0f12",
			surface: "#1a1d21",
			surfaceRaised: "#292e34",
			ink: "#f3f5f7",
			muted: "#b9c1c9",
			edge: "#747e88",
			danger: "#ef9292",
			success: "#b3d29f",
		},
	},
];
export const nexusLight = {
	...nexusDark,
	name: "NEXUS Claro",
	mode: "light",
	description:
		"Superfícies claras, prata e detalhes celestiais para suas histórias.",
	classes:
		"[--accent:#245bc0] [--media-accent:#78a9ff] [--canvas:#f5f6fa] [--panel:#fcfcfe] [--surface:#fcfcfe] [--surface-raised:#e9edf5] [--ink:#0f1117] [--muted:#535e73] [--edge:#818a9e] [--danger:#b32940] [--success:#216841] [--shadow:#2533500d] [--scrim:#0f1117] [--on-accent:#fcfcfe] [color-scheme:light] [scrollbar-color:var(--edge)_var(--canvas)] [scrollbar-width:thin] font-sans",
	palette: {
		accent: "#245bc0",
		canvas: "#f5f6fa",
		surface: "#fcfcfe",
		surfaceRaised: "#e9edf5",
		ink: "#0f1117",
		muted: "#535e73",
		edge: "#818a9e",
		danger: "#b32940",
		success: "#216841",
	},
} satisfies ResolvedTheme;

export function resolveTheme(
	id: ThemeId | null,
	mode: "light" | "dark" = "dark",
): ResolvedTheme {
	if (id === "nexus") return mode === "light" ? nexusLight : nexusDark;
	if (id === null) return defaultTheme;
	const theme = themes.find((entry) => entry.id === id);
	if (!theme) throw new Error("Tema padrão indisponível");
	return theme;
}
