import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { UserProvider, useUser } from "../context/UserContext";
import '@testing-library/jest-dom';
import { MemoryRouter } from "react-router-dom";
import apiClient from "../services/ApiClient";

// ✅ Mock react-router-dom useNavigate
jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => jest.fn(),
}));

// ✅ Mock apiClient used in UserContext
jest.mock("../services/ApiClient", () => {
  return {
    post: jest.fn(),
    get: jest.fn(),
  };
});

const mockedApiClient = apiClient as jest.Mocked<typeof apiClient>;

// Create test consumer to trigger signIn and display user info
function TestConsumer() {
  const { user, signIn } = useUser();

  return (
    <div>
      <button onClick={() => signIn()}>SignIn</button>
      <div data-testid="username">{user?.username ?? "no-user"}</div>
      <div data-testid="uid">{user?.uid ?? "no-uid"}</div>
    </div>
  );
}

describe("SignIn flow", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    // Mock Pi SDK on window
    (window as any)._window = (window as any)._window || {};
    (window as any)._window.Pi = {
      authenticate: jest.fn().mockImplementation(async (scopes: any, cb: any) => {
        return Promise.resolve({ accessToken: "ACCESS12345" });
      }),
    };
  });

  it("signIn should call /user/signin and set user in context", async () => {
    // API returns token + user
    mockedApiClient.post.mockResolvedValue({
      data: {
        token: "fake-jwt-token",
        user: {
          uid: "pi-ACCESS12",
          username: "piuser-AC",
          role: "CUSTOMER",
        },
      },
    });

    render(
      <UserProvider>
        <MemoryRouter initialEntries={["/"]}>
          <TestConsumer />
        </MemoryRouter>
      </UserProvider>
    );

    // Click sign in button
    fireEvent.click(screen.getByText("SignIn"));

    // Wait until apiClient.post was called
    await waitFor(() => {
      expect(mockedApiClient.post).toHaveBeenCalledWith("/user/signin", {
        accessToken: "ACCESS12345",
      });
    });

    // After signIn, user info should be set
    await waitFor(() => {
      expect(screen.getByTestId("username")).toHaveTextContent("piuser-AC");
      expect(screen.getByTestId("uid")).toHaveTextContent("pi-ACCESS12");
    });
  });

  it("when Pi SDK not available signIn should throw", async () => {
    // remove Pi sdk
    (window as any)._window.Pi = undefined;

    render(
      <UserProvider>
        <MemoryRouter>
          <TestConsumer />
        </MemoryRouter>
      </UserProvider>
    );

    // click and expect signIn to throw
    const btn = screen.getByText("SignIn");
    await expect(async () => {
      fireEvent.click(btn);
    }).rejects.toThrow();
  });
});