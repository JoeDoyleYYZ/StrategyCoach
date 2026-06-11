import { describe, expect, it } from "vitest";
import {
  countVisibleTabPanels,
  isTabPanelVisible,
  tabPanelClassName,
} from "./assessment-tabs";

describe("assessment tab visibility", () => {
  const options = { showMatrix: true, showRecommendations: true };

  it("shows exactly one panel at a time", () => {
    expect(countVisibleTabPanels("interview", options)).toBe(1);
    expect(countVisibleTabPanels("matrix", options)).toBe(1);
    expect(countVisibleTabPanels("recommendations", options)).toBe(1);
  });

  it("activates only the selected tab panel", () => {
    expect(isTabPanelVisible("matrix", "matrix")).toBe(true);
    expect(isTabPanelVisible("matrix", "interview")).toBe(false);
    expect(isTabPanelVisible("interview", "interview")).toBe(true);
    expect(isTabPanelVisible("interview", "matrix")).toBe(false);
  });

  it("marks the active panel with is-active for stacked layout CSS", () => {
    expect(tabPanelClassName("matrix", "matrix", "assessment-tab-panel")).toContain(
      "is-active",
    );
    expect(tabPanelClassName("matrix", "interview", "assessment-tab-panel")).not.toContain(
      "is-active",
    );
  });
});
