import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import ProjectLayout from "./project-layout";

const listBugs = vi.hoisted(() => vi.fn());

vi.mock("@kaneo/libs", () => ({
  client: { bug: { project: { ":projectId": { $get: listBugs } } } },
}));
vi.mock("@tanstack/react-router", () => ({
  useLocation: () => ({ pathname: "/board" }),
  useNavigate: () => vi.fn(),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => (key === "tasks:bugs.title" ? "Bug" : key),
  }),
}));
vi.mock("@/components/common/layout", () => {
  const Content = ({ children }: { children: ReactNode }) => children;
  return { default: Object.assign(Content, { Header: Content, Content }) };
});
vi.mock("@/components/ui/sidebar", () => ({
  SidebarTrigger: () => <button />,
}));
vi.mock("@/components/common/header/project-crumb-select", () => ({
  default: () => null,
}));
vi.mock("@/components/common/header/workspace-crumb-select", () => ({
  default: () => null,
}));
vi.mock("@/components/shared/modals/create-project-modal", () => ({
  default: () => null,
}));
vi.mock("@/hooks/queries/project/use-get-project", () => ({
  default: () => ({}),
}));
vi.mock("@/hooks/queries/project/use-get-projects", () => ({
  default: () => ({}),
}));
vi.mock("@/hooks/use-project-websocket", () => ({
  useProjectWebSocket: vi.fn(),
}));
vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({ canManageWorkspace: () => false }),
}));

afterEach(cleanup);

it("shows the project's full New bug count and drops the suffix when it reaches zero", async () => {
  let total = 100;
  listBugs.mockImplementation(async () => ({
    ok: true,
    json: async () => ({
      data: total > 0 ? [{ id: "bug-1" }] : [],
      pagination: { total },
    }),
  }));
  const queryClient = new QueryClient();

  render(
    <QueryClientProvider client={queryClient}>
      <ProjectLayout projectId="project" workspaceId="workspace">
        <main />
      </ProjectLayout>
    </QueryClientProvider>,
  );

  expect(await screen.findByRole("button", { name: "Bug(100)" })).toBeVisible();
  expect(listBugs).toHaveBeenCalledWith({
    param: { projectId: "project" },
    query: { status: "new", page: "1", limit: "1" },
  });

  fireEvent.click(
    screen.getByRole("button", {
      name: "navigation:keyboardShortcuts.categories.views",
    }),
  );
  expect(
    await screen.findAllByRole("button", { name: "Bug(100)" }),
  ).toHaveLength(2);

  total = 1;
  await act(() =>
    queryClient.invalidateQueries({ queryKey: ["bugs", "project"] }),
  );
  expect(await screen.findAllByRole("button", { name: "Bug(1)" })).toHaveLength(
    2,
  );

  total = 0;
  await act(() =>
    queryClient.invalidateQueries({ queryKey: ["bugs", "project"] }),
  );
  expect(await screen.findAllByRole("button", { name: "Bug" })).toHaveLength(2);
});
