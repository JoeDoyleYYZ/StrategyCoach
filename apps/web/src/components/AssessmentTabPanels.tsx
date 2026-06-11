import type { ReactNode, RefObject } from "react";
import type { AssessmentTab } from "./assessment-tabs";
import { tabPanelClassName } from "./assessment-tabs";

interface AssessmentTabPanelsProps {
  panelsRef: RefObject<HTMLDivElement | null>;
  activeTab: AssessmentTab;
  showMatrix: boolean;
  showRecommendations: boolean;
  interview: ReactNode;
  matrix: ReactNode;
  recommendations: ReactNode;
}

export function AssessmentTabPanels({
  panelsRef,
  activeTab,
  showMatrix,
  showRecommendations,
  interview,
  matrix,
  recommendations,
}: AssessmentTabPanelsProps) {
  return (
    <div className="assessment-tab-panels" ref={panelsRef}>
      <div className="assessment-tab-panel-slot">
        <section
          className={tabPanelClassName(
            activeTab,
            "interview",
            "assessment-main page-card assessment-interview-panel assessment-tab-panel",
          )}
          aria-hidden={activeTab !== "interview"}
          data-tab-panel="interview"
        >
          {interview}
        </section>

        {showMatrix && (
          <section
            className={tabPanelClassName(
              activeTab,
              "matrix",
              "page-card matrix-tab-panel assessment-tab-panel",
            )}
            aria-hidden={activeTab !== "matrix"}
            data-tab-panel="matrix"
          >
            {matrix}
          </section>
        )}

        {showRecommendations && (
          <section
            className={tabPanelClassName(
              activeTab,
              "recommendations",
              "page-card recommendations-tab-panel assessment-tab-panel",
            )}
            aria-hidden={activeTab !== "recommendations"}
            data-tab-panel="recommendations"
          >
            {recommendations}
          </section>
        )}
      </div>
    </div>
  );
}
