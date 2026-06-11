export type AssessmentTab = "interview" | "matrix" | "recommendations";

export function isTabPanelVisible(
  activeTab: AssessmentTab,
  panel: AssessmentTab,
): boolean {
  return activeTab === panel;
}

export function countVisibleTabPanels(
  activeTab: AssessmentTab,
  options: { showMatrix: boolean; showRecommendations: boolean },
): number {
  let count = 0;
  if (isTabPanelVisible(activeTab, "interview")) count += 1;
  if (options.showMatrix && isTabPanelVisible(activeTab, "matrix")) count += 1;
  if (options.showRecommendations && isTabPanelVisible(activeTab, "recommendations")) {
    count += 1;
  }
  return count;
}

export function tabPanelClassName(
  activeTab: AssessmentTab,
  panel: AssessmentTab,
  baseClass: string,
): string {
  return `${baseClass}${isTabPanelVisible(activeTab, panel) ? " is-active" : ""}`;
}
