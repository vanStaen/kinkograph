import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";

import { ErrorState } from "../../component/ErrorState/ErrorState";
import { ApiError } from "../../helpers/errors";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

describe("ErrorState", () => {
  it("shows the title and text of the kind of error", () => {
    render(<ErrorState error={new ApiError("server")} />);
    expect(screen.getByRole("alert")).toHaveAttribute(
      "data-error-kind",
      "server",
    );
    expect(screen.getByText("errors.server.title")).toBeInTheDocument();
    expect(screen.getByText("errors.server.description")).toBeInTheDocument();
  });

  it("calls onRetry when clicking try again", () => {
    const onRetry = jest.fn();
    render(<ErrorState error={new ApiError("network")} onRetry={onRetry} />);
    fireEvent.click(screen.getByText("errors.tryAgain"));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("retries on its own when the connection comes back", () => {
    const onRetry = jest.fn();
    render(<ErrorState error={new ApiError("offline")} onRetry={onRetry} />);
    fireEvent(window, new Event("online"));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("does not retry on its own for other errors", () => {
    const onRetry = jest.fn();
    render(<ErrorState error={new ApiError("server")} onRetry={onRetry} />);
    fireEvent(window, new Event("online"));
    expect(onRetry).not.toHaveBeenCalled();
  });

  it("offers to log in again when unauthorized", () => {
    render(<ErrorState error={new Error("Unauthorized")} />);
    expect(screen.getByText("errors.unauthorized.title")).toBeInTheDocument();
    expect(screen.getByText("errors.logIn")).toBeInTheDocument();
  });

  it("shows the details of the error", () => {
    render(
      <ErrorState error={new ApiError("forbidden", "No admin rights", 401)} />,
    );
    expect(screen.getByText(/No admin rights/)).toBeInTheDocument();
  });
});
