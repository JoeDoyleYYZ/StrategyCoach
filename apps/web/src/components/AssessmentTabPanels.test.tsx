import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createRef } from "react";
import { AssessmentTabPanels } from "./AssessmentTabPanels";

describe("AssessmentTabPanels", () => {
  afterEach(() => {
    cleanup();
  });

  const panelsRef = createRef<HTMLDivElement>();

  function renderPanels(activeTab: "interview" | "matrix" | "recommendations") {
    render(
      <AssessmentTabPanels
        panelsRef={panelsRef}
        activeTab={activeTab}
        showMatrix
        showRecommendations
        interview={<div>Interview content</div>}
        matrix={<div>Matrix content</div>}
        recommendations={<div>Recommendations content</div>}
      />,
    );
  }

  function visiblePanels(): HTMLElement[] {
    return Array.from(document.querySelectorAll<HTMLElement>("[data-tab-panel]")).filter(
      (panel) => panel.classList.contains("is-active"),
    );
  }

  it("renders all panels in one slot but only one is active", () => {
    renderPanels("interview");
    expect(screen.getByText("Interview content")).toBeTruthy();
    expect(screen.getByText("Matrix content")).toBeTruthy();
    expect(screen.getByText("Recommendations content")).toBeTruthy();
    expect(visiblePanels()).toHaveLength(1);
    expect(visiblePanels()[0]?.dataset.tabPanel).toBe("interview");
  });

  it("activates matrix without activating interview", () => {
    renderPanels("matrix");
    expect(visiblePanels()).toHaveLength(1);
    expect(visiblePanels()[0]?.dataset.tabPanel).toBe("matrix");
    expect(
      document.querySelector('[data-tab-panel="interview"]')?.classList.contains("is-active"),
    ).toBe(false);
  });

  it("activates recommendations without activating interview", () => {
    renderPanels("recommendations");
    expect(visiblePanels()).toHaveLength(1);
    expect(visiblePanels()[0]?.dataset.tabPanel).toBe("recommendations");
  });
});
