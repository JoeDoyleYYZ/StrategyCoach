import { useEffect, useMemo, useRef, useState } from "react";
import type { MatrixPayload } from "@strategy-coach/shared";
import { AXIS_LABELS, HORIZON_COLORS } from "@strategy-coach/shared";

interface MatrixChartProps {
  payload: MatrixPayload;
  draggable?: boolean;
  size?: "compact" | "large";
  onPointMove?: (taskId: string, x: number, y: number) => void | Promise<void>;
}

const PLOT_SIZES = {
  compact: { left: 56, top: 24, width: 320, height: 320 },
  large: { left: 72, top: 32, width: 640, height: 640 },
} as const;

function toPixel(
  plot: (typeof PLOT_SIZES)[keyof typeof PLOT_SIZES],
  x: number,
  y: number,
): { px: number; py: number } {
  return {
    px: plot.left + x * plot.width,
    py: plot.top + (1 - y) * plot.height,
  };
}

function fromPlotCoords(
  plot: (typeof PLOT_SIZES)[keyof typeof PLOT_SIZES],
  px: number,
  py: number,
): { x: number; y: number } {
  const x = plot.width > 0 ? (px - plot.left) / plot.width : 0;
  const y = plot.height > 0 ? 1 - (py - plot.top) / plot.height : 0;
  return {
    x: Math.min(1, Math.max(0, x)),
    y: Math.min(1, Math.max(0, y)),
  };
}

function clientToPlotCoords(
  svg: SVGSVGElement,
  plot: (typeof PLOT_SIZES)[keyof typeof PLOT_SIZES],
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  const point = svg.createSVGPoint();
  point.x = clientX;
  point.y = clientY;
  const matrix = svg.getScreenCTM();
  if (!matrix) {
    return { x: 0, y: 0 };
  }
  const svgPoint = point.matrixTransform(matrix.inverse());
  return fromPlotCoords(plot, svgPoint.x, svgPoint.y);
}

export function MatrixChart({
  payload,
  draggable = false,
  size = "compact",
  onPointMove,
}: MatrixChartProps) {
  const plot = PLOT_SIZES[size];
  const svgRef = useRef<SVGSVGElement>(null);
  const localPointsRef = useRef(payload.tasks);

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [localPoints, setLocalPoints] = useState(payload.tasks);

  useEffect(() => {
    if (!draggingId) {
      setLocalPoints(payload.tasks);
      localPointsRef.current = payload.tasks;
    }
  }, [payload.tasks, draggingId]);

  const points = useMemo(() => {
    if (draggingId) {
      return localPoints;
    }
    return payload.tasks;
  }, [draggingId, localPoints, payload.tasks]);

  const legend = payload.legend ?? HORIZON_COLORS;
  const axisLabels = payload.axisLabels ?? AXIS_LABELS;

  function updateLocalPoint(taskId: string, x: number, y: number) {
    const next = localPointsRef.current.map((point) =>
      point.taskId === taskId ? { ...point, x, y } : point,
    );
    localPointsRef.current = next;
    setLocalPoints(next);
  }

  function handlePointerDown(taskId: string, e: React.PointerEvent<SVGCircleElement>) {
    if (!draggable) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingId(taskId);
    localPointsRef.current = payload.tasks;
    setLocalPoints(payload.tasks);
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!draggingId || !draggable || !svgRef.current) return;
    const { x, y } = clientToPlotCoords(
      svgRef.current,
      plot,
      e.clientX,
      e.clientY,
    );
    updateLocalPoint(draggingId, x, y);
  }

  function handlePointerUp() {
    if (!draggingId || !draggable) return;
    const moved = localPointsRef.current.find((point) => point.taskId === draggingId);
    setDraggingId(null);
    if (moved && onPointMove) {
      void onPointMove(moved.taskId, moved.x, moved.y);
    }
  }

  const svgWidth = plot.left + plot.width + (size === "large" ? 48 : 24);
  const svgHeight = plot.top + plot.height + (size === "large" ? 64 : 48);

  if (points.length === 0) {
    return (
      <div className={`matrix-chart matrix-chart--${size} matrix-chart-empty`}>
        <p className="empty-state">
          Scored tasks will appear here on the strategic-ness × relevance plot.
        </p>
        <ul className="matrix-legend">
          {Object.entries(legend).map(([horizon, { color, label }]) => (
            <li key={horizon}>
              <span className="legend-swatch" style={{ background: color }} />
              {label}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className={`matrix-chart matrix-chart--${size}`}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className={`matrix-svg matrix-svg--${size}`}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        <defs>
          <linearGradient id={`matrix-bg-${size}`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffebee" />
            <stop offset="100%" stopColor="#e8f5e9" />
          </linearGradient>
        </defs>

        <rect
          x={plot.left}
          y={plot.top}
          width={plot.width}
          height={plot.height}
          fill={`url(#matrix-bg-${size})`}
          stroke="#ccc"
          rx={4}
        />

        <line
          x1={plot.left + plot.width / 2}
          y1={plot.top}
          x2={plot.left + plot.width / 2}
          y2={plot.top + plot.height}
          stroke="#ddd"
          strokeDasharray="4 4"
        />
        <line
          x1={plot.left}
          y1={plot.top + plot.height / 2}
          x2={plot.left + plot.width}
          y2={plot.top + plot.height / 2}
          stroke="#ddd"
          strokeDasharray="4 4"
        />

        <text
          x={plot.left + plot.width / 2}
          y={svgHeight - (size === "large" ? 12 : 8)}
          textAnchor="middle"
          className="axis-label"
          fontSize={size === "large" ? 14 : 12}
        >
          {axisLabels.x} →
        </text>
        <text
          x={size === "large" ? 20 : 16}
          y={plot.top + plot.height / 2}
          textAnchor="middle"
          transform={`rotate(-90 ${size === "large" ? 20 : 16} ${plot.top + plot.height / 2})`}
          className="axis-label"
          fontSize={size === "large" ? 14 : 12}
        >
          {axisLabels.y} →
        </text>

        {points.map((point) => {
          const { px, py } = toPixel(plot, point.x, point.y);
          const color = legend[point.horizon]?.color ?? "#666";
          const isHovered = hoveredId === point.taskId;
          const isDragging = draggingId === point.taskId;
          const radius = size === "large" ? (isHovered || isDragging ? 14 : 11) : isHovered || isDragging ? 10 : 8;

          return (
            <g key={point.taskId}>
              <circle
                cx={px}
                cy={py}
                r={radius}
                fill={color}
                stroke="#fff"
                strokeWidth={2}
                style={{ cursor: draggable ? "grab" : "default", touchAction: "none" }}
                onPointerDown={(e) => handlePointerDown(point.taskId, e)}
                onMouseEnter={() => setHoveredId(point.taskId)}
                onMouseLeave={() => setHoveredId(null)}
              />
              {(isHovered || isDragging) && (
                <g>
                  <rect
                    x={px + 14}
                    y={py - 32}
                    width={Math.min(point.label.length * (size === "large" ? 8 : 7) + 16, 220)}
                    height={size === "large" ? 52 : 44}
                    rx={4}
                    fill="#1a1a2e"
                    opacity={0.92}
                  />
                  <text
                    x={px + 20}
                    y={py - (size === "large" ? 14 : 12)}
                    fill="#fff"
                    fontSize={size === "large" ? 13 : 11}
                  >
                    {point.label.length > (size === "large" ? 28 : 20)
                      ? `${point.label.slice(0, size === "large" ? 28 : 20)}…`
                      : point.label}
                  </text>
                  <text
                    x={px + 20}
                    y={py + (size === "large" ? 4 : 2)}
                    fill="#ccc"
                    fontSize={size === "large" ? 12 : 10}
                  >
                    {legend[point.horizon]?.label ?? point.horizon}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>

      <ul className="matrix-legend">
        {Object.entries(legend).map(([horizon, { color, label }]) => (
          <li key={horizon}>
            <span className="legend-swatch" style={{ background: color }} />
            {label}
          </li>
        ))}
      </ul>

      {draggable && (
        <p className="matrix-hint">Drag markers to adjust placement (persists on drop).</p>
      )}
    </div>
  );
}

export function emptyMatrixPayload(): MatrixPayload {
  return {
    tasks: [],
    axisLabels: AXIS_LABELS,
    legend: HORIZON_COLORS,
  };
}

export function demoMatrixPayload(): MatrixPayload {
  return {
    tasks: [
      { taskId: "1", x: 0.2, y: 0.3, horizon: "short", label: "Weekly standup" },
      { taskId: "2", x: 0.7, y: 0.8, horizon: "long", label: "Product roadmap" },
      { taskId: "3", x: 0.5, y: 0.5, horizon: "medium", label: "Team hiring" },
      { taskId: "4", x: 0.85, y: 0.4, horizon: "very_long", label: "Platform strategy" },
    ],
    axisLabels: AXIS_LABELS,
    legend: HORIZON_COLORS,
  };
}
