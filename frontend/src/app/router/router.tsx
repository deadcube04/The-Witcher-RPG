import { allowed, client, sessionQuery } from "@/shared/api/access";
import {
	createRootRoute,
	createRoute,
	createRouter,
	Link,
	lazyRouteComponent,
	notFound,
	redirect,
	type RouteComponent,
	type RouterHistory,
} from "@tanstack/react-router";
import {
	SessionLayout,
	LoginPage,
	ForbiddenPage,
} from "@/features/access/AccessPages";
new BroadcastChannel("nexus-account").addEventListener("message", () =>
	location.replace("/login"),
);
import { RpgSkeleton } from "@/components/feedback/RemoteState";
import { combatSearch } from "@/shared/contracts/combat";
import { HomePage } from "@/features/home/HomePage";
import { idSchema } from "@/shared/contracts/common";
import { encyclopediaSearchSchema } from "@/shared/contracts/encyclopedia";
import { bestiaryIdSchema } from "@/shared/contracts/bestiary";

const ClassesPage = lazyRouteComponent(
	() => import("@/features/classes/ClassesPage"),
	"ClassesPage",
);
const classesPath = "/encyclopedia/classes/{-$classId}";
const EncyclopediaPage = lazyRouteComponent(
	() => import("@/features/encyclopedia/EncyclopediaPage"),
	"EncyclopediaPage",
);
const CombatPage = lazyRouteComponent(
	() => import("@/features/combat/CombatPage"),
	"CombatPage",
);
const CampaignsPage = lazyRouteComponent(
	() => import("@/features/campaigns/CampaignsPage"),
	"CampaignsPage",
);
const CampaignEditorPage = lazyRouteComponent(
	() => import("@/features/campaigns/CampaignEditorPage"),
	"CampaignEditorPage",
);
const CampaignDetailPage = lazyRouteComponent(
	() => import("@/features/campaigns/CampaignDetailPage"),
	"CampaignDetailPage",
);
const CharactersPage = lazyRouteComponent(
	() => import("@/features/characters/CharactersPage"),
	"CharactersPage",
);
const BestiaryGalleryPage = lazyRouteComponent(
	() => import("@/features/bestiary/BestiaryGalleryPage"),
	"BestiaryGalleryPage",
);
const BestiaryDetailPage = lazyRouteComponent(
	() => import("@/features/bestiary/BestiaryDetailPage"),
	"BestiaryDetailPage",
);
const CharacterEditorPage = lazyRouteComponent(
	() => import("@/features/characters/CharacterEditorPage"),
	"CharacterEditorPage",
);
const CharacterDetailPage = lazyRouteComponent(
	() => import("@/features/characters/CharacterDetailPage"),
	"CharacterDetailPage",
);
const SystemsPage = lazyRouteComponent(
	() => import("@/features/systems/SystemsPage"),
	"SystemsPage",
);
const SettingsPage = lazyRouteComponent(
	() => import("@/features/settings/SettingsPage"),
	"SettingsPage",
);
const ProfilePage = lazyRouteComponent(
	() => import("@/features/settings/ProfilePage"),
	"ProfilePage",
);
const AppearancePage = lazyRouteComponent(
	() => import("@/features/settings/AppearancePage"),
	"AppearancePage",
);
const AdminHomePage = lazyRouteComponent(
	() => import("@/features/admin/AdminHomePage"),
	"AdminHomePage",
);
const ErrorAdminPage = lazyRouteComponent(
	() => import("@/features/admin/ErrorAdminPage"),
	"ErrorAdminPage",
);
const SupplementReviewPage = lazyRouteComponent(
	() => import("@/features/admin/SupplementReviewPage"),
	"SupplementReviewPage",
);

const rootRoute = createRootRoute({
	component: SessionLayout,
	notFoundComponent: () => (
		<section className="grid min-h-[60dvh] place-items-center rounded-3xl border border-dashed border-(--edge) bg-(--surface)/50 p-8 text-center">
			<div>
				<p className="font-mono text-[10px] uppercase tracking-[0.22em] text-(--accent)">
					Registro / 404
				</p>
				<h2 className="mt-4 font-serif text-5xl">Página não encontrada</h2>
				<p className="mt-4 text-(--muted)">
					Este endereço não corresponde a um recurso válido.
				</p>
				<Link
					to="/"
					className="mt-7 inline-flex min-h-11 items-center rounded-full bg-(--accent) px-6 font-semibold text-(--on-accent)"
				>
					Voltar para o início
				</Link>
			</div>
		</section>
	),
	errorComponent: ({ reset }) => (
		<section
			role="alert"
			className="grid min-h-[60dvh] place-items-center rounded-3xl border border-(--edge) bg-(--surface) p-8 text-center"
		>
			<div>
				<p className="font-mono text-[10px] uppercase tracking-[0.22em] text-(--danger)">
					Interferência detectada
				</p>
				<h2 className="mt-4 font-serif text-5xl">
					Não foi possível abrir esta página
				</h2>
				<button
					type="button"
					onClick={reset}
					className="mt-7 min-h-11 rounded-full bg-(--accent) px-6 font-semibold text-(--on-accent)"
				>
					Tentar novamente
				</button>
			</div>
		</section>
	),
});
const paths = [
	"/login",
	"/403",
	"/admin/users",
	"/admin/permissions",
	"/admin/users/$userId/characters",
	"/admin/users/$userId/characters/$characterId",
	"/campaigns/$campaignId/characters/$characterId",

	classesPath,
	"/encyclopedia",
	"/",
	"/systems",
	"/settings",
	"/settings/profile",
	"/settings/appearance",
	"/settings/systems",
	"/admin",
	"/admin/errors",
	"/admin/supplements",
	"/campaigns",
	"/campaigns/new",
	"/campaigns/$campaignId",
	"/campaigns/$campaignId/master",
	"/characters",
	"/characters/new",
	"/characters/$characterId",
	"/characters/$characterId/edit",
	"/bestiary",
	"/bestiary/$threatId",
] as const;
const pages: Record<(typeof paths)[number], RouteComponent> = {
	"/login": LoginPage,
	"/403": ForbiddenPage,
	"/admin/users": lazyRouteComponent(
		() => import("@/features/access/UsersPage"),
		"UsersPage",
	),
	"/admin/permissions": lazyRouteComponent(
		() => import("@/features/access/PermissionsPage"),
		"PermissionsPage",
	),
	"/admin/users/$userId/characters": lazyRouteComponent(
		() => import("@/features/access/PlayerSheets"),
		"PlayerSheets",
	),
	"/admin/users/$userId/characters/$characterId": lazyRouteComponent(
		() => import("@/features/access/SheetReview"),
		"SheetReview",
	),
	"/campaigns/$campaignId/characters/$characterId": CharacterDetailPage,

	[classesPath]: ClassesPage,
	"/encyclopedia": EncyclopediaPage,
	"/": HomePage,
	"/systems": SystemsPage,
	"/settings": SettingsPage,
	"/settings/profile": ProfilePage,
	"/settings/appearance": AppearancePage,
	"/settings/systems": SystemsPage,
	"/admin": AdminHomePage,
	"/admin/errors": ErrorAdminPage,
	"/admin/supplements": SupplementReviewPage,
	"/campaigns": CampaignsPage,
	"/campaigns/new": CampaignEditorPage,
	"/campaigns/$campaignId": CampaignDetailPage,
	"/campaigns/$campaignId/master": CombatPage,
	"/characters": CharactersPage,
	"/characters/new": CharacterEditorPage,
	"/characters/$characterId": CharacterDetailPage,
	"/characters/$characterId/edit": CharacterEditorPage,
	"/bestiary": BestiaryGalleryPage,
	"/bestiary/$threatId": BestiaryDetailPage,
};

const routes = paths.map((path) =>
	createRoute({
		getParentRoute: () => rootRoute,
		path,
		component: pages[path],
		beforeLoad: async ({ params, search }) => {
			if (path === "/login") return;
			const auth = await client.fetchQuery(sessionQuery).catch(() => {
				throw redirect({ href: "/login?error=provider", replace: true });
			});
			if (!auth) throw redirect({ to: "/login", replace: true });
			if (!allowed(path)) throw redirect({ to: "/403", replace: true });
			if (path === "/systems") {
				throw redirect({ to: "/settings/systems", replace: true });
			}
			if ("userId" in params && !idSchema.safeParse(params.userId).success)
				throw notFound();
			if (
				path === "/encyclopedia" &&
				"category" in search &&
				(search.category === "classes" || search.category === "trails")
			) {
				throw redirect({ to: "/encyclopedia/classes", replace: true });
			}
			if (
				("classId" in params &&
					params.classId !== undefined &&
					!idSchema.safeParse(params.classId).success) ||
				("campaignId" in params &&
					!idSchema.safeParse(params.campaignId).success) ||
				("characterId" in params &&
					!idSchema.safeParse(params.characterId).success) ||
				("threatId" in params &&
					!bestiaryIdSchema.safeParse(params.threatId).success)
			)
				throw notFound();
		},
		validateSearch: (search: Record<string, unknown>) =>
			path === classesPath
				? { trailId: idSchema.safeParse(search.trailId).data }
				: {
						...(path === "/campaigns/$campaignId/master"
							? combatSearch.parse(search)
							: {}),
						...(path === "/encyclopedia"
							? encyclopediaSearchSchema.parse(search)
							: {}),
						q:
							path === "/encyclopedia"
								? encyclopediaSearchSchema.parse(search).q
								: typeof search.q === "string"
									? search.q
									: "",
						creation: search.creation === "ready" ? "ready" : "",
						systemId:
							typeof search.systemId === "string" ? search.systemId : "",
						campaignId:
							typeof search.campaignId === "string" ? search.campaignId : "",
						elementId:
							typeof search.elementId === "string" ? search.elementId : "",
						beingTypeId:
							typeof search.beingTypeId === "string" ? search.beingTypeId : "",
						sizeId: typeof search.sizeId === "string" ? search.sizeId : "",
						vdMin: typeof search.vdMin === "string" ? search.vdMin : "",
						vdMax: typeof search.vdMax === "string" ? search.vdMax : "",
						sort:
							search.sort === "vd-asc" ||
							search.sort === "vd-desc" ||
							search.sort === "relevance"
								? search.sort
								: "name",
					},
	}),
);
const routeTree = rootRoute.addChildren(routes);
export function createAppRouter(history?: RouterHistory) {
	return createRouter({
		routeTree,
		history,
		defaultPreload: "intent",
		defaultPendingComponent: RpgSkeleton,
		defaultPendingMs: 250,
		defaultPendingMinMs: 300,
	});
}
