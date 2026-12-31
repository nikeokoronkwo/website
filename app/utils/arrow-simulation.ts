export type AccelerationField = (
  x: number,
  y: number,
  time: number,
) => { x: number; y: number };

export type InitialVelocity =
  | { x: number; y: number }
  | ((x: number, y: number) => { x: number; y: number });

export type FieldResult = {
  initialVelocity: InitialVelocity;
  acceleration: AccelerationField;
};

export type ArrowState = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  lifetime: number;
  opacity: number;
  retiring: boolean;
};

type SimulationOptions = {
  width: number;
  height: number;
  spacing?: number;
  maxArrows?: number;
  coreRadius?: number | (() => number);
  fadeDuration?: number;
  lifetime?: [number, number] | (() => [number, number]);
  /** Coverage fields reseed sparse cells; streams re-enter at the left boundary. */
  spawnMode?: "coverage" | "left-edge" | (() => "coverage" | "left-edge");
  initialVelocity?: InitialVelocity;
  random?: () => number;
};

/**
 * A fixed particle pool. Physics controls motion; retirement and sparse-cell
 * respawning maintain coverage without adding SVG elements or changing forces.
 */
export class ArrowSimulation {
  readonly arrows: ArrowState[];
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;

  private readonly columns: number;
  private readonly rows: number;
  private readonly cellWidth: number;
  private readonly cellHeight: number;
  private readonly counts: Uint32Array;
  private readonly radiusOption: number | (() => number);
  private readonly radiusLimit: number;
  private readonly fadeDuration: number;
  private readonly lifetime: [number, number] | (() => [number, number]);
  private readonly modeOption:
    "coverage" | "left-edge" | (() => "coverage" | "left-edge");
  private readonly initialVelocity: InitialVelocity;
  private readonly random: () => number;
  private coverageTime = 0;

  constructor(options: SimulationOptions) {
    const width = Math.max(1, options.width);
    const height = Math.max(1, options.height);
    const spacing = Math.max(1, options.spacing ?? 60);
    const domainWidth = width * 1.1;
    const domainHeight = height * 1.1;
    this.minX = -domainWidth / 2;
    this.maxX = domainWidth / 2;
    this.minY = -domainHeight / 2;
    this.maxY = domainHeight / 2;
    this.columns = Math.max(1, Math.ceil(domainWidth / (spacing * 2)));
    this.rows = Math.max(1, Math.ceil(domainHeight / (spacing * 2)));
    this.cellWidth = domainWidth / this.columns;
    this.cellHeight = domainHeight / this.rows;
    this.counts = new Uint32Array(this.columns * this.rows);
    this.radiusOption = options.coreRadius ?? 0;
    this.radiusLimit = Math.min(width, height) / 4;
    this.fadeDuration = Math.max(0.01, options.fadeDuration ?? 0.65);
    this.lifetime = options.lifetime ?? [10, 18];
    this.modeOption = options.spawnMode ?? "coverage";
    this.initialVelocity = options.initialVelocity ?? { x: 0, y: 0 };
    this.random = options.random ?? Math.random;

    const count = Math.max(
      1,
      Math.min(
        options.maxArrows ?? 1200,
        Math.ceil(domainWidth / spacing) * Math.ceil(domainHeight / spacing),
      ),
    );
    this.arrows = Array.from({ length: count }, (_, id) => {
      const arrow: ArrowState = {
        id,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        age: 0,
        lifetime: 0,
        opacity: 0,
        retiring: false,
      };
      this.respawn(arrow, true);
      // Stagger retirement from the first frame, rather than expiring a grid at once.
      arrow.age =
        this.spawnMode === "coverage" ? this.random() * arrow.lifetime : 0;
      return arrow;
    });
  }

  step(deltaSeconds: number, time: number, field: AccelerationField) {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;
    // Avoid a catch-up jump after a stalled frame or an inactive tab.
    const elapsed = Math.min(deltaSeconds, 0.05);
    const steps = Math.ceil(elapsed / (1 / 60));
    const dt = elapsed / steps;
    for (let i = 0; i < steps; i++) {
      this.advance(dt, time - elapsed + (i + 1) * dt, field);
    }
  }

  private advance(dt: number, time: number, field: AccelerationField) {
    for (const arrow of this.arrows) {
      arrow.age += dt;
      const inCore = this.inCore(arrow.x, arrow.y);
      if (arrow.age >= arrow.lifetime || inCore) arrow.retiring = true;
      // Expiring or crowded arrows keep moving during their fade. Only unsafe
      // positions (outside the domain or inside a singular core) freeze.
      if (!inCore) {
        const acceleration = field(arrow.x, arrow.y, time);
        const vx = arrow.vx + acceleration.x * dt;
        const vy = arrow.vy + acceleration.y * dt;
        const x = arrow.x + vx * dt;
        const y = arrow.y + vy * dt;
        if (
          !Number.isFinite(x) ||
          !Number.isFinite(y) ||
          !Number.isFinite(vx) ||
          !Number.isFinite(vy) ||
          x < this.minX ||
          x >= this.maxX ||
          y < this.minY ||
          y >= this.maxY ||
          this.inCore(x, y)
        ) {
          // Freeze at the last valid position while fading; never render NaN.
          arrow.retiring = true;
        } else {
          arrow.x = x;
          arrow.y = y;
          arrow.vx = vx;
          arrow.vy = vy;
        }
      }
      arrow.opacity = arrow.retiring
        ? Math.max(0, arrow.opacity - dt / this.fadeDuration)
        : Math.min(1, arrow.opacity + dt / this.fadeDuration);
    }

    this.counts.fill(0);
    for (const arrow of this.arrows) {
      if (!arrow.retiring) this.counts[this.cell(arrow.x, arrow.y)]!++;
    }

    this.coverageTime += dt;
    if (this.coverageTime >= 0.25 && this.spawnMode === "coverage") {
      this.coverageTime = 0;
      // Limit how many arrows retire together, even when the whole pool converges.
      let budget = Math.max(1, Math.ceil(this.arrows.length * 0.025));
      const capacity = Math.max(
        2,
        Math.ceil((this.arrows.length / this.counts.length) * 1.5),
      );
      const start = Math.floor(this.random() * this.arrows.length);
      for (let i = 0; i < this.arrows.length && budget > 0; i++) {
        const arrow = this.arrows[(start + i) % this.arrows.length]!;
        const cell = this.cell(arrow.x, arrow.y);
        if (
          !arrow.retiring &&
          arrow.age > this.fadeDuration * 2 &&
          this.counts[cell]! > capacity
        ) {
          arrow.retiring = true;
          this.counts[cell]!--;
          budget--;
        }
      }
    }

    for (const arrow of this.arrows) {
      if (arrow.retiring && arrow.opacity === 0) this.respawn(arrow);
    }
  }

  private respawn(arrow: ArrowState, initial = false) {
    if (this.spawnMode === "left-edge" && !initial) {
      // Balance entry rows without emitting new arrows in the middle of a stream.
      let row = 0;
      let lowest = Infinity;
      let ties = 0;
      for (let i = 0; i < this.rows; i++) {
        const count = this.counts[i * this.columns]!;
        if (count < lowest) {
          lowest = count;
          row = i;
          ties = 1;
        } else if (count === lowest && this.random() < 1 / ++ties) {
          row = i;
        }
      }
      const x = this.minX;
      const y = this.minY + (row + this.random()) * this.cellHeight;
      this.initializeArrow(arrow, x, y);
      this.counts[this.cell(x, y)]!++;
      return;
    }
    let selected = 0;
    let lowest = Infinity;
    let ties = 0;
    for (let i = 0; i < this.counts.length; i++) {
      const x = this.minX + (i % this.columns) * this.cellWidth;
      const y = this.minY + Math.floor(i / this.columns) * this.cellHeight;
      // Skip a cell if all its corners lie inside the excluded core.
      if (
        this.coreRadius > 0 &&
        this.inCore(x, y) &&
        this.inCore(x + this.cellWidth, y) &&
        this.inCore(x, y + this.cellHeight) &&
        this.inCore(x + this.cellWidth, y + this.cellHeight)
      )
        continue;
      const count = this.counts[i]!;
      if (count < lowest) {
        lowest = count;
        selected = i;
        ties = 1;
      } else if (count === lowest && this.random() < 1 / ++ties) {
        selected = i;
      }
    }

    const left = this.minX + (selected % this.columns) * this.cellWidth;
    const bottom =
      this.minY + Math.floor(selected / this.columns) * this.cellHeight;
    let x = left;
    let y = bottom;
    for (let attempt = 0; attempt < 16; attempt++) {
      x = left + this.random() * this.cellWidth;
      y = bottom + this.random() * this.cellHeight;
      if (!this.inCore(x, y)) break;
    }
    if (this.inCore(x, y)) {
      // A far corner is a safe fallback for cells intersecting the core.
      x =
        left +
        (left + this.cellWidth / 2 >= 0 ? 0.999 : 0.001) * this.cellWidth;
      y =
        bottom +
        (bottom + this.cellHeight / 2 >= 0 ? 0.999 : 0.001) * this.cellHeight;
    }

    this.initializeArrow(arrow, x, y);
    this.counts[selected]!++;
  }

  private initializeArrow(arrow: ArrowState, x: number, y: number) {
    arrow.x = x;
    arrow.y = y;
    const velocity =
      typeof this.initialVelocity === "function"
        ? this.initialVelocity(x, y)
        : this.initialVelocity;
    arrow.vx = velocity.x;
    arrow.vy = velocity.y;
    arrow.age = 0;
    const lifetime =
      typeof this.lifetime === "function" ? this.lifetime() : this.lifetime;
    arrow.lifetime = lifetime[0] + this.random() * (lifetime[1] - lifetime[0]);
    arrow.opacity = 0;
    arrow.retiring = false;
  }

  private get spawnMode() {
    return typeof this.modeOption === "function"
      ? this.modeOption()
      : this.modeOption;
  }

  private get coreRadius() {
    const radius =
      typeof this.radiusOption === "function"
        ? this.radiusOption()
        : this.radiusOption;
    return Math.max(0, Math.min(radius, this.radiusLimit));
  }

  private cell(x: number, y: number) {
    const column = Math.max(
      0,
      Math.min(this.columns - 1, Math.floor((x - this.minX) / this.cellWidth)),
    );
    const row = Math.max(
      0,
      Math.min(this.rows - 1, Math.floor((y - this.minY) / this.cellHeight)),
    );
    return row * this.columns + column;
  }

  private inCore(x: number, y: number) {
    return (
      this.coreRadius > 0 && x * x + y * y < this.coreRadius * this.coreRadius
    );
  }
}
