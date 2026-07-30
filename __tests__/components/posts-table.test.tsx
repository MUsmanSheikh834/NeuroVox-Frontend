import {
  fetchMock,
  installFetchMock,
  jsonResponse,
  renderWithProviders,
  screen,
} from "../test-utils";
import { PostsTable } from "@/app/[locale]/(dashboard)/dashboard/_components/posts-table";

/**
 * The reference data component, exercised against a stubbed network.
 *
 * This is the case the starter hits on a fresh clone with no backend running, so
 * it is worth pinning: the failure has to read as a sentence in the user's
 * language, not as whatever the transport threw.
 */
describe("PostsTable", () => {
  beforeEach(() => {
    installFetchMock();
  });

  it("renders rows from the API", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        items: [
          {
            id: 1,
            title: "First post",
            body: "…",
            author: "Ada",
            publishedAt: "2026-01-02T00:00:00.000Z",
          },
        ],
        total: 1,
        page: 1,
        perPage: 10,
      })
    );

    renderWithProviders(<PostsTable />);

    expect(await screen.findByText("First post")).toBeInTheDocument();
    expect(screen.getByText("Ada")).toBeInTheDocument();
  });

  it("shows a translated message when the network is unreachable", async () => {
    // What a clone with no backend produces.
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    renderWithProviders(<PostsTable />);

    expect(await screen.findByText(/could not load posts/i)).toBeInTheDocument();
    expect(
      await screen.findByText(/can't reach the server\. check your connection/i)
    ).toBeInTheDocument();

    // The transport's own wording must never surface.
    expect(screen.queryByText(/fetch failed/i)).not.toBeInTheDocument();
  });

  it("shows the server-error message on a 500, not the backend's text", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: "psql: relation does not exist" }, 500));

    renderWithProviders(<PostsTable />);

    expect(await screen.findByText(/something went wrong on our end/i)).toBeInTheDocument();
    expect(screen.queryByText(/psql/i)).not.toBeInTheDocument();
  });

  it("shows the empty state when the API returns no items", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ items: [], total: 0, page: 1, perPage: 10 }));

    renderWithProviders(<PostsTable />);

    expect(await screen.findByText(/no posts yet/i)).toBeInTheDocument();
  });
});
