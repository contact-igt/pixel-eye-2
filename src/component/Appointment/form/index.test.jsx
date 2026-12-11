import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { pushMock, submitFormMock, submitPrivyrLeadMock, sendEmailMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  submitFormMock: vi.fn().mockResolvedValue({ ok: true }),
  submitPrivyrLeadMock: vi.fn().mockResolvedValue({ ok: true }),
  sendEmailMock: vi.fn().mockResolvedValue({ status: 200, text: "OK" }),
}));

vi.mock("next/router", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("@/lib/formService", () => ({
  default: submitFormMock,
}));

vi.mock("@/lib/privyrLead", () => ({
  submitPrivyrLead: submitPrivyrLeadMock,
}));

vi.mock("@/services/emailjs", () => ({
  sendEmail: sendEmailMock,
}));

import AppointmentForm from "./index";

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  submitFormMock.mockResolvedValue({ ok: true });
  submitPrivyrLeadMock.mockResolvedValue({ ok: true });
  sendEmailMock.mockResolvedValue({ status: 200, text: "OK" });
});

const fillValidAppointment = () => {
  fireEvent.change(screen.getByLabelText("Patient's Full Name"), { target: { value: "Ananya Rao" } });
  fireEvent.change(screen.getByLabelText("Patient's Email ID (optional)"), { target: { value: "ananya@example.com" } });
  fireEvent.change(screen.getByLabelText("Patient's Mobile Number"), { target: { value: "9876543210" } });
  fireEvent.change(screen.getByLabelText("Hospital Location"), { target: { value: "Sanath Nagar" } });
  fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2099-01-01" } });
  fireEvent.change(screen.getByLabelText("Symptoms/Conditions"), { target: { value: "Other eye concern" } });
  fireEvent.click(screen.getByLabelText(/I agree to the Terms/i));
};

const submitAppointment = () => fireEvent.submit(screen.getByRole("button", { name: "Enquire Now" }).closest("form"));

describe("AppointmentForm", () => {
  it("marks the open time picker so it can appear above the footer", () => {
    render(<AppointmentForm />);

    fireEvent.change(screen.getByLabelText("Hospital Location"), { target: { value: "Sanath Nagar" } });
    const timePickerButton = screen.getByRole("button", { name: "Choose preferred time" });
    fireEvent.click(timePickerButton);

    expect(timePickerButton.closest("[data-time-picker-open]")).toHaveAttribute(
      "data-time-picker-open",
      "true",
    );
  });

  it("mirrors a successful appointment lead to Privyr before the thank-you redirect", async () => {
    render(<AppointmentForm />);

    fireEvent.change(screen.getByLabelText("Patient's Full Name"), { target: { value: "Ananya Rao" } });
    fireEvent.change(screen.getByLabelText("Patient's Email ID (optional)"), { target: { value: "ananya@example.com" } });
    fireEvent.change(screen.getByLabelText("Patient's Mobile Number"), { target: { value: "9876543210" } });
    fireEvent.change(screen.getByLabelText("Hospital Location"), { target: { value: "Sanath Nagar" } });
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2099-01-01" } });
    fireEvent.change(screen.getByLabelText("Symptoms/Conditions"), { target: { value: "Other eye concern" } });
    fireEvent.click(screen.getByLabelText(/I agree to the Terms/i));

    fireEvent.submit(screen.getByRole("button", { name: "Enquire Now" }).closest("form"));

    await waitFor(() => {
      expect(submitFormMock).toHaveBeenCalled();
      expect(submitPrivyrLeadMock).toHaveBeenCalledWith({
        name: "Ananya Rao",
        phone: "9876543210",
        email: "ananya@example.com",
      });
      expect(sendEmailMock).toHaveBeenCalled();
      expect(pushMock).toHaveBeenCalledWith("/thank-you");
    });

    expect(submitFormMock.mock.invocationCallOrder[0]).toBeLessThan(submitPrivyrLeadMock.mock.invocationCallOrder[0]);
    expect(submitPrivyrLeadMock.mock.invocationCallOrder[0]).toBeLessThan(sendEmailMock.mock.invocationCallOrder[0]);
    expect(submitPrivyrLeadMock.mock.invocationCallOrder[0]).toBeLessThan(pushMock.mock.invocationCallOrder[0]);
  });

  it("rejects an invalid mobile number without sending a lead", async () => {
    render(<AppointmentForm />);
    fireEvent.change(screen.getByLabelText("Patient's Full Name"), { target: { value: "Ananya Rao" } });
    fireEvent.change(screen.getByLabelText("Patient's Mobile Number"), { target: { value: "12345" } });
    submitAppointment();

    expect(await screen.findByText("Please enter a valid 10-digit mobile number.")).toBeInTheDocument();
    expect(submitFormMock).not.toHaveBeenCalled();
    expect(submitPrivyrLeadMock).not.toHaveBeenCalled();
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("keeps required fields native-required before submission", () => {
    render(<AppointmentForm />);
    expect(screen.getByRole("button", { name: "Enquire Now" }).closest("form")).not.toBeValid();
    expect(submitFormMock).not.toHaveBeenCalled();
  });

  it("ignores rapid duplicate submissions while the lead request is pending", async () => {
    let resolveLead;
    submitFormMock.mockImplementationOnce(() => new Promise((resolve) => { resolveLead = resolve; }));
    render(<AppointmentForm />);
    fillValidAppointment();
    submitAppointment();
    await screen.findByText("Booking...");
    submitAppointment();

    expect(submitFormMock).toHaveBeenCalledTimes(1);
    resolveLead({ ok: true });
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith("/thank-you"));
  });

  it("routes a backend failure to the existing error page", async () => {
    submitFormMock.mockRejectedValueOnce(new Error("mock backend failure"));
    render(<AppointmentForm />);
    fillValidAppointment();
    submitAppointment();

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith({
      pathname: "/error",
      query: { msg: encodeURIComponent("We couldn't submit your appointment. Please try again.") },
    }));
    expect(submitPrivyrLeadMock).not.toHaveBeenCalled();
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("reports a Privyr failure after lead storage without sending EmailJS", async () => {
    submitPrivyrLeadMock.mockRejectedValueOnce(new Error("mock Privyr failure"));
    render(<AppointmentForm />);
    fillValidAppointment();
    submitAppointment();

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith(expect.objectContaining({ pathname: "/error" })));
    expect(submitFormMock).toHaveBeenCalledTimes(1);
    expect(submitPrivyrLeadMock).toHaveBeenCalledTimes(1);
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it("reports an EmailJS failure after lead storage and Privyr", async () => {
    sendEmailMock.mockRejectedValueOnce(new Error("mock EmailJS failure"));
    render(<AppointmentForm />);
    fillValidAppointment();
    submitAppointment();

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith(expect.objectContaining({ pathname: "/error" })));
    expect(submitFormMock).toHaveBeenCalledTimes(1);
    expect(submitPrivyrLeadMock).toHaveBeenCalledTimes(1);
    expect(sendEmailMock).toHaveBeenCalledTimes(1);
  });
});
