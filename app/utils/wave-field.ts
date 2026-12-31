type WaveOptions = {
  /** The amplitude of the wave */
  amplitude: number;
  /** The wavelength of the wave */
  wavelength: number;
  /** The period of the wave */
  period: number;
  /** Acceleration alone does not specify velocity; defaults to rest. */
  initialVelocity?: InitialVelocity;
};

export function createWaveField(options: WaveOptions): FieldResult {
  const k = (2 * Math.PI) / options.wavelength;
  const omega = (2 * Math.PI) / options.period;
  const A = options.amplitude;

  function acceleration(x: number, _: number, t: number) {
    return {
      x: 0,
      y: A * Math.sin(k * x - omega * t),
    };
  }

  return {
    initialVelocity: options.initialVelocity ?? {
      x: omega / k / 2,
      y: 0,
    },
    acceleration,
  };
}
